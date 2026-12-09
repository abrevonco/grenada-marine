import type { EmbeddingProvider } from "../domain/ports";
import type { RetrievalResult } from "./retrieval-service";

/** An off-topic example must be at least this similar to the question to count. */
const MIN_OFF_TOPIC_SIMILARITY = 0.7;
const MAX_CACHED_EMBEDDINGS = 2000;

/**
 * Tells questions unrelated to the business ("weather tomorrow?") apart from
 * business questions the knowledge base can't answer yet ("phone number?").
 *
 * Runs after retrieval, for every answer strategy. A question is out of
 * scope only when retrieval was not confident and the question is closer to
 * one of the tenant's off-topic examples than to any of its knowledge — so
 * a confident business answer always wins.
 */
export class ScopeGuard {
  private readonly cache = new Map<string, number[]>();

  constructor(private readonly embeddings: EmbeddingProvider) {}

  async isOutOfScope(retrieval: RetrievalResult, offTopicExamples: string[]): Promise<boolean> {
    // A confident business match always wins. (Checking confident matches too
    // was tried: it sent "Is there transport to town?" out of scope.)
    if (retrieval.confidence === "high" || offTopicExamples.length === 0) return false;
    const examples = await this.embedExamples(offTopicExamples);
    const offTopic = Math.max(...examples.map((e) => cosine(retrieval.questionEmbedding, e)));
    return offTopic >= MIN_OFF_TOPIC_SIMILARITY && offTopic > retrieval.topSimilarity;
  }

  /** Example embeddings are cached per model and text: they rarely change. */
  private async embedExamples(examples: string[]): Promise<number[][]> {
    const key = (text: string) => `${this.embeddings.id}\u0000${text}`;
    const missing = [...new Set(examples.filter((e) => !this.cache.has(key(e))))];
    if (missing.length > 0) {
      const vectors = await Promise.all(missing.map((t) => this.embeddings.embedQuery(t)));
      if (this.cache.size + missing.length > MAX_CACHED_EMBEDDINGS) this.cache.clear();
      missing.forEach((text, i) => this.cache.set(key(text), vectors[i]));
    }
    return examples.map((e) => this.cache.get(key(e))!);
  }
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
