import { ChatbotError } from "../../domain/errors";
import type { EmbedPurpose, Embedder } from "../../domain/types";

export type OllamaEmbedderOptions = {
  baseUrl?: string;
  model?: string;
  dimensions?: number;
  timeoutMs?: number;
  /** Some models (nomic-embed-text) expect task prefixes on their inputs. */
  prefixes?: Record<EmbedPurpose, string>;
};

const NOMIC_PREFIXES: Record<EmbedPurpose, string> = {
  document: "search_document: ",
  query: "search_query: ",
};

/** Local embeddings through Ollama's `/api/embed`. No credentials, runs on CPU. */
export class OllamaEmbedder implements Embedder {
  readonly model: string;
  readonly dimensions: number;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly prefixes: Record<EmbedPurpose, string>;

  constructor(options: OllamaEmbedderOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "http://localhost:11434").replace(/\/$/, "");
    this.model = options.model ?? "nomic-embed-text";
    this.dimensions = options.dimensions ?? 768;
    // Generous: the first request after Ollama starts includes loading the model.
    this.timeoutMs = options.timeoutMs ?? 120_000;
    this.prefixes =
      options.prefixes ?? (this.model.startsWith("nomic-embed") ? NOMIC_PREFIXES : { document: "", query: "" });
  }

  async embed(texts: string[], purpose: EmbedPurpose): Promise<number[][]> {
    if (texts.length === 0) return [];
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/api/embed`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: this.model, input: texts.map((t) => this.prefixes[purpose] + t) }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new ChatbotError("embedding_unavailable", "The embedding service is not reachable", error);
    }
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new ChatbotError("embedding_unavailable", `Embedding request failed (${response.status})`, detail);
    }
    const body = (await response.json()) as { embeddings?: number[][] };
    const embeddings = body.embeddings ?? [];
    if (embeddings.length !== texts.length || embeddings.some((e) => e.length !== this.dimensions)) {
      throw new ChatbotError(
        "embedding_unavailable",
        `Model ${this.model} did not return ${texts.length} vectors of ${this.dimensions} dimensions`,
      );
    }
    return embeddings;
  }
}
