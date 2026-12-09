import type { TenantConfig } from "@abrevon/chatbot-contracts";
import type { EmbeddingProvider } from "../domain/ports";
import type { RetrievedPassage } from "../domain/types";
import type { Database } from "../infrastructure/database/database";
import { searchChunks } from "../infrastructure/database/knowledge-repository";
import { contentTokens } from "../infrastructure/embeddings/providers";
import type { ConversationTurn } from "../domain/types";
import { searchQueryCandidates } from "./follow-up";
import { generalizeUnknownNames, vocabularyCandidates } from "./generalize";
import { keyTerms } from "./text";

export type Thresholds = { minSimilarity: number; confidentSimilarity: number };

export type RetrievalResult = {
  /** The text actually searched (may include the previous question for follow-ups). */
  query: string;
  queryEmbedding: number[];
  /**
   * The visitor's question as asked, joined with the previous one for follow-ups but
   * never generalised. Answer strategies match Q&A and excerpts against this.
   */
  topicQuery: string;
  /** Embedding of the visitor's own words, for the scope guard and unanswered-question merging. */
  questionEmbedding: number[];
  /** Best similarity among everything considered, even below the floor. */
  topSimilarity: number;
  /** Relevant passages, best first, above the minimum threshold. */
  passages: RetrievedPassage[];
  /** Every candidate considered, for the playground's debug view. */
  candidates: RetrievedPassage[];
  confidence: "high" | "medium" | "none";
  thresholds: Thresholds;
};

const MAX_CHUNKS_PER_ENTRY = 2;
const RRF_K = 60;
/** Share of the query's key terms a passage must contain to count as a lexical match. */
const MIN_TERM_COVERAGE = 0.6;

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
 * question → candidate queries (follow-ups, unfamiliar boat names generalised)
 * → embeddings → tenant-restricted hybrid search → reciprocal-rank fusion →
 * floor and confidence thresholds → passages with source metadata.
 */
export class RetrievalService {
  constructor(
    private readonly db: Database,
    private readonly embeddings: EmbeddingProvider,
  ) {}

  get embeddingProvider() {
    return this.embeddings;
  }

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
    input: {
      question: string;
      previousQuestions?: string[];
      history?: ConversationTurn[];
      config: TenantConfig;
      signal?: AbortSignal;
    },
  ): Promise<RetrievalResult> {
    const thresholds = this.thresholds(input.config);
    const topK = input.config.retrieval.topK;
    const question = input.question.trim();
    const history: ConversationTurn[] =
      input.history ?? (input.previousQuestions ?? []).map((content) => ({ role: "user" as const, content }));

    const queries = searchQueryCandidates(question, history);
    // Also try the question with unfamiliar boat makes/models replaced by "boat".
    const generic = generalizeUnknownNames(question, await this.knownWords(tenantId, question));
    if (generic) queries.push(...searchQueryCandidates(generic, history));

    const texts = [...new Set([question, ...queries])];
    const vectors = await Promise.all(texts.map((t) => this.embeddings.embedQuery(t, input.signal)));
    const embeddingOf = (text: string) => vectors[texts.indexOf(text)];

    let best: SearchOutcome | undefined;
    for (const query of new Set(queries)) {
      const outcome = await this.search(tenantId, query, embeddingOf(query), thresholds, topK);
      if (!best || strength(outcome) > strength(best)) best = outcome;
    }
    const chosen = best!;
    return { ...chosen, topicQuery: queries[0], questionEmbedding: embeddingOf(question), thresholds };
  }

  /** Which of the question's words appear anywhere in the tenant's published knowledge. */
  private async knownWords(tenantId: string, question: string): Promise<Set<string>> {
    const candidates = vocabularyCandidates(question);
    if (candidates.length === 0) return new Set();
    const rows = await this.db.withTenant(tenantId, (sql) =>
      sql.query<{ word: string }>(
        `select w as word
           from jsonb_array_elements_text($1::jsonb) as w
          where plainto_tsquery('english', w)::text <> ''
            and exists (select 1 from chatbot.knowledge_chunks c where c.search_vector @@ plainto_tsquery('english', w))`,
        [JSON.stringify(candidates)],
      ),
    );
    return new Set(rows.map((r) => r.word));
  }

  private async search(
    tenantId: string,
    query: string,
    queryEmbedding: number[],
    thresholds: Thresholds,
    topK: number,
  ): Promise<SearchOutcome> {
    const raw = await this.db.withTenant(tenantId, (sql) =>
      searchChunks(sql, tenantId, {
        embedding: queryEmbedding,
        text: query,
        model: this.embeddings.id,
        candidates: Math.max(20, topK * 4),
      }),
    );

    const queryTerms = new Set(keyTerms(query));
    const candidates = raw
      .map((p): RetrievedPassage => ({
        ...p,
        textMatch: p.kwRank != null && coverage(queryTerms, `${p.heading ?? ""} ${p.content}`) >= MIN_TERM_COVERAGE,
        score: rrf(p.vecRank) + rrf(p.kwRank),
      }))
      .sort((a, b) => b.score - a.score || b.similarity - a.similarity);

    const perEntry = new Map<string, number>();
    const passages: RetrievedPassage[] = [];
    for (const p of candidates) {
      if (p.similarity < thresholds.minSimilarity) continue;
      const n = perEntry.get(p.entryId) ?? 0;
      if (n >= MAX_CHUNKS_PER_ENTRY) continue;
      perEntry.set(p.entryId, n + 1);
      passages.push(p);
      if (passages.length >= topK) break;
    }

    // Confident when the meaning clearly matches, or when the passage contains
    // most of the question's own terms and clears the floor.
    const confident = passages.some(
      (p) => p.similarity >= thresholds.confidentSimilarity || (p.textMatch && p.similarity >= thresholds.minSimilarity),
    );
    const confidence = passages.length === 0 ? "none" : confident ? "high" : "medium";
    const topSimilarity = Math.max(0, ...raw.map((p) => p.similarity));
    return { query, queryEmbedding, passages, candidates: candidates.slice(0, 15), confidence, topSimilarity };
  }
}

type SearchOutcome = Omit<RetrievalResult, "topicQuery" | "questionEmbedding" | "thresholds">;

function coverage(queryTerms: Set<string>, text: string): number {
  if (queryTerms.size === 0) return 0;
  const present = new Set(keyTerms(text));
  let hits = 0;
  for (const term of queryTerms) if (present.has(term)) hits++;
  return hits / queryTerms.size;
}

const rrf = (rank: number | null | undefined) => (rank == null ? 0 : 1 / (RRF_K + rank));

function strength(r: Pick<SearchOutcome, "confidence" | "passages">): number {
  const top = Math.max(0, ...r.passages.map((p) => p.similarity));
  return (r.confidence === "high" ? 1 : 0) + top;
}
