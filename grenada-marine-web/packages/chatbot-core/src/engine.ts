import type { z } from "zod";
import {
  CreateKnowledgeRequest,
  ListKnowledgeQuery,
  ListUnansweredQuery,
  ResolveUnansweredRequest,
  SendMessageRequest,
  UpdateConfigRequest,
  UpdateKnowledgeRequest,
} from "@abrevon/chatbot-contracts";
import { createDatabase, isUuid, type Database } from "./infrastructure/database/client";
import { HybridRetriever } from "./infrastructure/retrieval/hybrid";
import { ChatbotError } from "./domain/errors";
import type { AuthContext, Embedder } from "./domain/types";
import { ChatService } from "./application/chat-service";
import { KnowledgeService } from "./application/knowledge-service";
import { UnansweredService } from "./application/unanswered-service";
import {
  ConfigService,
  authenticate,
  createApiKey,
  provisionTenant,
  type ProvisionTenantInput,
} from "./application/tenant-service";
import { ExtractiveAnswerStrategy } from "./application/strategies/extractive";
import { ScopeGuard } from "./application/scope-guard";
import type { StrategyRegistry } from "./application/strategies/resolve";

export type ChatbotEngineOptions = {
  /** Runtime connection string. Must use a role subject to RLS (chatbot_app), never the owner. */
  databaseUrl: string;
  embedder: Embedder;
  /** Additional strategies (the LLM strategy in the paid tier). Extractive is always present. */
  strategies?: StrategyRegistry;
  maxConnections?: number;
};

export type ChatbotEngine = ReturnType<typeof createChatbotEngine>;
export type ChatbotSession = ReturnType<ChatbotEngine["session"]>;

/**
 * Entry point of the knowledge assistant. Framework-agnostic: adapters
 * (Next.js route handlers, server actions, a future standalone server)
 * authenticate a key, open a session and call its methods with untrusted
 * input; sessions validate input against the contracts and enforce scope.
 */
export function createChatbotEngine(options: ChatbotEngineOptions) {
  const database: Database = createDatabase(options.databaseUrl, { max: options.maxConnections });
  const retriever = new HybridRetriever(database, options.embedder);
  const strategies = { ...options.strategies, extractive: new ExtractiveAnswerStrategy() };
  const scopeGuard = new ScopeGuard(options.embedder);

  function session(auth: AuthContext) {
    const { tenantId } = auth;
    const requireAdmin = () => {
      if (auth.scope !== "admin") throw new ChatbotError("forbidden", "This key cannot manage the assistant");
    };
    // Session methods are async so validation and scope errors surface as rejections.
    const admin =
      <A extends unknown[], R>(fn: (...args: A) => Promise<R>) =>
      async (...args: A): Promise<R> => {
        requireAdmin();
        return fn(...args);
      };

    const chat = new ChatService(database, retriever, strategies, scopeGuard, tenantId);
    const knowledge = new KnowledgeService(database, options.embedder, tenantId);
    const unanswered = new UnansweredService(database, tenantId);
    const config = new ConfigService(database, tenantId);

    return {
      auth,
      sendMessage: async (input: unknown) => chat.sendMessage(parse(SendMessageRequest, input)),
      getConversation: async (id: string) => chat.getConversation(checkId(id, "Conversation")),
      publicConfig: async () => config.publicConfig(),

      listKnowledge: admin((query: unknown = {}) => knowledge.list(parse(ListKnowledgeQuery, query))),
      getKnowledge: admin((id: string) => knowledge.get(checkId(id, "Knowledge entry"))),
      createKnowledge: admin((input: unknown) => knowledge.create(parse(CreateKnowledgeRequest, input))),
      upsertKnowledge: admin(async (input: unknown) => {
        const parsed = parse(CreateKnowledgeRequest, input);
        if (!parsed.externalKey) throw new ChatbotError("invalid_request", "externalKey is required");
        return knowledge.upsertByExternalKey({ ...parsed, externalKey: parsed.externalKey });
      }),
      updateKnowledge: admin((id: string, input: unknown) =>
        knowledge.update(checkId(id, "Knowledge entry"), parse(UpdateKnowledgeRequest, input)),
      ),
      publishKnowledge: admin((id: string) => knowledge.publish(checkId(id, "Knowledge entry"))),
      unpublishKnowledge: admin((id: string) => knowledge.unpublish(checkId(id, "Knowledge entry"))),
      archiveKnowledge: admin((id: string) => knowledge.archive(checkId(id, "Knowledge entry"))),
      deleteKnowledge: admin((id: string) => knowledge.delete(checkId(id, "Knowledge entry"))),
      reindexKnowledge: admin(() => knowledge.reindexAll()),

      listUnanswered: admin((query: unknown = {}) => unanswered.list(parse(ListUnansweredQuery, query))),
      resolveUnanswered: admin((id: string, input: unknown) =>
        unanswered.resolve(checkId(id, "Unanswered question"), parse(ResolveUnansweredRequest, input).entryId),
      ),
      dismissUnanswered: admin((id: string) => unanswered.dismiss(checkId(id, "Unanswered question"))),

      getConfig: admin(() => config.get()),
      updateConfig: admin((input: unknown) => config.update(parse(UpdateConfigRequest, input))),
      createApiKey: admin((scope: "admin" | "chat", allowedOrigins: string[] = []) =>
        createApiKey(database, tenantId, scope, allowedOrigins),
      ),
    };
  }

  return {
    /** Resolves a bearer key (and, for chat keys, the browser Origin) to a tenant. */
    authenticate: (key: string | null | undefined, origin?: string | null) => authenticate(database, key, origin),
    /** Authenticates and opens a session in one step. */
    async connect(key: string | null | undefined, origin?: string | null) {
      return session(await authenticate(database, key, origin));
    },
    session,
    /** Operator-level: creates a tenant with its first keys. Not exposed over the public API. */
    provisionTenant: (input: ProvisionTenantInput) => provisionTenant(database, input),
    close: () => database.close(),
  };
}

function parse<S extends z.ZodType>(schema: S, input: unknown): z.infer<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    const summary = result.error.issues
      .map((i) => (i.path.length ? `${i.path.join(".")}: ${i.message}` : i.message))
      .join("; ");
    throw new ChatbotError("invalid_request", summary, result.error.issues);
  }
  return result.data;
}

function checkId(id: string, what: string): string {
  if (!isUuid(id)) throw new ChatbotError("not_found", `${what} not found`);
  return id;
}
