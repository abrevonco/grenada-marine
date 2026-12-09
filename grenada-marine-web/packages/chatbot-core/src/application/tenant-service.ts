import { createHash, randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import type {
  KeyScope,
  Plan,
  PublicConfig,
  TenantConfig,
  UpdateConfigRequest,
} from "@abrevon/chatbot-contracts";
import type { Database, TenantTx } from "../infrastructure/database/client";
import { apiKeys, tenantConfig, tenants } from "../infrastructure/database/schema";
import { ChatbotError } from "../domain/errors";
import type { AuthContext } from "../domain/types";

const KEY_PREFIX: Record<KeyScope, string> = { admin: "abv_sk_", chat: "abv_pk_" };

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export type ProvisionTenantInput = {
  slug: string;
  name: string;
  plan?: Plan;
  config?: Partial<Omit<TenantConfig, "name" | "plan">>;
  /** Origins allowed to use the chat key from a browser. Empty = any origin. */
  chatOrigins?: string[];
};

export type ProvisionedTenant = { tenantId: string; adminKey: string; chatKey: string };

/** Resolves a bearer key to its tenant. The tenant id never comes from the client. */
export async function authenticate(
  database: Database,
  key: string | null | undefined,
  origin: string | null | undefined,
): Promise<AuthContext> {
  if (!key || !/^abv_(sk|pk)_[A-Za-z0-9_-]{20,}$/.test(key)) {
    throw new ChatbotError("unauthorized", "Missing or invalid API key");
  }
  const rows = [
    ...(await database.db.execute<{ tenant_id: string; scope: KeyScope; allowed_origins: string[] }>(
      sql`select * from chatbot.resolve_api_key(${hashKey(key)})`,
    )),
  ];
  const match = rows[0];
  if (!match) throw new ChatbotError("unauthorized", "Missing or invalid API key");
  if (match.scope === "chat" && match.allowed_origins.length > 0 && !match.allowed_origins.includes(origin ?? "")) {
    throw new ChatbotError("forbidden", "This key is not allowed from this origin");
  }
  return { tenantId: match.tenant_id, scope: match.scope };
}

/** Creates a tenant with default configuration and one admin and one chat key. Keys are returned once. */
export async function provisionTenant(database: Database, input: ProvisionTenantInput): Promise<ProvisionedTenant> {
  const tenantId = randomUUID();
  const adminKey = generateKey("admin");
  const chatKey = generateKey("chat");
  await database.withTenant(tenantId, async (tx) => {
    await tx.insert(tenants).values({ id: tenantId, slug: input.slug, name: input.name, plan: input.plan ?? "free" });
    await tx.insert(tenantConfig).values({ tenantId, ...defaultConfig(), ...input.config });
    await insertKey(tx, tenantId, "admin", adminKey, []);
    await insertKey(tx, tenantId, "chat", chatKey, input.chatOrigins ?? []);
  });
  return { tenantId, adminKey, chatKey };
}

/** Issues an additional key for the current tenant. */
export async function createApiKey(
  database: Database,
  tenantId: string,
  scope: KeyScope,
  allowedOrigins: string[] = [],
): Promise<string> {
  const key = generateKey(scope);
  await database.withTenant(tenantId, (tx) => insertKey(tx, tenantId, scope, key, allowedOrigins));
  return key;
}

function generateKey(scope: KeyScope) {
  return KEY_PREFIX[scope] + randomBytes(24).toString("base64url");
}

async function insertKey(tx: TenantTx, tenantId: string, scope: KeyScope, key: string, allowedOrigins: string[]) {
  await tx.insert(apiKeys).values({ tenantId, scope, keyHash: hashKey(key), prefix: key.slice(0, 12), allowedOrigins });
}

function defaultConfig() {
  return {
    answerMode: "extractive" as const,
    minScore: 0.62,
    floorScore: 0.5,
    topK: 5,
    suggestedQuestions: [] as string[],
    fallbackMessage: "I couldn't find that in our information, so I don't want to guess.",
    contactEmail: null,
    contactPhone: null,
  };
}

export class ConfigService {
  constructor(
    private readonly database: Database,
    private readonly tenantId: string,
  ) {}

  get(): Promise<TenantConfig> {
    return this.database.withTenant(this.tenantId, (tx) => loadTenantConfig(tx));
  }

  async publicConfig(): Promise<PublicConfig> {
    const config = await this.get();
    return { name: config.name, suggestedQuestions: config.suggestedQuestions };
  }

  update(input: UpdateConfigRequest): Promise<TenantConfig> {
    return this.database.withTenant(this.tenantId, async (tx) => {
      await tx.update(tenantConfig).set({ ...input, updatedAt: new Date() }).where(eq(tenantConfig.tenantId, this.tenantId));
      return loadTenantConfig(tx);
    });
  }
}

export async function loadTenantConfig(tx: TenantTx): Promise<TenantConfig> {
  const [row] = await tx
    .select({ tenant: tenants, config: tenantConfig })
    .from(tenants)
    .innerJoin(tenantConfig, eq(tenantConfig.tenantId, tenants.id))
    .limit(1);
  if (!row) throw new ChatbotError("unauthorized", "Unknown tenant");
  const { config, tenant } = row;
  return {
    name: tenant.name,
    plan: tenant.plan,
    answerMode: config.answerMode,
    minScore: config.minScore,
    floorScore: config.floorScore,
    topK: config.topK,
    suggestedQuestions: config.suggestedQuestions,
    fallbackMessage: config.fallbackMessage,
    contactEmail: config.contactEmail,
    contactPhone: config.contactPhone,
  };
}
