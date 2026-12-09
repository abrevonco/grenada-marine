import type { ChatMessage, Conversation, SourceRef, UnansweredQuestion, UnansweredReason } from "../../domain/types";
import { toVector, type Row, type Sql } from "./database";

/* ---------------- conversations & messages ---------------- */

function mapConversation(r: Row): Conversation & { tokenHash: string } {
  return {
    id: r.id as string,
    tenantId: r.tenant_id as string,
    channel: r.channel as Conversation["channel"],
    tokenHash: r.token_hash as string,
    createdAt: new Date(r.created_at as string),
    lastMessageAt: new Date(r.last_message_at as string),
  };
}

function mapMessage(r: Row): ChatMessage {
  return {
    id: r.id as string,
    conversationId: r.conversation_id as string,
    role: r.role as ChatMessage["role"],
    content: r.content as string,
    mode: (r.mode as ChatMessage["mode"]) ?? null,
    answered: (r.answered as boolean | null) ?? null,
    confidence: (r.confidence as ChatMessage["confidence"]) ?? null,
    sources: (r.sources as SourceRef[]) ?? [],
    createdAt: new Date(r.created_at as string),
  };
}

export async function insertConversation(
  sql: Sql,
  tenantId: string,
  c: { tokenHash: string; channel: Conversation["channel"]; visitorHash: string | null },
) {
  const [row] = await sql.query(
    `insert into chatbot.conversations (tenant_id, token_hash, channel, visitor_hash) values ($1, $2, $3, $4) returning *`,
    [tenantId, c.tokenHash, c.channel, c.visitorHash],
  );
  return mapConversation(row);
}

export async function getConversation(sql: Sql, tenantId: string, id: string) {
  const rows = await sql.query(`select * from chatbot.conversations where tenant_id = $1 and id = $2`, [tenantId, id]);
  return rows[0] ? mapConversation(rows[0]) : null;
}

export async function listMessages(sql: Sql, tenantId: string, conversationId: string, limit = 200) {
  const rows = await sql.query(
    `select * from (
       select * from chatbot.messages where tenant_id = $1 and conversation_id = $2 order by created_at desc, role desc limit $3
     ) m order by created_at, role desc`,
    [tenantId, conversationId, limit],
  );
  return rows.map(mapMessage);
}

export async function insertMessage(
  sql: Sql,
  tenantId: string,
  m: Omit<ChatMessage, "id" | "createdAt"> & { createdAt?: Date },
) {
  const [row] = await sql.query(
    `insert into chatbot.messages (tenant_id, conversation_id, role, content, mode, answered, confidence, sources, created_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, coalesce($9::timestamptz, clock_timestamp())) returning *`,
    [
      tenantId,
      m.conversationId,
      m.role,
      m.content,
      m.mode,
      m.answered,
      m.confidence,
      JSON.stringify(m.sources),
      m.createdAt?.toISOString() ?? null,
    ],
  );
  await sql.query(
    `update chatbot.conversations set message_count = message_count + 1, last_message_at = now() where tenant_id = $1 and id = $2`,
    [tenantId, m.conversationId],
  );
  return mapMessage(row);
}

/* ---------------- unanswered questions ---------------- */

function mapUnanswered(r: Row): UnansweredQuestion {
  return {
    id: r.id as string,
    question: r.question as string,
    reason: r.reason as UnansweredReason,
    status: r.status as UnansweredQuestion["status"],
    occurrences: Number(r.occurrences),
    firstAskedAt: new Date(r.first_asked_at as string),
    lastAskedAt: new Date(r.last_asked_at as string),
    resolvedEntryId: (r.resolved_entry_id as string | null) ?? null,
  };
}

export const normalizeQuestion = (q: string) =>
  q
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Records an unanswered question, folding it into an open question that is the
 * same text or semantically near-identical, so recurring gaps surface with a
 * count instead of as duplicates.
 */
export async function recordUnanswered(
  sql: Sql,
  tenantId: string,
  u: {
    question: string;
    reason: UnansweredReason;
    embedding: number[] | null;
    model: string | null;
    conversationId: string | null;
    mergeSimilarity: number;
  },
) {
  const normalized = normalizeQuestion(u.question);
  let match = (
    await sql.query<{ id: string }>(
      `select id from chatbot.unanswered_questions where tenant_id = $1 and status = 'open' and normalized = $2 limit 1`,
      [tenantId, normalized],
    )
  )[0];
  if (!match && u.embedding && u.model) {
    match = (
      await sql.query<{ id: string }>(
        `select id from chatbot.unanswered_questions
          where tenant_id = $1 and status = 'open' and embedding_model = $3
            and 1 - (embedding <=> $2::vector) >= $4
          order by embedding <=> $2::vector limit 1`,
        [tenantId, toVector(u.embedding), u.model, u.mergeSimilarity],
      )
    )[0];
  }
  if (match) {
    await sql.query(
      `update chatbot.unanswered_questions
          set occurrences = occurrences + 1, last_asked_at = now(), last_conversation_id = $3
        where tenant_id = $1 and id = $2`,
      [tenantId, match.id, u.conversationId],
    );
    return match.id;
  }
  const [row] = await sql.query<{ id: string }>(
    `insert into chatbot.unanswered_questions
       (tenant_id, question, normalized, embedding, embedding_model, reason, last_conversation_id)
     values ($1, $2, $3, $4::vector, $5, $6, $7) returning id`,
    [tenantId, u.question, normalized, u.embedding ? toVector(u.embedding) : null, u.model, u.reason, u.conversationId],
  );
  return row.id;
}

export async function listUnanswered(sql: Sql, tenantId: string, status: UnansweredQuestion["status"] | undefined) {
  const rows = await sql.query(
    `select * from chatbot.unanswered_questions
      where tenant_id = $1 and ($2::text is null or status = $2)
      order by (status = 'open') desc, occurrences desc, last_asked_at desc limit 500`,
    [tenantId, status ?? null],
  );
  return rows.map(mapUnanswered);
}

export async function getUnanswered(sql: Sql, tenantId: string, id: string) {
  const rows = await sql.query(`select * from chatbot.unanswered_questions where tenant_id = $1 and id = $2`, [tenantId, id]);
  return rows[0] ? mapUnanswered(rows[0]) : null;
}

export async function setUnansweredStatus(
  sql: Sql,
  tenantId: string,
  id: string,
  status: UnansweredQuestion["status"],
  resolvedEntryId: string | null = null,
) {
  const rows = await sql.query(
    `update chatbot.unanswered_questions
        set status = $3,
            resolved_entry_id = coalesce($4, resolved_entry_id),
            resolved_at = case when $3 = 'open' then null else now() end
      where tenant_id = $1 and id = $2 returning *`,
    [tenantId, id, status, resolvedEntryId],
  );
  return rows[0] ? mapUnanswered(rows[0]) : null;
}
