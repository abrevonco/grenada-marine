import type {
  AnswerMode,
  Citation,
  KeyScope,
  KnowledgeKind,
  TenantConfig,
} from "@abrevon/chatbot-contracts";

/** Who is calling, resolved server-side from an API key. Never from the request body. */
export type AuthContext = { tenantId: string; scope: KeyScope };

export type ConversationTurn = {
  role: "user" | "assistant";
  content: string;
  /** For assistant turns: what retrieval searched to produce this reply. */
  searchQuery?: string | null;
};

// ---------------------------------------------------------------------------
// Ports
// ---------------------------------------------------------------------------

export type EmbedPurpose = "document" | "query";

export interface Embedder {
  /** Identifies the model; stored per chunk so a model change can trigger reindexing. */
  readonly model: string;
  readonly dimensions: number;
  embed(texts: string[], purpose: EmbedPurpose): Promise<number[][]>;
}

export type RetrievedPassage = {
  chunkId: string;
  entryId: string;
  kind: KnowledgeKind;
  title: string;
  heading: string;
  text: string;
  url: string | null;
  category: string | null;
  /** Stored answer of a Q&A entry, returned verbatim when it is the top hit. */
  qaAnswer: string | null;
  qaQuestion: string | null;
  /** Cosine similarity to the query, 0–1. */
  similarity: number;
  /** Full-text search matched and the chunk contains most of the query's key terms. */
  textMatch: boolean;
  /** Reciprocal-rank-fusion score used for ordering. */
  score: number;
};

export type RetrievalResult = {
  searchQuery: string;
  /**
   * The visitor's wording, with the previous question for a follow-up, but
   * without the "boat" generalisation used only to search. Answers are
   * matched and excerpted against this.
   */
  topicQuery: string;
  /** Embedding of `searchQuery`. */
  queryEmbedding: number[];
  /** Embedding of the visitor's question as asked (scope checks, unanswered grouping). */
  questionEmbedding: number[];
  passages: RetrievedPassage[];
  /** Highest similarity of any candidate chunk, before relevance filtering. */
  topSimilarity: number;
  confident: boolean;
};

export type TokenUsage = { inputTokens: number; outputTokens: number };

export type AnswerInput = {
  /** The visitor's message as typed. */
  question: string;
  /** What retrieval searched for: the question, or a follow-up combined with the previous one. */
  searchQuery: string;
  passages: RetrievedPassage[];
  confident: boolean;
  history: ConversationTurn[];
  config: TenantConfig;
};

export type AnswerResult = {
  text: string;
  citations: Citation[];
  related: Citation[];
  confident: boolean;
  suggestions: string[];
  usage?: TokenUsage;
};

/** Free and Paid differ only in which implementation of this runs. */
export interface AnswerStrategy {
  readonly mode: AnswerMode;
  answer(input: AnswerInput): Promise<AnswerResult>;
}
