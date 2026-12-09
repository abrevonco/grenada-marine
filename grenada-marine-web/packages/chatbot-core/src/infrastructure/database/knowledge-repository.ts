import type { KnowledgeKind, KnowledgeSource, KnowledgeStatus } from "@abrevon/chatbot-contracts";
import type { DocumentRecord, KnowledgeEntry, RetrievedPassage } from "../../domain/types";
import { toVector, type Row, type Sql } from "./database";

/* All functions here must run inside Database.withTenant; tenant_id filters are
   repeated explicitly as defence in depth alongside row-level security. */

const ENTRY_COLUMNS = `e.id, e.tenant_id, e.kind, e.title, e.content, e.category, e.source, e.url, e.status,
  e.document_id, e.metadata, e.index_status, e.index_error, e.indexed_at, e.created_at, e.updated_at, e.published_at,
  (select count(*)::int from chatbot.knowledge_chunks c where c.entry_id = e.id and c.tenant_id = e.tenant_id) as chunk_count`;

function mapEntry(r: Row): KnowledgeEntry {
  return {
    id: r.id as string,
    tenantId: r.tenant_id as string,
    kind: r.kind as KnowledgeKind,
    title: r.title as string,
    content: r.content as string,
    category: (r.category as string | null) ?? null,
    source: r.source as KnowledgeSource,
    url: (r.url as string | null) ?? null,
    status: r.status as KnowledgeStatus,
    documentId: (r.document_id as string | null) ?? null,
    metadata: (r.metadata as Record<string, unknown>) ?? {},
    indexStatus: r.index_status as KnowledgeEntry["indexStatus"],
    indexError: (r.index_error as string | null) ?? null,
    indexedAt: r.indexed_at ? new Date(r.indexed_at as string) : null,
    chunkCount: Number(r.chunk_count ?? 0),
    createdAt: new Date(r.created_at as string),
    updatedAt: new Date(r.updated_at as string),
    publishedAt: r.published_at ? new Date(r.published_at as string) : null,
  };
}

export type EntryFilter = {
  status?: KnowledgeStatus;
  kind?: KnowledgeKind;
  category?: string;
  q?: string;
  limit: number;
  offset: number;
};

export async function listEntries(sql: Sql, tenantId: string, f: EntryFilter) {
  const where = ["e.tenant_id = $1"];
  const params: unknown[] = [tenantId];
  if (f.status) where.push(`e.status = $${params.push(f.status)}`);
  if (f.kind) where.push(`e.kind = $${params.push(f.kind)}`);
  if (f.category) where.push(`e.category = $${params.push(f.category)}`);
  if (f.q) {
    const i = params.push(`%${f.q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
    where.push(`(e.title ilike $${i} or e.content ilike $${i})`);
  }
  const clause = where.join(" and ");
  const rows = await sql.query(
    `select ${ENTRY_COLUMNS} from chatbot.knowledge_entries e where ${clause}
     order by e.updated_at desc limit $${params.length + 1} offset $${params.length + 2}`,
    [...params, f.limit, f.offset],
  );
  const [{ total }] = await sql.query<{ total: number }>(
    `select count(*)::int as total from chatbot.knowledge_entries e where ${clause}`,
    params,
  );
  const categories = await sql.query<{ category: string }>(
    `select distinct category from chatbot.knowledge_entries where tenant_id = $1 and category is not null order by category`,
    [tenantId],
  );
  return { items: rows.map(mapEntry), total, categories: categories.map((c) => c.category) };
}

export async function getEntry(sql: Sql, tenantId: string, id: string): Promise<KnowledgeEntry | null> {
  const rows = await sql.query(
    `select ${ENTRY_COLUMNS} from chatbot.knowledge_entries e where e.tenant_id = $1 and e.id = $2`,
    [tenantId, id],
  );
  return rows[0] ? mapEntry(rows[0]) : null;
}

export async function findWebsiteEntry(sql: Sql, tenantId: string, url: string) {
  const rows = await sql.query(
    `select ${ENTRY_COLUMNS} from chatbot.knowledge_entries e where e.tenant_id = $1 and e.source = 'website' and e.url = $2`,
    [tenantId, url],
  );
  return rows[0] ? mapEntry(rows[0]) : null;
}

export async function findImportedEntry(sql: Sql, tenantId: string, importKey: string) {
  const rows = await sql.query(
    `select ${ENTRY_COLUMNS} from chatbot.knowledge_entries e
      where e.tenant_id = $1 and e.source = 'import' and e.metadata->>'importKey' = $2`,
    [tenantId, importKey],
  );
  return rows[0] ? mapEntry(rows[0]) : null;
}

export type NewEntry = {
  kind: KnowledgeKind;
  title: string;
  content: string;
  category: string | null;
  source: KnowledgeSource;
  url: string | null;
  status: KnowledgeStatus;
  documentId: string | null;
  metadata: Record<string, unknown>;
};

export async function insertEntry(sql: Sql, tenantId: string, e: NewEntry): Promise<KnowledgeEntry> {
  const [row] = await sql.query(
    `insert into chatbot.knowledge_entries
       (tenant_id, kind, title, content, category, source, url, status, document_id, metadata, published_at)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, case when $8 = 'published' then now() end)
     returning id`,
    [tenantId, e.kind, e.title, e.content, e.category, e.source, e.url, e.status, e.documentId, JSON.stringify(e.metadata)],
  );
  return (await getEntry(sql, tenantId, row.id as string))!;
}

export type EntryPatch = Partial<Pick<NewEntry, "title" | "content" | "category" | "url" | "status" | "metadata">>;

export async function updateEntry(sql: Sql, tenantId: string, id: string, p: EntryPatch): Promise<KnowledgeEntry | null> {
  const sets: string[] = [];
  const params: unknown[] = [tenantId, id];
  const set = (col: string, v: unknown) => sets.push(`${col} = $${params.push(v)}`);
  if (p.title !== undefined) set("title", p.title);
  if (p.content !== undefined) set("content", p.content);
  if (p.category !== undefined) set("category", p.category);
  if (p.url !== undefined) set("url", p.url);
  if (p.metadata !== undefined) set("metadata", JSON.stringify(p.metadata));
  if (p.status !== undefined) {
    const i = params.push(p.status);
    sets.push(`status = $${i}`);
    sets.push(`published_at = case when $${i} = 'published' and status <> 'published' then now() else published_at end`);
  }
  if (p.title !== undefined || p.content !== undefined) sets.push(`index_status = 'pending'`);
  if (sets.length === 0) return getEntry(sql, tenantId, id);
  sets.push("updated_at = now()");
  const rows = await sql.query(
    `update chatbot.knowledge_entries set ${sets.join(", ")} where tenant_id = $1 and id = $2 returning id`,
    params,
  );
  return rows[0] ? getEntry(sql, tenantId, id) : null;
}

export async function deleteEntry(sql: Sql, tenantId: string, id: string): Promise<boolean> {
  const rows = await sql.query(`delete from chatbot.knowledge_entries where tenant_id = $1 and id = $2 returning id`, [tenantId, id]);
  return rows.length > 0;
}

/** Entries whose index is missing, failed or built with a different model. */
export async function listEntriesNeedingIndex(sql: Sql, tenantId: string, model: string, limit: number) {
  const rows = await sql.query(
    `select ${ENTRY_COLUMNS} from chatbot.knowledge_entries e
     where e.tenant_id = $1 and (e.index_status <> 'indexed' or e.indexed_model is distinct from $2)
     order by e.updated_at limit $3`,
    [tenantId, model, limit],
  );
  return rows.map(mapEntry);
}

export async function getIndexState(sql: Sql, tenantId: string, id: string) {
  const rows = await sql.query<{ indexed_hash: string | null; indexed_model: string | null; index_status: string }>(
    `select indexed_hash, indexed_model, index_status from chatbot.knowledge_entries where tenant_id = $1 and id = $2`,
    [tenantId, id],
  );
  return rows[0] ?? null;
}

export type ChunkInput = { ordinal: number; heading: string | null; content: string; embedding: number[] };

export async function replaceChunks(
  sql: Sql,
  tenantId: string,
  entryId: string,
  chunks: ChunkInput[],
  model: string,
  hash: string,
) {
  await sql.query(`delete from chatbot.knowledge_chunks where tenant_id = $1 and entry_id = $2`, [tenantId, entryId]);
  for (const c of chunks) {
    await sql.query(
      `insert into chatbot.knowledge_chunks (tenant_id, entry_id, ordinal, heading, content, embedding, embedding_model)
       values ($1, $2, $3, $4, $5, $6::vector, $7)`,
      [tenantId, entryId, c.ordinal, c.heading, c.content, toVector(c.embedding), model],
    );
  }
  await sql.query(
    `update chatbot.knowledge_entries
        set index_status = 'indexed', index_error = null, indexed_hash = $3, indexed_model = $4, indexed_at = now()
      where tenant_id = $1 and id = $2`,
    [tenantId, entryId, hash, model],
  );
}

export async function markIndexFailed(sql: Sql, tenantId: string, entryId: string, error: string) {
  await sql.query(
    `update chatbot.knowledge_entries set index_status = 'failed', index_error = $3 where tenant_id = $1 and id = $2`,
    [tenantId, entryId, error.slice(0, 1000)],
  );
}

/**
 * Hybrid search over published knowledge: nearest neighbours by cosine
 * distance plus PostgreSQL full-text matches, merged and scored. Similarity is
 * always computed for every candidate so thresholds stay meaningful.
 */
export async function searchChunks(
  sql: Sql,
  tenantId: string,
  q: { embedding: number[]; text: string; model: string; candidates: number },
): Promise<RetrievedPassage[]> {
  const rows = await sql.query(
    `with q as (
       select $2::vector as emb,
              -- Any of the question's terms (AND would rarely match a natural question).
              nullif(replace(plainto_tsquery('english', $3)::text, ' & ', ' | '), '')::tsquery as tsq
     ),
     vec as (
       select c.id, row_number() over (order by c.embedding <=> (select emb from q)) as rank
         from chatbot.knowledge_chunks c
         join chatbot.knowledge_entries e on e.id = c.entry_id and e.tenant_id = c.tenant_id
        where c.tenant_id = $1 and e.status = 'published' and c.embedding_model = $4
        order by c.embedding <=> (select emb from q)
        limit $5
     ),
     kw as (
       select c.id, row_number() over (order by ts_rank_cd(c.search_vector, (select tsq from q), 32) desc) as rank
         from chatbot.knowledge_chunks c
         join chatbot.knowledge_entries e on e.id = c.entry_id and e.tenant_id = c.tenant_id
        where c.tenant_id = $1 and e.status = 'published' and c.embedding_model = $4
          and (select tsq from q) is not null and c.search_vector @@ (select tsq from q)
        order by ts_rank_cd(c.search_vector, (select tsq from q), 32) desc
        limit $5
     ),
     ids as (select id from vec union select id from kw)
     select c.id as chunk_id, c.entry_id, c.heading, c.content,
            e.title, e.kind, e.category, e.url, e.metadata->'aliases' as aliases,
            1 - (c.embedding <=> q.emb) as similarity,
            coalesce(ts_rank_cd(c.search_vector, q.tsq, 32), 0) as keyword_score,
            vec.rank::int as vec_rank, kw.rank::int as kw_rank
       from ids
       left join vec on vec.id = ids.id
       left join kw on kw.id = ids.id
       join chatbot.knowledge_chunks c on c.id = ids.id
       join chatbot.knowledge_entries e on e.id = c.entry_id and e.tenant_id = c.tenant_id
      cross join q`,
    [tenantId, toVector(q.embedding), q.text, q.model, q.candidates],
  );
  return rows.map((r) => {
    const similarity = Number(r.similarity);
    const keywordScore = Number(r.keyword_score);
    return {
      chunkId: r.chunk_id as string,
      entryId: r.entry_id as string,
      title: r.title as string,
      kind: r.kind as KnowledgeKind,
      category: (r.category as string | null) ?? null,
      url: (r.url as string | null) ?? null,
      heading: (r.heading as string | null) ?? null,
      content: r.content as string,
      similarity,
      keywordScore,
      score: similarity,
      aliases: Array.isArray(r.aliases) ? (r.aliases as unknown[]).filter((a): a is string => typeof a === "string") : undefined,
      vecRank: r.vec_rank == null ? null : Number(r.vec_rank),
      kwRank: r.kw_rank == null ? null : Number(r.kw_rank),
    };
  });
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

function mapDocument(r: Row): DocumentRecord {
  return {
    id: r.id as string,
    tenantId: r.tenant_id as string,
    filename: r.filename as string,
    mimeType: r.mime_type as string,
    byteSize: Number(r.byte_size),
    storageKey: r.storage_key as string,
    checksum: r.checksum as string,
    status: r.status as DocumentRecord["status"],
    error: (r.error as string | null) ?? null,
    pageCount: r.page_count == null ? null : Number(r.page_count),
    entryId: (r.entry_id as string | null) ?? null,
    createdAt: new Date(r.created_at as string),
    updatedAt: new Date(r.updated_at as string),
  };
}

const DOC_COLUMNS = `d.*, (select e.id from chatbot.knowledge_entries e where e.document_id = d.id and e.tenant_id = d.tenant_id) as entry_id`;

export async function insertDocument(
  sql: Sql,
  tenantId: string,
  d: { filename: string; mimeType: string; byteSize: number; storageKey: string; checksum: string },
): Promise<DocumentRecord> {
  const [row] = await sql.query(
    `insert into chatbot.documents (tenant_id, filename, mime_type, byte_size, storage_key, checksum)
     values ($1, $2, $3, $4, $5, $6) returning *, null as entry_id`,
    [tenantId, d.filename, d.mimeType, d.byteSize, d.storageKey, d.checksum],
  );
  return mapDocument(row);
}

export async function updateDocument(
  sql: Sql,
  tenantId: string,
  id: string,
  p: { status: DocumentRecord["status"]; error?: string | null; pageCount?: number | null },
) {
  await sql.query(
    `update chatbot.documents set status = $3, error = $4, page_count = coalesce($5, page_count), updated_at = now()
      where tenant_id = $1 and id = $2`,
    [tenantId, id, p.status, p.error ?? null, p.pageCount ?? null],
  );
}

export async function getDocument(sql: Sql, tenantId: string, id: string) {
  const rows = await sql.query(`select ${DOC_COLUMNS} from chatbot.documents d where d.tenant_id = $1 and d.id = $2`, [tenantId, id]);
  return rows[0] ? mapDocument(rows[0]) : null;
}

export async function listDocuments(sql: Sql, tenantId: string) {
  const rows = await sql.query(
    `select ${DOC_COLUMNS} from chatbot.documents d where d.tenant_id = $1 order by d.created_at desc limit 500`,
    [tenantId],
  );
  return rows.map(mapDocument);
}

export async function deleteDocument(sql: Sql, tenantId: string, id: string) {
  await sql.query(`delete from chatbot.documents where tenant_id = $1 and id = $2`, [tenantId, id]);
}
