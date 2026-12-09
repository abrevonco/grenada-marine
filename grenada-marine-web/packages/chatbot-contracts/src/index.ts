/**
 * Public, versioned HTTP contract for the Abrevon knowledge assistant.
 *
 * Everything a client (website widget, admin UI, future SDKs) needs to talk to
 * the API lives here: request/response schemas and their inferred types. The
 * engine (@abrevon/chatbot-core) also validates its inputs with these schemas,
 * so the contract and the behaviour cannot drift apart.
 *
 * Breaking changes require a new version namespace (v2); additive changes are
 * allowed within v1.
 */
import { z } from "zod";

export const API_VERSION = "v1" as const;

/* ------------------------------------------------------------------ */
/* Shared                                                              */
/* ------------------------------------------------------------------ */

export const AnswerMode = z.enum(["extractive", "llm"]);
export type AnswerMode = z.infer<typeof AnswerMode>;

export const Plan = z.enum(["free", "paid"]);
export type Plan = z.infer<typeof Plan>;

export const Confidence = z.enum(["high", "medium", "none"]);
export type Confidence = z.infer<typeof Confidence>;

export const ErrorCode = z.enum([
  "bad_request",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "payload_too_large",
  "unsupported_media_type",
  "rate_limited",
  "quota_exceeded",
  "unavailable",
  "internal",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ErrorResponse = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ErrorResponse = z.infer<typeof ErrorResponse>;

/** A knowledge source cited by an answer. */
export const SourceReference = z.object({
  entryId: z.string(),
  title: z.string(),
  url: z.string().nullable(),
  category: z.string().nullable(),
  /** Short excerpt of the passage that supports the answer. */
  excerpt: z.string(),
});
export type SourceReference = z.infer<typeof SourceReference>;

/* ------------------------------------------------------------------ */
/* Chat (public, publishable key)                                      */
/* ------------------------------------------------------------------ */

export const MAX_QUESTION_LENGTH = 1000;

export const SendMessageRequest = z.object({
  message: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  /** Omit to start a new conversation. */
  conversationId: z.uuid().optional(),
});
export type SendMessageRequest = z.infer<typeof SendMessageRequest>;

export const ChatMessage = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  /** Assistant only: whether the knowledge base supported an answer. */
  answered: z.boolean().nullable(),
  confidence: Confidence.nullable(),
  mode: AnswerMode.nullable(),
  sources: z.array(SourceReference),
  createdAt: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessage>;

export const SendMessageResponse = z.object({
  conversation: z.object({
    id: z.string(),
    /**
     * Returned once, when the conversation is created. Send it back as the
     * `X-Conversation-Token` header to continue the conversation or read its
     * history.
     */
    token: z.string().optional(),
  }),
  message: ChatMessage,
  suggestions: z.array(z.string()),
});
export type SendMessageResponse = z.infer<typeof SendMessageResponse>;

export const ConversationHistoryResponse = z.object({
  conversationId: z.string(),
  messages: z.array(ChatMessage),
});
export type ConversationHistoryResponse = z.infer<typeof ConversationHistoryResponse>;

export const WidgetConfigResponse = z.object({
  assistantName: z.string(),
  greeting: z.string(),
  suggestedQuestions: z.array(z.string()),
  inputPlaceholder: z.string(),
  disclaimer: z.string(),
});
export type WidgetConfigResponse = z.infer<typeof WidgetConfigResponse>;

/* ------------------------------------------------------------------ */
/* Knowledge (admin)                                                   */
/* ------------------------------------------------------------------ */

export const KnowledgeKind = z.enum(["article", "faq", "policy", "document", "webpage"]);
export type KnowledgeKind = z.infer<typeof KnowledgeKind>;

export const KnowledgeSource = z.enum(["manual", "document", "website", "import"]);
export type KnowledgeSource = z.infer<typeof KnowledgeSource>;

export const KnowledgeStatus = z.enum(["draft", "published", "archived"]);
export type KnowledgeStatus = z.infer<typeof KnowledgeStatus>;

export const IndexStatus = z.enum(["pending", "indexed", "failed"]);
export type IndexStatus = z.infer<typeof IndexStatus>;

const optionalUrl = z
  .union([z.url({ protocol: /^https?$/ }), z.string().regex(/^\/[^\s]*$/, "Use an absolute URL or a site path starting with /")])
  .nullable()
  .optional();

export const KnowledgeEntry = z.object({
  id: z.string(),
  kind: KnowledgeKind,
  /** For `faq` entries the title is the question and the content the answer. */
  title: z.string(),
  content: z.string(),
  category: z.string().nullable(),
  source: KnowledgeSource,
  url: z.string().nullable(),
  status: KnowledgeStatus,
  documentId: z.string().nullable(),
  metadata: z.record(z.string(), z.unknown()),
  index: z.object({
    status: IndexStatus,
    error: z.string().nullable(),
    chunks: z.number().int(),
    indexedAt: z.string().nullable(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  publishedAt: z.string().nullable(),
});
export type KnowledgeEntry = z.infer<typeof KnowledgeEntry>;

export const MAX_ENTRY_CONTENT_LENGTH = 200_000;

export const CreateKnowledgeEntryRequest = z.object({
  kind: KnowledgeKind.exclude(["document", "webpage"]).default("article"),
  title: z.string().trim().min(1).max(300),
  content: z.string().trim().min(1).max(MAX_ENTRY_CONTENT_LENGTH),
  category: z.string().trim().max(80).nullable().optional(),
  url: optionalUrl,
  status: KnowledgeStatus.default("draft"),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type CreateKnowledgeEntryRequest = z.input<typeof CreateKnowledgeEntryRequest>;

export const UpdateKnowledgeEntryRequest = z
  .object({
    title: z.string().trim().min(1).max(300),
    content: z.string().trim().min(1).max(MAX_ENTRY_CONTENT_LENGTH),
    category: z.string().trim().max(80).nullable(),
    url: optionalUrl,
    status: KnowledgeStatus,
    metadata: z.record(z.string(), z.unknown()),
  })
  .partial();
export type UpdateKnowledgeEntryRequest = z.input<typeof UpdateKnowledgeEntryRequest>;

export const ListKnowledgeQuery = z.object({
  status: KnowledgeStatus.optional(),
  kind: KnowledgeKind.optional(),
  category: z.string().optional(),
  q: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
export type ListKnowledgeQuery = z.input<typeof ListKnowledgeQuery>;

export const ListKnowledgeResponse = z.object({
  items: z.array(KnowledgeEntry),
  total: z.number().int(),
  categories: z.array(z.string()),
});
export type ListKnowledgeResponse = z.infer<typeof ListKnowledgeResponse>;

/* ------------------------------------------------------------------ */
/* Documents and website ingestion (admin)                             */
/* ------------------------------------------------------------------ */

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export const SUPPORTED_DOCUMENT_TYPES = {
  "application/pdf": ".pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "text/plain": ".txt",
  "text/markdown": ".md",
  "text/html": ".html",
  "text/csv": ".csv",
} as const;

export const DocumentStatus = z.enum(["processing", "ready", "failed"]);
export type DocumentStatus = z.infer<typeof DocumentStatus>;

export const DocumentRecord = z.object({
  id: z.string(),
  filename: z.string(),
  mimeType: z.string(),
  byteSize: z.number().int(),
  status: DocumentStatus,
  error: z.string().nullable(),
  pageCount: z.number().int().nullable(),
  entryId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DocumentRecord = z.infer<typeof DocumentRecord>;

/** Multipart form fields sent alongside the `file` part. */
export const UploadDocumentFields = z.object({
  title: z.string().trim().max(300).optional(),
  category: z.string().trim().max(80).optional(),
  publish: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});
export type UploadDocumentFields = z.input<typeof UploadDocumentFields>;

export const UploadDocumentResponse = z.object({
  document: DocumentRecord,
  entry: KnowledgeEntry.nullable(),
});
export type UploadDocumentResponse = z.infer<typeof UploadDocumentResponse>;

export const IngestWebsiteRequest = z.object({
  url: z.url({ protocol: /^https?$/ }),
  /** Follow same-origin links up to this many pages (1 = only the given URL). */
  maxPages: z.number().int().min(1).max(100).default(10),
  category: z.string().trim().max(80).optional(),
  publish: z.boolean().default(false),
});
export type IngestWebsiteRequest = z.input<typeof IngestWebsiteRequest>;

export const IngestWebsiteResponse = z.object({
  pages: z.array(
    z.object({
      url: z.string(),
      outcome: z.enum(["created", "updated", "unchanged", "skipped", "failed"]),
      entryId: z.string().nullable(),
      detail: z.string().nullable(),
    }),
  ),
});
export type IngestWebsiteResponse = z.infer<typeof IngestWebsiteResponse>;

/* ------------------------------------------------------------------ */
/* Unanswered questions (admin)                                        */
/* ------------------------------------------------------------------ */

export const UnansweredStatus = z.enum(["open", "resolved", "dismissed"]);
export type UnansweredStatus = z.infer<typeof UnansweredStatus>;

export const UnansweredQuestion = z.object({
  id: z.string(),
  question: z.string(),
  reason: z.enum(["no_match", "low_confidence", "llm_declined"]),
  status: UnansweredStatus,
  occurrences: z.number().int(),
  firstAskedAt: z.string(),
  lastAskedAt: z.string(),
  resolvedEntryId: z.string().nullable(),
});
export type UnansweredQuestion = z.infer<typeof UnansweredQuestion>;

export const ListUnansweredResponse = z.object({ items: z.array(UnansweredQuestion) });
export type ListUnansweredResponse = z.infer<typeof ListUnansweredResponse>;

export const UpdateUnansweredRequest = z.object({ status: UnansweredStatus });
export type UpdateUnansweredRequest = z.input<typeof UpdateUnansweredRequest>;

/** Answer an unanswered question by creating an FAQ entry from it. */
export const ResolveUnansweredRequest = z.object({
  question: z.string().trim().min(1).max(300).optional(),
  answer: z.string().trim().min(1).max(20_000),
  category: z.string().trim().max(80).nullable().optional(),
  url: optionalUrl,
  publish: z.boolean().default(true),
});
export type ResolveUnansweredRequest = z.input<typeof ResolveUnansweredRequest>;

/* ------------------------------------------------------------------ */
/* Configuration (admin)                                               */
/* ------------------------------------------------------------------ */

export const TenantConfig = z.object({
  assistant: z.object({
    name: z.string().trim().min(1).max(60),
    greeting: z.string().trim().min(1).max(500),
    inputPlaceholder: z.string().trim().min(1).max(120),
    suggestedQuestions: z.array(z.string().trim().min(1).max(200)).max(8),
    /** Shown when the knowledge base cannot support an answer. */
    fallbackMessage: z.string().trim().min(1).max(1000),
    disclaimer: z.string().trim().max(300),
  }),
  answering: z.object({
    /** Requested mode. `llm` only takes effect when the plan allows it. */
    mode: AnswerMode,
    llmProvider: z.string().trim().min(1).max(40).nullable(),
    llmModel: z.string().trim().min(1).max(120).nullable(),
    maxOutputTokens: z.number().int().min(64).max(4096),
    temperature: z.number().min(0).max(1),
    /** Extra business-specific guidance for the LLM (tone, terminology). */
    instructions: z.string().trim().max(2000),
  }),
  retrieval: z.object({
    topK: z.number().int().min(1).max(12),
    /** Override the embedding model's recommended thresholds (cosine similarity). */
    minSimilarity: z.number().min(0).max(1).nullable(),
    confidentSimilarity: z.number().min(0).max(1).nullable(),
  }),
  limits: z.object({
    /** Tenant-chosen caps; the plan ceiling always applies too. Null = plan ceiling. */
    monthlyMessageLimit: z.number().int().min(0).nullable(),
    monthlyTokenLimit: z.number().int().min(0).nullable(),
  }),
  /** Origins allowed to use the publishable key (in addition to same-origin). */
  /** Keeps the assistant on the business: questions closer to these examples than to any knowledge are declined. */
  scope: z.object({
    offTopicExamples: z.array(z.string().trim().min(1).max(200)).max(60),
    outOfScopeMessage: z.string().trim().min(1).max(1000),
  }),
  allowedOrigins: z.array(z.url({ protocol: /^https?$/ })).max(20),
});
export type TenantConfig = z.infer<typeof TenantConfig>;

export const UpdateTenantConfigRequest = z.object({
  assistant: TenantConfig.shape.assistant.partial().optional(),
  answering: TenantConfig.shape.answering.partial().optional(),
  retrieval: TenantConfig.shape.retrieval.partial().optional(),
  limits: TenantConfig.shape.limits.partial().optional(),
  scope: TenantConfig.shape.scope.partial().optional(),
  allowedOrigins: TenantConfig.shape.allowedOrigins.optional(),
});
export type UpdateTenantConfigRequest = z.input<typeof UpdateTenantConfigRequest>;

export const PlanEntitlements = z.object({
  plan: Plan,
  answerModes: z.array(AnswerMode),
  monthlyMessageLimit: z.number().int(),
  monthlyTokenLimit: z.number().int(),
  maxOutputTokens: z.number().int(),
  requestsPerMinute: z.number().int(),
  visitorRequestsPerMinute: z.number().int(),
});
export type PlanEntitlements = z.infer<typeof PlanEntitlements>;

export const TenantConfigResponse = z.object({
  tenant: z.object({ id: z.string(), slug: z.string(), name: z.string(), plan: Plan }),
  config: TenantConfig,
  entitlements: PlanEntitlements,
  /** LLM providers configured on the server (keys never leave the server). */
  availableLlmProviders: z.array(
    z.object({ id: z.string(), label: z.string(), defaultModel: z.string(), local: z.boolean() }),
  ),
  embedding: z.object({
    provider: z.string(),
    model: z.string(),
    dimensions: z.number().int(),
    recommendedMinSimilarity: z.number(),
    recommendedConfidentSimilarity: z.number(),
  }),
  /** The mode visitors actually get right now, and why if it differs. */
  effectiveMode: AnswerMode,
  effectiveModeReason: z.string().nullable(),
});
export type TenantConfigResponse = z.infer<typeof TenantConfigResponse>;

/* ------------------------------------------------------------------ */
/* Usage (admin)                                                       */
/* ------------------------------------------------------------------ */

export const UsageQuery = z.object({
  /** YYYY-MM, UTC. Defaults to the current month. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});
export type UsageQuery = z.input<typeof UsageQuery>;

export const UsageSummary = z.object({
  month: z.string(),
  plan: Plan,
  /** `total` counts everything against the plan; `visitors` excludes admin playground tests; `unanswered` is real knowledge gaps from visitors only. */
  messages: z.object({ total: z.number().int(), visitors: z.number().int(), answered: z.number().int(), extractive: z.number().int(), llm: z.number().int(), unanswered: z.number().int() }),
  tokens: z.object({ input: z.number().int(), output: z.number().int() }),
  errors: z.number().int(),
  blocked: z.number().int(),
  limits: z.object({ monthlyMessageLimit: z.number().int(), monthlyTokenLimit: z.number().int() }),
  byModel: z.array(
    z.object({
      provider: z.string(),
      model: z.string(),
      requests: z.number().int(),
      inputTokens: z.number().int(),
      outputTokens: z.number().int(),
      errors: z.number().int(),
    }),
  ),
  recentErrors: z.array(
    z.object({ at: z.string(), provider: z.string().nullable(), model: z.string().nullable(), code: z.string().nullable(), message: z.string().nullable() }),
  ),
});
export type UsageSummary = z.infer<typeof UsageSummary>;

/* ------------------------------------------------------------------ */
/* Playground (admin)                                                  */
/* ------------------------------------------------------------------ */

export const PlaygroundRequest = z.object({
  message: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
  conversationId: z.uuid().optional(),
  /** Preview a specific mode; must still be allowed by the plan. */
  mode: AnswerMode.optional(),
});
export type PlaygroundRequest = z.input<typeof PlaygroundRequest>;

export const RetrievedPassageDebug = z.object({
  chunkId: z.string(),
  entryId: z.string(),
  title: z.string(),
  kind: KnowledgeKind,
  url: z.string().nullable(),
  heading: z.string().nullable(),
  content: z.string(),
  similarity: z.number(),
  keywordScore: z.number(),
  score: z.number(),
});
export type RetrievedPassageDebug = z.infer<typeof RetrievedPassageDebug>;

export const PlaygroundResponse = SendMessageResponse.extend({
  debug: z.object({
    requestedMode: AnswerMode,
    effectiveMode: AnswerMode,
    modeReason: z.string().nullable(),
    retrievalQuery: z.string(),
    thresholds: z.object({ minSimilarity: z.number(), confidentSimilarity: z.number() }),
    passages: z.array(RetrievedPassageDebug),
    usage: z
      .object({ provider: z.string(), model: z.string(), inputTokens: z.number().int(), outputTokens: z.number().int() })
      .nullable(),
    fallbackReason: z.string().nullable(),
    timings: z.object({ retrievalMs: z.number(), answerMs: z.number(), totalMs: z.number() }),
  }),
});
export type PlaygroundResponse = z.infer<typeof PlaygroundResponse>;

/* ------------------------------------------------------------------ */
/* Admin session                                                       */
/* ------------------------------------------------------------------ */

export const CreateAdminSessionRequest = z.object({ apiKey: z.string().trim().min(10).max(200) });
export type CreateAdminSessionRequest = z.input<typeof CreateAdminSessionRequest>;

export const AdminSessionResponse = z.object({
  tenant: z.object({ id: z.string(), slug: z.string(), name: z.string(), plan: Plan }),
  expiresAt: z.string().nullable(),
});
export type AdminSessionResponse = z.infer<typeof AdminSessionResponse>;

/** Header names used by the API. */
export const Headers = {
  apiKey: "x-chatbot-key",
  conversationToken: "x-conversation-token",
} as const;
