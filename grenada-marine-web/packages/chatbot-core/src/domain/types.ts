import type {
  AnswerMode,
  Confidence,
  DocumentStatus,
  IndexStatus,
  KnowledgeKind,
  KnowledgeSource,
  KnowledgeStatus,
  Plan,
  TenantConfig,
  UnansweredStatus,
} from "@abrevon/chatbot-contracts";

export type {
  AnswerMode,
  Confidence,
  DocumentStatus,
  IndexStatus,
  KnowledgeKind,
  KnowledgeSource,
  KnowledgeStatus,
  Plan,
  TenantConfig,
  UnansweredStatus,
};

export type Tenant = {
  id: string;
  slug: string;
  name: string;
  plan: Plan;
  status: "active" | "suspended";
  config: TenantConfig;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Proof that the caller was authenticated for a tenant. Every tenant-scoped
 * use case takes one; it can only be produced by TenantService after a key or
 * session check, never from a client-supplied identifier.
 */
export type TenantContext = {
  readonly tenant: Tenant;
  readonly actor: "visitor" | "admin" | "system";
};

export type KnowledgeEntry = {
  id: string;
  tenantId: string;
  kind: KnowledgeKind;
  title: string;
  content: string;
  category: string | null;
  source: KnowledgeSource;
  url: string | null;
  status: KnowledgeStatus;
  documentId: string | null;
  metadata: Record<string, unknown>;
  indexStatus: IndexStatus;
  indexError: string | null;
  indexedAt: Date | null;
  chunkCount: number;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
};

export type DocumentRecord = {
  id: string;
  tenantId: string;
  filename: string;
  mimeType: string;
  byteSize: number;
  storageKey: string;
  checksum: string;
  status: DocumentStatus;
  error: string | null;
  pageCount: number | null;
  entryId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** A chunk of published knowledge that matched a query. */
export type RetrievedPassage = {
  chunkId: string;
  entryId: string;
  title: string;
  kind: KnowledgeKind;
  category: string | null;
  url: string | null;
  heading: string | null;
  content: string;
  /** Cosine similarity between query and chunk embeddings, 0..1. */
  similarity: number;
  /** Normalised full-text rank, 0..1. */
  keywordScore: number;
  /** Ranking score combining both. */
  score: number;
  /** 1-based rank in the vector / full-text candidate lists, when present in them. */
  /** Alternative wordings of a Q&A's question (entry metadata). */
  aliases?: string[];
  vecRank?: number | null;
  kwRank?: number | null;
  /** The full-text match covers most of the question's key terms. */
  textMatch?: boolean;
};

export type ConversationTurn = { role: "user" | "assistant"; content: string; /** What the turn actually searched, when known. */ searchQuery?: string };

export type SourceRef = {
  entryId: string;
  title: string;
  url: string | null;
  category: string | null;
  excerpt: string;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  mode: AnswerMode | null;
  answered: boolean | null;
  confidence: Confidence | null;
  sources: SourceRef[];
  createdAt: Date;
};

export type Conversation = {
  id: string;
  tenantId: string;
  channel: "widget" | "playground" | "api";
  createdAt: Date;
  lastMessageAt: Date;
};

export type UnansweredReason = "no_match" | "low_confidence" | "llm_declined";

export type UnansweredQuestion = {
  id: string;
  question: string;
  reason: UnansweredReason;
  status: UnansweredStatus;
  occurrences: number;
  firstAskedAt: Date;
  lastAskedAt: Date;
  resolvedEntryId: string | null;
};

export type TokenUsage = {
  provider: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
};
