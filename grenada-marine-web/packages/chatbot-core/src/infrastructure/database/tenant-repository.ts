import type { Plan, TenantConfig } from "@abrevon/chatbot-contracts";
import type { Tenant } from "../../domain/types";
import type { Row, Sql } from "./database";

export function mapTenant(r: Row, normalizeConfig: (raw: unknown) => TenantConfig): Tenant {
  return {
    id: r.id as string,
    slug: r.slug as string,
    name: r.name as string,
    plan: r.plan as Plan,
    status: r.status as Tenant["status"],
    config: normalizeConfig(r.config),
    createdAt: new Date(r.created_at as string),
    updatedAt: new Date(r.updated_at as string),
  };
}

/* ---------------- system scope (owner role, before a tenant is known) ---------------- */

export async function insertTenant(sql: Sql, t: { slug: string; name: string; plan: Plan; config: TenantConfig }) {
  const [row] = await sql.query(
    `insert into chatbot.tenants (slug, name, plan, config) values ($1, $2, $3, $4) returning *`,
    [t.slug, t.name, t.plan, JSON.stringify(t.config)],
  );
  return row;
}

export async function findTenantBySlug(sql: Sql, slug: string) {
  return (await sql.query(`select * from chatbot.tenants where slug = $1`, [slug]))[0] ?? null;
}

export async function listTenants(sql: Sql) {
  return sql.query(`select * from chatbot.tenants order by created_at`);
}

export async function setTenantPlan(sql: Sql, tenantId: string, plan: Plan) {
  return (await sql.query(`update chatbot.tenants set plan = $2, updated_at = now() where id = $1 returning *`, [tenantId, plan]))[0] ?? null;
}

export async function setTenantStatus(sql: Sql, tenantId: string, status: Tenant["status"]) {
  return (await sql.query(`update chatbot.tenants set status = $2, updated_at = now() where id = $1 returning *`, [tenantId, status]))[0] ?? null;
}

export async function insertApiKey(
  sql: Sql,
  k: { tenantId: string; kind: "publishable" | "secret"; hash: string; prefix: string; label: string | null },
) {
  const [row] = await sql.query(
    `insert into chatbot.api_keys (tenant_id, kind, key_hash, key_prefix, label) values ($1, $2, $3, $4, $5) returning id, created_at`,
    [k.tenantId, k.kind, k.hash, k.prefix, k.label],
  );
  return row;
}

/** Looks up an active key and its tenant. Updates last_used_at at most once a minute. */
export async function resolveApiKey(sql: Sql, hash: string) {
  const rows = await sql.query(
    `select k.id as key_id, k.kind, t.*
       from chatbot.api_keys k join chatbot.tenants t on t.id = k.tenant_id
      where k.key_hash = $1 and k.revoked_at is null`,
    [hash],
  );
  if (!rows[0]) return null;
  await sql.query(
    `update chatbot.api_keys set last_used_at = now()
      where id = $1 and (last_used_at is null or last_used_at < now() - interval '1 minute')`,
    [rows[0].key_id],
  );
  return rows[0];
}

export async function insertSession(sql: Sql, s: { tenantId: string; apiKeyId: string; tokenHash: string; expiresAt: Date }) {
  await sql.query(
    `insert into chatbot.admin_sessions (tenant_id, api_key_id, token_hash, expires_at) values ($1, $2, $3, $4)`,
    [s.tenantId, s.apiKeyId, s.tokenHash, s.expiresAt.toISOString()],
  );
  await sql.query(`delete from chatbot.admin_sessions where expires_at < now()`);
}

export async function resolveSession(sql: Sql, tokenHash: string) {
  const rows = await sql.query(
    `select s.expires_at as session_expires_at, t.*
       from chatbot.admin_sessions s
       join chatbot.api_keys k on k.id = s.api_key_id and k.revoked_at is null
       join chatbot.tenants t on t.id = s.tenant_id
      where s.token_hash = $1 and s.expires_at > now()`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function deleteSession(sql: Sql, tokenHash: string) {
  await sql.query(`delete from chatbot.admin_sessions where token_hash = $1`, [tokenHash]);
}

/* ---------------- tenant scope ---------------- */

export async function getTenantRow(sql: Sql, tenantId: string) {
  return (await sql.query(`select * from chatbot.tenants where id = $1`, [tenantId]))[0] ?? null;
}

export async function updateTenantConfig(sql: Sql, tenantId: string, config: TenantConfig) {
  return (
    await sql.query(`update chatbot.tenants set config = $2, updated_at = now() where id = $1 returning *`, [
      tenantId,
      JSON.stringify(config),
    ])
  )[0];
}

export async function listApiKeys(sql: Sql, tenantId: string) {
  return sql.query<{ id: string; kind: string; key_prefix: string; label: string | null; created_at: string; last_used_at: string | null; revoked_at: string | null }>(
    `select id, kind, key_prefix, label, created_at, last_used_at, revoked_at from chatbot.api_keys where tenant_id = $1 order by created_at`,
    [tenantId],
  );
}

export async function revokeApiKey(sql: Sql, tenantId: string, keyId: string) {
  const rows = await sql.query(
    `update chatbot.api_keys set revoked_at = now() where tenant_id = $1 and id = $2 and revoked_at is null returning id`,
    [tenantId, keyId],
  );
  return rows.length > 0;
}
