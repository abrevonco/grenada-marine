import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import type { LLMProvider, LLMRequest, LLMResponse, PageFetcher } from "../domain/ports";
import { createChatbotEngine } from "../engine";
import { createPGliteDatabase } from "../infrastructure/database/database";
import { createMemoryFileStorage } from "../infrastructure/documents/storage";
import { createHashingEmbeddings } from "../infrastructure/embeddings/providers";

/** A scripted LLM for tests: records requests, answers with `reply`. */
export function createFakeLLM(reply: (req: LLMRequest) => string | Partial<LLMResponse> | Promise<string | Partial<LLMResponse>>, id = "fake"): LLMProvider & { calls: LLMRequest[] } {
  const calls: LLMRequest[] = [];
  return {
    id,
    label: "Fake",
    defaultModel: "fake-model",
    local: true,
    calls,
    async generate(req) {
      calls.push(req);
      const r = await reply(req);
      const res = typeof r === "string" ? { text: r } : r;
      return { text: "", model: req.model, inputTokens: 100, outputTokens: 20, finishReason: "stop", ...res };
    },
  };
}

export function createStaticPageFetcher(pages: Record<string, string>): PageFetcher {
  return {
    async fetch(url) {
      const body = pages[url];
      return body === undefined
        ? { url, status: 404, contentType: "text/html", body: "" }
        : { url, status: 200, contentType: url.endsWith(".txt") ? "text/plain" : "text/html; charset=utf-8", body };
    },
  };
}

/** In-memory engine: PGlite + pgvector, hashing embeddings, memory storage. */
export async function createTestEngine(opts: { llmProviders?: LLMProvider[]; pageFetcher?: PageFetcher } = {}) {
  const lite = await PGlite.create({ extensions: { vector } });
  const engine = createChatbotEngine({
    database: createPGliteDatabase(lite),
    embeddings: createHashingEmbeddings(256),
    llmProviders: opts.llmProviders,
    storage: createMemoryFileStorage(),
    pageFetcher: opts.pageFetcher,
  });
  await engine.migrate();
  return Object.assign(engine, { pglite: lite });
}
