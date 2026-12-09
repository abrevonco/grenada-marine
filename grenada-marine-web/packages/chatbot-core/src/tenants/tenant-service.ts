import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { UpdateTenantConfigRequest, type Plan, type TenantConfig } from "@abrevon/chatbot-contracts";
import { ChatbotError } from "../domain/errors";
import type { Tenant, TenantContext } from "../domain/types";
import type { Database } from "../infrastructure/database/database";
import * as repo from "../infrastructure/database/tenant-repository";
import { DEFAULT_TENANT_CONFIG, mergeConfig, normalizeConfig } from "./config";

export type ApiKeyKind = "publishable" | "secret";

/** Keys are random; only their SHA-256 is stored. Prefix says what they are. */
const KEY_PREFIX: Record<ApiKeyKind, string> = { publishable: "abv_pk_", secret: "abv_sk_" };

export const hashSecret = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export class TenantService {
  constructor(private readonly db: Database) {}

  private toTenant = (row: Record<string, unknown>): Tenant => repo.mapTenant(row, normalizeConfig);

  /* ---------------- provisioning (platform operator only) ---------------- */

  async createTenant(input: { slug: string; name: string; plan?: Plan; config?: Partial<TenantConfig> }) {
    const config = normalizeConfig({ ...DEFAULT_TENANT_CONFIG, ...input.config });
    return this.db.system(async (sql) => {
      if (await repo.findTenantBySlug(sql, input.slug)) {
        throw new ChatbotError("conflict", `A tenant with slug "${input.slug}" already exists.`);
      }
      return this.toTenant(await repo.insertTenant(sql, { slug: input.slug, name: input.name, plan: input.plan ?? "free", config }));
    });
  }

  async findBySlug(slug: string): Promise<Tenant | null> {
    return this.db.system(async (sql) => {
      const row = await repo.findTenantBySlug(sql, slug);
      return row ? this.toTenant(row) : null;
    });
  }

  async listTenants(): Promise<Tenant[]> {
    return this.db.system(async (sql) => (await repo.listTenants(sql)).map(this.toTenant));
  }

  async setPlan(tenantId: string, plan: Plan): Promise<Tenant> {
    const row = await this.db.system((sql) => repo.setTenantPlan(sql, tenantId, plan));
    if (!row) throw new ChatbotError("not_found", "Tenant not found.");
    return this.toTenant(row);
  }

  async setStatus(tenantId: string, status: Tenant["status"]): Promise<Tenant> {
    const row = await this.db.system((sql) => repo.setTenantStatus(sql, tenantId, status));
    if (!row) throw new ChatbotError("not_found", "Tenant not found.");
    return this.toTenant(row);
  }

  /** Issues a key. The plaintext is returned once and never stored. */
  async issueApiKey(tenantId: string, kind: ApiKeyKind, label: string | null = null) {
    const key = KEY_PREFIX[kind] + randomToken(24);
    const row = await this.db.system((sql) =>
      repo.insertApiKey(sql, { tenantId, kind, hash: hashSecret(key), prefix: key.slice(0, 14), label }),
    );
    return { id: row.id as string, key, kind };
  }

  /* ---------------- authentication ---------------- */

  /**
   * Resolves an API key to a tenant context. This is the only way a request
   * gains a tenant: identifiers in URLs or bodies are never trusted.
   */
  async authenticateKey(rawKey: string, expected: ApiKeyKind | "any"): Promise<{ ctx: TenantContext; kind: ApiKeyKind; keyId: string }> {
    const kind = rawKey.startsWith(KEY_PREFIX.secret) ? "secret" : rawKey.startsWith(KEY_PREFIX.publishable) ? "publishable" : null;
    if (!kind || rawKey.length > 120) throw new ChatbotError("unauthorized", "Invalid API key.");
    if (expected !== "any" && kind !== expected) {
      throw new ChatbotError(
        kind === "secret" ? "forbidden" : "unauthorized",
        expected === "secret" ? "This endpoint requires a secret (admin) key." : "Use a publishable key for visitor endpoints.",
      );
    }
    const row = await this.db.system((sql) => repo.resolveApiKey(sql, hashSecret(rawKey)));
    if (!row || row.kind !== kind) throw new ChatbotError("unauthorized", "Invalid API key.");
    const tenant = this.toTenant(row);
    this.assertActive(tenant);
    return { ctx: { tenant, actor: kind === "secret" ? "admin" : "visitor" }, kind, keyId: row.key_id as string };
  }

  /** Exchanges a secret key for a short-lived admin session (browser admin UI). */
  async createAdminSession(secretKey: string) {
    const { ctx, keyId } = await this.authenticateKey(secretKey, "secret");
    const token = randomToken(32);
    const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
    await this.db.system((sql) => repo.insertSession(sql, { tenantId: ctx.tenant.id, apiKeyId: keyId, tokenHash: hashSecret(token), expiresAt }));
    return { token, expiresAt, ctx };
  }

  async authenticateSession(token: string): Promise<{ ctx: TenantContext; expiresAt: Date }> {
    if (!token || token.length > 100) throw new ChatbotError("unauthorized", "Not signed in.");
    const row = await this.db.system((sql) => repo.resolveSession(sql, hashSecret(token)));
    if (!row) throw new ChatbotError("unauthorized", "Your session has expired. Sign in again.");
    const tenant = this.toTenant(row);
    this.assertActive(tenant);
    return { ctx: { tenant, actor: "admin" }, expiresAt: new Date(row.session_expires_at as string) };
  }

  async endAdminSession(token: string) {
    await this.db.system((sql) => repo.deleteSession(sql, hashSecret(token)));
  }

  /** For trusted server code that already knows the tenant (CLI, seeding, jobs). */
  async systemContext(slug: string): Promise<TenantContext> {
    const tenant = await this.findBySlug(slug);
    if (!tenant) throw new ChatbotError("not_found", `Tenant "${slug}" not found.`);
    return { tenant, actor: "system" };
  }

  private assertActive(tenant: Tenant) {
    if (tenant.status !== "active") throw new ChatbotError("forbidden", "This assistant is not currently available.");
  }

  /* ---------------- tenant self-service ---------------- */

  async refresh(ctx: TenantContext): Promise<Tenant> {
    return this.db.withTenant(ctx.tenant.id, async (sql) => {
      const row = await repo.getTenantRow(sql, ctx.tenant.id);
      if (!row) throw new ChatbotError("not_found", "Tenant not found.");
      return this.toTenant(row);
    });
  }

  async updateConfig(ctx: TenantContext, patch: unknown, validate: (config: TenantConfig) => void): Promise<Tenant> {
    requireAdmin(ctx);
    const parsed = UpdateTenantConfigRequest.safeParse(patch);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid configuration.", parsed.error.issues);
    return this.db.withTenant(ctx.tenant.id, async (sql) => {
      const row = await repo.getTenantRow(sql, ctx.tenant.id);
      if (!row) throw new ChatbotError("not_found", "Tenant not found.");
      const current = this.toTenant(row);
      let next: TenantConfig;
      try {
        next = mergeConfig(current.config, parsed.data);
      } catch (err) {
        throw new ChatbotError("bad_request", "Invalid configuration.", (err as { issues?: unknown }).issues);
      }
      validate(next);
      return this.toTenant(await repo.updateTenantConfig(sql, ctx.tenant.id, next));
    });
  }

  async listApiKeys(ctx: TenantContext) {
    requireAdmin(ctx);
    return this.db.withTenant(ctx.tenant.id, (sql) => repo.listApiKeys(sql, ctx.tenant.id));
  }

  async revokeApiKey(ctx: TenantContext, keyId: string) {
    requireAdmin(ctx);
    const ok = await this.db.withTenant(ctx.tenant.id, (sql) => repo.revokeApiKey(sql, ctx.tenant.id, keyId));
    if (!ok) throw new ChatbotError("not_found", "API key not found.");
  }
}

export function requireAdmin(ctx: TenantContext) {
  if (ctx.actor === "visitor") throw new ChatbotError("forbidden", "This action requires admin access.");
}
