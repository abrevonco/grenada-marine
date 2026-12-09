import type { TenantConfig } from "@abrevon/chatbot-contracts";
import type { EmbeddingProvider } from "../domain/ports";
import type { RetrievedPassage } from "../domain/types";
import type { Database } from "../infrastructure/database/database";
import { searchChunks } from "../infrastructure/database/knowledge-repository";
import { contentTokens } from "../infrastructure/embeddings/providers";

export type Thresholds = { minSimilarity: number; confidentSimilarity: number };

export type RetrievalResult = {
  /** The text actually searched (may include the previous question for follow-ups). */
  query: string;
  queryEmbedding: number[];
  /** Relevant passages, best first, above the minimum threshold. */
  passages: RetrievedPassage[];
  /** Every candidate considered, for the playground's debug view. */
  candidates: RetrievedPassage[];
  confidence: "high" | "medium" | "none";
  thresholds: Thresholds;
};

/** How much an exact full-text match lifts a passage's semantic score. */
const KEYWORD_WEIGHT = 0.12;
const MAX_CHUNKS_PER_ENTRY = 2;

const FOLLOW_UP_START = /^(and|also|what about|how about|what if|same for|then)\b/i;
const PRONOUN = /\b(it|its|that|this|they|them|those|these|there|he|she|one)\b/i;

/**
 * Heuristic for questions that only make sense with the previous one
 * ("how much is it?", "and for catamarans?"). Used by both tiers so that even
 * the free assistant handles basic conversational context.
 */
export function isFollowUp(question: string): boolean {
  const tokens = contentTokens(question);
  if (tokens.length <= 1) return true;
  if (tokens.length <= 4 && (PRONOUN.test(question) || FOLLOW_UP_START.test(question.trim()))) return true;
  return false;
}

/**
 * The retrieval pipeline shared by every answer strategy:
 * question → embedding → tenant-restricted hybrid search → ranking →
 * thresholds → passages with source metadata.
 */
export class RetrievalService {
  constructor(
    private readonly db: Database,
    private readonly embeddings: EmbeddingProvider,
  ) {}

  get embeddingModel() {
    return this.embeddings.id;
  }

  thresholds(config: TenantConfig): Thresholds {
    const rec = this.embeddings.recommendedThresholds;
    const minSimilarity = config.retrieval.minSimilarity ?? rec.minSimilarity;
    return {
      minSimilarity,
      confidentSimilarity: Math.max(minSimilarity, config.retrieval.confidentSimilarity ?? rec.confidentSimilarity),
    };
  }

  async retrieve(
    tenantId: string,
    input: { question: string; previousQuestions?: string[]; config: TenantConfig; signal?: AbortSignal },
  ): Promise<RetrievalResult> {
    const thresholds = this.thresholds(input.config);
    const topK = input.config.retrieval.topK;
    const previous = input.previousQuestions?.at(-1);
    const query = previous && isFollowUp(input.question) ? `${previous} ${input.question}` : input.question;

    const queryEmbedding = await this.embeddings.embedQuery(query, input.signal);
    const raw = await this.db.withTenant(tenantId, (sql) =>
      searchChunks(sql, tenantId, {
        embedding: queryEmbedding,
        text: query,
        model: this.embeddings.id,
        candidates: Math.max(20, topK * 4),
      }),
    );

    const candidates = raw
      .map((p) => ({ ...p, score: round(p.similarity + KEYWORD_WEIGHT * p.keywordScore) }))
      .sort((a, b) => b.score - a.score);

    const perEntry = new Map<string, number>();
    const passages: RetrievedPassage[] = [];
    for (const p of candidates) {
      if (p.score < thresholds.minSimilarity) break;
      const n = perEntry.get(p.entryId) ?? 0;
      if (n >= MAX_CHUNKS_PER_ENTRY) continue;
      perEntry.set(p.entryId, n + 1);
      passages.push(p);
      if (passages.length >= topK) break;
    }

    // Confidence is semantic only: a keyword boost can rank a passage first but
    // never makes the assistant state it as a sure answer.
    const best = passages[0]?.similarity ?? 0;
    const confidence = passages.length === 0 ? "none" : best >= thresholds.confidentSimilarity ? "high" : "medium";
    return { query, queryEmbedding, passages, candidates: candidates.slice(0, 15), confidence, thresholds };
  }
}

const round = (n: number) => Math.round(n * 10_000) / 10_000;
