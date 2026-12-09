import { UsageService } from "./billing/usage-service";
import { ChatService } from "./chat/chat-service";
import type { EmbeddingProvider, FileStorage, LLMProvider, PageFetcher } from "./domain/ports";
import type { Database } from "./infrastructure/database/database";
import { migrate } from "./infrastructure/database/migrations";
import { createPageFetcher } from "./infrastructure/documents/page-fetcher";
import { DocumentService } from "./knowledge/ingestion/document-service";
import { WebsiteIngestionService } from "./knowledge/ingestion/website-service";
import { KnowledgeService } from "./knowledge/management/knowledge-service";
import { IndexingService } from "./knowledge/processing/indexing-service";
import { RetrievalService } from "./retrieval/retrieval-service";
import { SettingsService } from "./tenants/settings-service";
import { TenantService } from "./tenants/tenant-service";
import { UnansweredService } from "./unanswered/unanswered-service";

export type ChatbotEngineOptions = {
  database: Database;
  embeddings: EmbeddingProvider;
  /** Generative providers available to paid tenants. Order sets the default. */
  llmProviders?: LLMProvider[];
  storage: FileStorage;
  pageFetcher?: PageFetcher;
};

/**
 * Composition root. Everything a host application needs (an HTTP adapter, a
 * CLI, a job runner) is reached through the returned object; none of it knows
 * about the host's framework.
 */
export function createChatbotEngine(opts: ChatbotEngineOptions) {
  const db = opts.database;
  const llmProviders = new Map((opts.llmProviders ?? []).map((p) => [p.id, p]));
  const indexing = new IndexingService(db, opts.embeddings);
  const retrieval = new RetrievalService(db, opts.embeddings);
  const tenants = new TenantService(db);
  const usage = new UsageService(db);
  const knowledge = new KnowledgeService(db, indexing, opts.storage);

  return {
    tenants,
    settings: new SettingsService(db, tenants, usage, opts.embeddings, llmProviders),
    knowledge,
    documents: new DocumentService(db, opts.storage, indexing),
    website: new WebsiteIngestionService(db, opts.pageFetcher ?? createPageFetcher(), indexing),
    indexing,
    retrieval,
    chat: new ChatService(db, retrieval, usage, llmProviders),
    usage,
    unanswered: new UnansweredService(db, knowledge),
    embeddings: opts.embeddings,
    llmProviders,
    database: db,
    migrate: () => migrate(db, { embeddingDimensions: opts.embeddings.dimensions }),
    close: () => db.close(),
  };
}

export type ChatbotEngine = ReturnType<typeof createChatbotEngine>;
