import type { Sql } from "./database";

export type UsageEventInput = {
  kind: "message" | "llm" | "embedding";
  conversationId?: string | null;
  messageId?: string | null;
  mode?: string | null;
  answered?: boolean | null;
  provider?: string | null;
  model?: string | null;
  inputTokens?: number;
  outputTokens?: number;
  status: "ok" | "error" | "blocked";
  errorCode?: string | null;
  errorMessage?: string | null;
  latencyMs?: number | null;
};

export async function insertUsageEvent(sql: Sql, tenantId: string, e: UsageEventInput) {
  await sql.query(
    `insert into chatbot.usage_events
       (tenant_id, kind, conversation_id, message_id, mode, answered, provider, model,
        input_tokens, output_tokens, status, error_code, error_message, latency_ms)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
    [
      tenantId,
      e.kind,
      e.conversationId ?? null,
      e.messageId ?? null,
      e.mode ?? null,
      e.answered ?? null,
      e.provider ?? null,
      e.model ?? null,
      Math.max(0, Math.round(e.inputTokens ?? 0)),
      Math.max(0, Math.round(e.outputTokens ?? 0)),
      e.status,
      e.errorCode ?? null,
      e.errorMessage?.slice(0, 1000) ?? null,
      e.latencyMs == null ? null : Math.round(e.latencyMs),
    ],
  );
}

/** [start, end) of a UTC month given as YYYY-MM. */
export function monthRange(month: string): [Date, Date] {
  const [y, m] = month.split("-").map(Number);
  return [new Date(Date.UTC(y, m - 1, 1)), new Date(Date.UTC(y, m, 1))];
}

export const currentMonth = (now = new Date()) =>
  `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;

export async function monthTotals(sql: Sql, tenantId: string, month: string) {
  const [from, to] = monthRange(month);
  const [row] = await sql.query<Record<string, number>>(
    `select
       count(*) filter (where e.kind = 'message' and e.status = 'ok')::int as messages,
       count(*) filter (where e.kind = 'message' and e.status = 'ok' and coalesce(c.channel, 'api') <> 'playground')::int as visitor_messages,
       count(*) filter (where e.kind = 'message' and e.status = 'ok' and e.mode = 'extractive')::int as extractive,
       count(*) filter (where e.kind = 'message' and e.status = 'ok' and e.mode = 'llm')::int as llm,
       count(*) filter (where e.kind = 'message' and e.status = 'ok' and e.answered = true
                          and coalesce(c.channel, 'api') <> 'playground')::int as answered,
       count(*) filter (where e.kind = 'message' and e.status = 'ok' and e.answered = false
                          and coalesce(c.channel, 'api') <> 'playground')::int as unanswered,
       coalesce(sum(e.input_tokens) filter (where e.kind = 'llm'), 0)::int as input_tokens,
       coalesce(sum(e.output_tokens) filter (where e.kind = 'llm'), 0)::int as output_tokens,
       count(*) filter (where e.status = 'error')::int as errors,
       count(*) filter (where e.status = 'blocked')::int as blocked
     from chatbot.usage_events e
     left join chatbot.conversations c on c.id = e.conversation_id and c.tenant_id = e.tenant_id
     where e.tenant_id = $1 and e.created_at >= $2 and e.created_at < $3`,
    [tenantId, from.toISOString(), to.toISOString()],
  );
  return row;
}

export async function monthByModel(sql: Sql, tenantId: string, month: string) {
  const [from, to] = monthRange(month);
  return sql.query<{ provider: string; model: string; requests: number; input_tokens: number; output_tokens: number; errors: number }>(
    `select provider, model, count(*)::int as requests,
            coalesce(sum(input_tokens), 0)::int as input_tokens, coalesce(sum(output_tokens), 0)::int as output_tokens,
            count(*) filter (where status = 'error')::int as errors
       from chatbot.usage_events
      where tenant_id = $1 and kind = 'llm' and created_at >= $2 and created_at < $3
      group by provider, model order by requests desc`,
    [tenantId, from.toISOString(), to.toISOString()],
  );
}

export async function recentErrors(sql: Sql, tenantId: string, month: string, limit = 20) {
  const [from, to] = monthRange(month);
  return sql.query<{ created_at: string; provider: string | null; model: string | null; error_code: string | null; error_message: string | null }>(
    `select created_at, provider, model, error_code, error_message from chatbot.usage_events
      where tenant_id = $1 and status = 'error' and created_at >= $2 and created_at < $3
      order by created_at desc limit $4`,
    [tenantId, from.toISOString(), to.toISOString(), limit],
  );
}

/**
 * Fixed-window counter shared by every server instance. Returns the count for
 * the current window including this hit.
 */
export async function hitRateLimit(sql: Sql, tenantId: string, bucket: string, windowSeconds: number) {
  const [row] = await sql.query<{ count: number }>(
    `insert into chatbot.rate_limit_counters (tenant_id, bucket, window_start, count)
     values ($1, $2, to_timestamp(floor(extract(epoch from now()) / $3) * $3), 1)
     on conflict (tenant_id, bucket, window_start) do update set count = chatbot.rate_limit_counters.count + 1
     returning count`,
    [tenantId, bucket, windowSeconds],
  );
  if (Math.random() < 0.02) {
    await sql.query(`delete from chatbot.rate_limit_counters where tenant_id = $1 and window_start < now() - interval '1 hour'`, [tenantId]);
  }
  return Number(row.count);
}
