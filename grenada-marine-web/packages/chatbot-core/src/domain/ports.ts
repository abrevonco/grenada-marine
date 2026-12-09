/**
 * Boundaries to swappable infrastructure. Application code depends on these,
 * never on a concrete provider, so local (Ollama) and hosted providers can be
 * exchanged through configuration alone.
 */

export interface EmbeddingProvider {
  /** Stable identifier stored with every vector, e.g. "ollama:nomic-embed-text". */
  readonly id: string;
  readonly dimensions: number;
  /**
   * Cosine-similarity thresholds that suit this model. Similarity scales differ
   * a lot between models; tenants may override them in configuration.
   */
  readonly recommendedThresholds: { minSimilarity: number; confidentSimilarity: number };
  embedDocuments(texts: string[], signal?: AbortSignal): Promise<number[][]>;
  embedQuery(text: string, signal?: AbortSignal): Promise<number[]>;
}

export type LLMMessage = { role: "system" | "user" | "assistant"; content: string };

export type LLMRequest = {
  model: string;
  system: string;
  messages: LLMMessage[];
  maxOutputTokens: number;
  temperature: number;
  signal?: AbortSignal;
};

export type LLMResponse = {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  finishReason: "stop" | "length" | "other";
};

export interface LLMProvider {
  readonly id: string;
  readonly label: string;
  readonly defaultModel: string;
  /** True when inference runs on infrastructure we control (no per-token bill). */
  readonly local: boolean;
  generate(request: LLMRequest): Promise<LLMResponse>;
}

export interface FileStorage {
  put(tenantId: string, key: string, bytes: Uint8Array): Promise<void>;
  get(tenantId: string, key: string): Promise<Uint8Array>;
  delete(tenantId: string, key: string): Promise<void>;
}

/** Fetches public web pages for website ingestion (SSRF-guarded in production). */
export interface PageFetcher {
  fetch(url: string, signal?: AbortSignal): Promise<{ url: string; status: number; contentType: string; body: string }>;
}
