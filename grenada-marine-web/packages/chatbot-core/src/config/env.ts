import path from "node:path";
import type { EmbeddingProvider, LLMProvider } from "../domain/ports";
import { createPgDatabase, createPGliteDatabase, type Database } from "../infrastructure/database/database";
import { createLocalFileStorage } from "../infrastructure/documents/storage";
import { createPageFetcher } from "../infrastructure/documents/page-fetcher";
import { createHashingEmbeddings, createOllamaEmbeddings, createOpenAIEmbeddings } from "../infrastructure/embeddings/providers";
import { createAnthropicLLM, createOllamaLLM, createOpenAICompatibleLLM } from "../infrastructure/llm/providers";
import { createChatbotEngine } from "../engine";

type Env = Record<string, string | undefined>;

const flag = (v: string | undefined, fallback: boolean) => (v == null || v === "" ? fallback : /^(1|true|yes|on)$/i.test(v));

function required(env: Env, name: string): string {
  const v = env[name];
  if (!v) throw new Error(`${name} is required for the selected chatbot configuration.`);
  return v;
}

export function embeddingsFromEnv(env: Env = process.env): EmbeddingProvider {
  const provider = (env.EMBEDDING_PROVIDER ?? "ollama").toLowerCase();
  const dims = env.EMBEDDING_DIMENSIONS ? Number(env.EMBEDDING_DIMENSIONS) : undefined;
  switch (provider) {
    case "ollama":
      return createOllamaEmbeddings({
        baseUrl: env.OLLAMA_BASE_URL ?? "http://localhost:11434",
        model: env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text",
        dimensions: dims,
      });
    case "openai":
      return createOpenAIEmbeddings({
        baseUrl: env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
        apiKey: required(env, "OPENAI_API_KEY"),
        model: env.OPENAI_EMBED_MODEL ?? "text-embedding-3-small",
        dimensions: dims ?? 768,
      });
    case "hashing":
      return createHashingEmbeddings(dims ?? 768);
    default:
      throw new Error(`Unknown EMBEDDING_PROVIDER "${provider}" (use ollama, openai or hashing).`);
  }
}

/**
 * LLM providers are enabled by configuration. Keys stay on the server; tenants
 * only choose among the provider ids listed here.
 */
export function llmProvidersFromEnv(env: Env = process.env): LLMProvider[] {
  const available: Record<string, () => LLMProvider | null> = {
    ollama: () =>
      env.OLLAMA_CHAT_MODEL
        ? createOllamaLLM({ baseUrl: env.OLLAMA_BASE_URL ?? "http://localhost:11434", defaultModel: env.OLLAMA_CHAT_MODEL })
        : null,
    anthropic: () =>
      env.ANTHROPIC_API_KEY
        ? createAnthropicLLM({ apiKey: env.ANTHROPIC_API_KEY, defaultModel: env.ANTHROPIC_MODEL ?? "claude-haiku-5-5" })
        : null,
    openai: () =>
      env.OPENAI_API_KEY && env.OPENAI_MODEL
        ? createOpenAICompatibleLLM({
            id: "openai",
            label: env.OPENAI_LABEL ?? "OpenAI-compatible",
            baseUrl: env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
            apiKey: env.OPENAI_API_KEY,
            defaultModel: env.OPENAI_MODEL,
          })
        : null,
  };
  const order = (env.LLM_PROVIDERS ?? "ollama,anthropic,openai")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return order.map((id) => available[id]?.() ?? null).filter((p): p is LLMProvider => p !== null);
}

export async function databaseFromEnv(env: Env = process.env, cwd = process.cwd()): Promise<{ db: Database; kind: "postgres" | "pglite" }> {
  if (env.DATABASE_URL) {
    const pg = await import("pg");
    const Pool = pg.default?.Pool ?? pg.Pool;
    const pool = new Pool({ connectionString: env.DATABASE_URL, max: Number(env.DATABASE_POOL_SIZE ?? 10) });
    return { db: createPgDatabase(pool), kind: "postgres" };
  }
  if (env.NODE_ENV === "production" && !flag(env.CHATBOT_ALLOW_PGLITE, false)) {
    throw new Error("DATABASE_URL is required in production.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { vector } = await import("@electric-sql/pglite-pgvector");
  const dir = path.resolve(cwd, env.CHATBOT_PGLITE_DIR ?? ".data/chatbot-pglite");
  const lite = await PGlite.create({ dataDir: dir, extensions: { vector } });
  return { db: createPGliteDatabase(lite), kind: "pglite" };
}

/**
 * Builds a ready engine from environment variables (see .env.example).
 * Migrations run automatically unless CHATBOT_AUTO_MIGRATE=false.
 */
export async function createEngineFromEnv(env: Env = process.env, cwd = process.cwd()) {
  const embeddings = embeddingsFromEnv(env);
  const { db, kind } = await databaseFromEnv(env, cwd);
  const engine = createChatbotEngine({
    database: db,
    embeddings,
    llmProviders: llmProvidersFromEnv(env),
    storage: createLocalFileStorage(path.resolve(cwd, env.CHATBOT_STORAGE_DIR ?? ".data/chatbot-uploads")),
    pageFetcher: createPageFetcher({ allowPrivateNetworks: flag(env.CHATBOT_ALLOW_PRIVATE_FETCH, env.NODE_ENV !== "production") }),
  });
  if (flag(env.CHATBOT_AUTO_MIGRATE, true)) await engine.migrate();
  return Object.assign(engine, { databaseKind: kind });
}
