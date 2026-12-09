/**
 * @abrevon/chatbot-core — multi-tenant knowledge assistant engine.
 *
 *   domain/          types, ports (provider interfaces), errors
 *   tenants/         provisioning, API keys, sessions, configuration
 *   knowledge/       management (CRUD/publish), ingestion (documents, website), processing (chunking, indexing)
 *   retrieval/       the shared retrieval pipeline
 *   chat/            conversation use case and answer strategies (extractive, LLM)
 *   billing/         plan entitlements, usage tracking, rate limits
 *   unanswered/      unanswered-question feedback loop
 *   infrastructure/  PostgreSQL/pgvector, embeddings, LLMs, document parsing, storage
 *   http/            framework-independent HTTP adapter (API v1) — import from "@abrevon/chatbot-core/http"
 */
export { createChatbotEngine, type ChatbotEngine, type ChatbotEngineOptions } from "./engine";
export { createEngineFromEnv, databaseFromEnv, embeddingsFromEnv, llmProvidersFromEnv } from "./config/env";

export * from "./domain/types";
export * from "./domain/ports";
export { ChatbotError, ProviderError } from "./domain/errors";

export { PLANS, decideAnswerMode, effectiveLimits } from "./billing/entitlements";
export { DEFAULT_TENANT_CONFIG, normalizeConfig } from "./tenants/config";
export type { ImportedEntry } from "./knowledge/management/knowledge-service";
export type { AnswerStrategy, AnswerContext, AnswerResult } from "./chat/strategies/answer-strategy";
export { ExtractiveAnswerStrategy } from "./chat/strategies/extractive-strategy";
export { LLMAnswerStrategy } from "./chat/strategies/llm-strategy";
export { chunkText } from "./knowledge/processing/chunking";

export { createPgDatabase, createPGliteDatabase, type Database, type Sql } from "./infrastructure/database/database";
export { migrate } from "./infrastructure/database/migrations";
export { createOllamaEmbeddings, createOpenAIEmbeddings, createHashingEmbeddings } from "./infrastructure/embeddings/providers";
export { createOllamaLLM, createOpenAICompatibleLLM, createAnthropicLLM } from "./infrastructure/llm/providers";
export { createLocalFileStorage, createMemoryFileStorage } from "./infrastructure/documents/storage";
export { createPageFetcher } from "./infrastructure/documents/page-fetcher";
