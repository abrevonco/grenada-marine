import { createHash } from "node:crypto";
import { ProviderError } from "../../domain/errors";
import type { EmbeddingProvider } from "../../domain/ports";
import { postJson } from "../http-client";

/* ------------------------------------------------------------------ */
/* Ollama (local inference, the default)                               */
/* ------------------------------------------------------------------ */

/** Known local models: dimensions, task prefixes and thresholds that suit them. */
const OLLAMA_MODELS: Record<string, { dimensions: number; query?: string; document?: string; min: number; confident: number }> = {
  "nomic-embed-text": { dimensions: 768, query: "search_query: ", document: "search_document: ", min: 0.5, confident: 0.62 },
  "mxbai-embed-large": { dimensions: 1024, query: "Represent this sentence for searching relevant passages: ", min: 0.5, confident: 0.65 },
  "all-minilm": { dimensions: 384, min: 0.35, confident: 0.55 },
  "snowflake-arctic-embed": { dimensions: 1024, query: "Represent this sentence for searching relevant passages: ", min: 0.3, confident: 0.45 },
  "bge-m3": { dimensions: 1024, min: 0.45, confident: 0.6 },
};

export function createOllamaEmbeddings(opts: {
  baseUrl: string;
  model: string;
  dimensions?: number;
  timeoutMs?: number;
}): EmbeddingProvider {
  const known = OLLAMA_MODELS[opts.model.split(":")[0]];
  const dimensions = opts.dimensions ?? known?.dimensions;
  if (!dimensions) {
    throw new Error(`Unknown Ollama embedding model "${opts.model}": set EMBEDDING_DIMENSIONS.`);
  }
  const id = `ollama:${opts.model}`;
  const embed = async (input: string[], signal?: AbortSignal) => {
    const out: number[][] = [];
    for (let i = 0; i < input.length; i += 32) {
      const res = await postJson<{ embeddings: number[][] }>({
        provider: "ollama",
        model: opts.model,
        url: `${opts.baseUrl.replace(/\/$/, "")}/api/embed`,
        body: { model: opts.model, input: input.slice(i, i + 32), truncate: true },
        timeoutMs: opts.timeoutMs ?? 120_000,
        signal,
      });
      out.push(...res.embeddings);
    }
    return checkDims(out, dimensions, id);
  };
  return {
    id,
    dimensions,
    recommendedThresholds: { minSimilarity: known?.min ?? 0.45, confidentSimilarity: known?.confident ?? 0.6 },
    embedDocuments: (texts, signal) => embed(texts.map((t) => (known?.document ?? "") + t), signal),
    embedQuery: async (text, signal) => (await embed([(known?.query ?? "") + text], signal))[0],
  };
}

/* ------------------------------------------------------------------ */
/* OpenAI-compatible hosted embeddings                                 */
/* ------------------------------------------------------------------ */

export function createOpenAIEmbeddings(opts: {
  baseUrl: string;
  apiKey: string;
  model: string;
  dimensions: number;
  timeoutMs?: number;
}): EmbeddingProvider {
  const id = `openai:${opts.model}`;
  const embed = async (input: string[], signal?: AbortSignal) => {
    const out: number[][] = [];
    for (let i = 0; i < input.length; i += 96) {
      const res = await postJson<{ data: { embedding: number[]; index: number }[] }>({
        provider: "openai",
        model: opts.model,
        url: `${opts.baseUrl.replace(/\/$/, "")}/embeddings`,
        headers: { authorization: `Bearer ${opts.apiKey}` },
        body: { model: opts.model, input: input.slice(i, i + 96), dimensions: opts.dimensions },
        timeoutMs: opts.timeoutMs ?? 60_000,
        signal,
      });
      out.push(...res.data.sort((a, b) => a.index - b.index).map((d) => d.embedding));
    }
    return checkDims(out, opts.dimensions, id);
  };
  return {
    id,
    dimensions: opts.dimensions,
    recommendedThresholds: { minSimilarity: 0.3, confidentSimilarity: 0.45 },
    embedDocuments: embed,
    embedQuery: async (text, signal) => (await embed([text], signal))[0],
  };
}

/* ------------------------------------------------------------------ */
/* Hashing embeddings — deterministic, offline, lexical (dev/test)     */
/* ------------------------------------------------------------------ */

const STOPWORDS = new Set(
  "a an and are as at be but by can could do does did for from had has have how i if in into is it its me my no not of on or our so than that the their them then there these they this to too us was we were what when where which who why will with would you your yours".split(
    " ",
  ),
);

/** Crude English stemmer: enough to match "hauling"/"hauled"/"haul". */
export function stem(word: string): string {
  let w = word;
  for (const suffix of ["ations", "ation", "ings", "ing", "ies", "ied", "ers", "er", "ed", "es", "s"]) {
    if (w.length > suffix.length + 2 && w.endsWith(suffix)) {
      w = w.slice(0, -suffix.length) + (suffix === "ies" || suffix === "ied" ? "y" : "");
      break;
    }
  }
  return w;
}

export function contentTokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((t) => !STOPWORDS.has(t)).map(stem);
}

/**
 * Feature-hashed bag of words and bigrams. It understands no synonyms, so it
 * is only for tests and for trying the system without Ollama; similarity
 * values are lower than a neural model's, hence the lower thresholds.
 */
export function createHashingEmbeddings(dimensions = 768): EmbeddingProvider {
  const bucket = (feature: string) => {
    const h = createHash("sha1").update(feature).digest();
    return { index: h.readUInt32BE(0) % dimensions, sign: h[4] & 1 ? 1 : -1 };
  };
  const embedOne = (text: string) => {
    const v = new Array<number>(dimensions).fill(0);
    const tokens = contentTokens(text);
    const features = [...tokens, ...tokens.slice(1).map((t, i) => `${tokens[i]}_${t}`)];
    for (const f of features) {
      const { index, sign } = bucket(f);
      v[index] += sign * (f.includes("_") ? 0.5 : 1);
    }
    const norm = Math.hypot(...v) || 1;
    return v.map((x) => x / norm);
  };
  return {
    id: `hashing:${dimensions}`,
    dimensions,
    recommendedThresholds: { minSimilarity: 0.18, confidentSimilarity: 0.32 },
    embedDocuments: async (texts) => texts.map(embedOne),
    embedQuery: async (text) => embedOne(text),
  };
}

function checkDims(vectors: number[][], dimensions: number, id: string) {
  for (const v of vectors) {
    if (v.length !== dimensions) {
      throw new ProviderError({
        provider: id.split(":")[0],
        model: id,
        code: "dimension_mismatch",
        message: `${id} returned ${v.length}-dimension vectors; ${dimensions} expected.`,
      });
    }
  }
  return vectors;
}
