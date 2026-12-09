import { sql } from "drizzle-orm";
import type { TenantConfig } from "@abrevon/chatbot-contracts";
import type { Database } from "../database/client";
import type {
  ConversationTurn,
  Embedder,
  RetrievalResult,
  RetrievedPassage,
} from "../../domain/types";
import { searchQueryCandidates } from "../../application/follow-up";
import { generalizeUnknownNames, vocabularyCandidates } from "../../application/generalize";
import { keyTerms, words } from "../../application/text";

const CANDIDATES_PER_SEARCH = 20;
const RRF_K = 60;
const MAX_CHUNKS_PER_ENTRY = 2;
/** Share of the query's key terms a passage must contain to count as a lexical match. */
const MIN_TERM_COVERAGE = 0.6;

type Row = {
  id: string;
  entry_id: string;
  heading: string;
  text: string;
  kind: RetrievedPassage["kind"];
  title: string;
  url: string | null;
  category: string | null;
  question: string | null;
  qa_answer: string | null;
  similarity: number;
  vec_rank: number | null;
  fts_rank: number | null;
};

export type RetrieveInput = {
  tenantId: string;
  question: string;
  history: ConversationTurn[];
  config: Pick<TenantConfig, "minScore" | "floorScore" | "topK">;
};

/**
 * Shared retrieval pipeline for every answer strategy: embed the question,
 * run vector and full-text search over the tenant's published chunks, fuse
 * the rankings (RRF), drop passages below the relevance floor and decide
 * whether the evidence is strong enough to answer.
 */
export class HybridRetriever {
  constructor(
    private readonly database: Database,
    private readonly embedder: Embedder,
  ) {}

  async retrieve(input: RetrieveInput): Promise<RetrievalResult> {
    const queries = searchQueryCandidates(input.question, input.history);
    // Also try the question with unfamiliar boat makes/models replaced by "boat".
    const generic = generalizeUnknownNames(input.question, await this.knownWords(input));
    if (generic) queries.push(...searchQueryCandidates(generic, input.history));

    const texts = [...new Set([input.question.trim(), ...queries])];
    const embeddings = await this.embedder.embed(texts, "query");
    const embeddingOf = (text: string) => embeddings[texts.indexOf(text)];

    let best: Omit<RetrievalResult, "questionEmbedding" | "topicQuery"> | undefined;
    for (const searchQuery of new Set(queries)) {
      const result = await this.search(input, searchQuery, embeddingOf(searchQuery));
      if (!best || strength(result) > strength(best)) best = result;
    }
    return { ...best!, topicQuery: queries[0], questionEmbedding: embeddingOf(input.question.trim()) };
  }

  /** Which of the question's words appear anywhere in the tenant's published knowledge. */
  private async knownWords(input: RetrieveInput): Promise<Set<string>> {
    const candidates = vocabularyCandidates(input.question);
    if (candidates.length === 0) return new Set();
    const rows = await this.database.withTenant(input.tenantId, async (tx) => [
      ...(await tx.execute<{ word: string }>(sql`
        SELECT w AS word
          FROM jsonb_array_elements_text(${JSON.stringify(candidates)}::jsonb) AS w
         WHERE plainto_tsquery('english', w)::text <> ''
           AND EXISTS (SELECT 1 FROM chatbot.knowledge_chunks c WHERE c.tsv @@ plainto_tsquery('english', w))
      `)),
    ]);
    return new Set(rows.map((r) => r.word));
  }

  private async search(
    input: RetrieveInput,
    searchQuery: string,
    embedding: number[],
  ): Promise<Omit<RetrievalResult, "questionEmbedding" | "topicQuery">> {
    const vector = JSON.stringify(embedding);
    const terms = [...new Set(words(searchQuery).map((w) => w.replace(/'/g, "")).filter((w) => w.length > 1))];
    const tsQuery = terms.join(" | ");

    const rows = await this.database.withTenant(input.tenantId, async (tx) => {
      const result = await tx.execute<Row>(sql`
        WITH vec AS (
          SELECT c.id, row_number() OVER (ORDER BY c.embedding <=> ${vector}::vector) AS rank
            FROM chatbot.knowledge_chunks c
           ORDER BY c.embedding <=> ${vector}::vector
           LIMIT ${CANDIDATES_PER_SEARCH}
        ),
        fts AS (
          SELECT c.id, row_number() OVER (ORDER BY ts_rank_cd(c.tsv, q) DESC) AS rank
            FROM chatbot.knowledge_chunks c, to_tsquery('english', ${tsQuery}) q
           WHERE ${tsQuery} <> '' AND c.tsv @@ q
           ORDER BY ts_rank_cd(c.tsv, q) DESC
           LIMIT ${CANDIDATES_PER_SEARCH}
        ),
        candidates AS (SELECT id FROM vec UNION SELECT id FROM fts)
        SELECT c.id, c.entry_id, c.heading, c.text,
               e.kind, e.title, e.url, e.category, e.question,
               CASE WHEN e.kind = 'qa' THEN e.content END AS qa_answer,
               (1 - (c.embedding <=> ${vector}::vector))::float8 AS similarity,
               vec.rank::int AS vec_rank, fts.rank::int AS fts_rank
          FROM candidates
          JOIN chatbot.knowledge_chunks c ON c.id = candidates.id
          JOIN chatbot.knowledge_entries e ON e.tenant_id = c.tenant_id AND e.id = c.entry_id
          LEFT JOIN vec ON vec.id = c.id
          LEFT JOIN fts ON fts.id = c.id
         WHERE e.status = 'published'
      `);
      return [...result] as Row[];
    });

    const { minScore, floorScore, topK } = input.config;
    const queryTerms = new Set(keyTerms(searchQuery));
    const ranked = rows
      .map((row): RetrievedPassage => ({
        chunkId: row.id,
        entryId: row.entry_id,
        kind: row.kind,
        title: row.title,
        heading: row.heading,
        text: row.text,
        url: row.url,
        category: row.category,
        qaAnswer: row.qa_answer,
        qaQuestion: row.question,
        similarity: Number(row.similarity),
        textMatch: row.fts_rank != null && coverage(queryTerms, `${row.heading} ${row.text}`) >= MIN_TERM_COVERAGE,
        score: rrf(row.vec_rank) + rrf(row.fts_rank),
      }))
      .filter((p) => p.similarity >= floorScore)
      .sort((a, b) => b.score - a.score || b.similarity - a.similarity);

    const perEntry = new Map<string, number>();
    const passages: RetrievedPassage[] = [];
    for (const passage of ranked) {
      const count = perEntry.get(passage.entryId) ?? 0;
      if (count >= MAX_CHUNKS_PER_ENTRY) continue;
      perEntry.set(passage.entryId, count + 1);
      passages.push(passage);
      if (passages.length >= topK) break;
    }

    const confident = passages.some((p) => p.similarity >= minScore || (p.textMatch && p.similarity >= floorScore));
    const topSimilarity = Math.max(0, ...rows.map((r) => Number(r.similarity)));
    return { searchQuery, queryEmbedding: embedding, passages, topSimilarity, confident };
  }
}

function coverage(queryTerms: Set<string>, text: string): number {
  if (queryTerms.size === 0) return 0;
  const present = new Set(keyTerms(text));
  let hits = 0;
  for (const term of queryTerms) if (present.has(term)) hits++;
  return hits / queryTerms.size;
}

const rrf = (rank: number | null) => (rank == null ? 0 : 1 / (RRF_K + rank));

function strength(result: Pick<RetrievalResult, "confident" | "passages">): number {
  const top = Math.max(0, ...result.passages.map((p) => p.similarity));
  return (result.confident ? 1 : 0) + top;
}
