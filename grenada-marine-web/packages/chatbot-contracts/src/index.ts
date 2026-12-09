/**
 * Public contract of the knowledge-assistant API, version 1.
 *
 * Every client (website playground, chat widget, future standalone API
 * consumers) talks to the engine through these shapes. Changing a field
 * here is an API change: add fields, never repurpose them.
 */
import { z } from "zod";

export const API_VERSION = "v1";

// ---------------------------------------------------------------------------
// Shared enums
// ---------------------------------------------------------------------------

export const KeyScope = z.enum(["admin", "chat"]);
export type KeyScope = z.infer<typeof KeyScope>;

export const Plan = z.enum(["free", "paid"]);
export type Plan = z.infer<typeof Plan>;

export const AnswerMode = z.enum(["extractive", "llm"]);
export type AnswerMode = z.infer<typeof AnswerMode>;

export const KnowledgeKind = z.enum(["manual", "qa", "policy", "structured"]);
export type KnowledgeKind = z.infer<typeof KnowledgeKind>;

export const KnowledgeStatus = z.enum(["draft", "published", "archived"]);
export type KnowledgeStatus = z.infer<typeof KnowledgeStatus>;

export const Channel = z.enum(["playground", "api", "widget"]);
export type Channel = z.infer<typeof Channel>;

/**
 * answered: confident answer from the knowledge base.
 * not_found: about the business, but the knowledge base doesn't cover it (logged as unanswered).
 * out_of_scope: not about the business at all (weather, news, …); not logged.
 */
export const AnswerOutcome = z.enum(["answered", "not_found", "out_of_scope"]);
export type AnswerOutcome = z.infer<typeof AnswerOutcome>;

export const UnansweredStatus = z.enum(["open", "resolved", "dismissed"]);
export type UnansweredStatus = z.infer<typeof UnansweredStatus>;

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

export const ErrorCode = z.enum([
  "unauthorized",
  "forbidden",
  "not_found",
  "invalid_request",
  "embedding_unavailable",
  "internal",
]);
export type ErrorCode = z.infer<typeof ErrorCode>;

export const ErrorBody = z.object({
  error: z.object({ code: ErrorCode, message: z.string() }),
});
export type ErrorBody = z.infer<typeof ErrorBody>;

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export const Citation = z.object({
  entryId: z.uuid(),
  chunkId: z.uuid(),
  title: z.string(),
  url: z.string().nullable(),
  category: z.string().nullable(),
  score: z.number(),
});
export type Citation = z.infer<typeof Citation>;

export const SendMessageRequest = z.object({
  message: z.string().trim().min(1).max(1000),
  conversationId: z.uuid().optional(),
  visitorRef: z.string().max(100).optional(),
  channel: Channel.optional(),
});
export type SendMessageRequest = z.infer<typeof SendMessageRequest>;

export const AssistantMessage = z.object({
  id: z.uuid(),
  text: z.string(),
  citations: z.array(Citation),
  related: z.array(Citation),
  confident: z.boolean(),
  outcome: AnswerOutcome,
  suggestions: z.array(z.string()),
  answerMode: AnswerMode,
  /** The query actually searched, after follow-up handling. */
  searchQuery: z.string(),
});
export type AssistantMessage = z.infer<typeof AssistantMessage>;

export const SendMessageResponse = z.object({
  conversationId: z.uuid(),
  message: AssistantMessage,
});
export type SendMessageResponse = z.infer<typeof SendMessageResponse>;

export const ConversationMessage = z.object({
  id: z.uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  citations: z.array(Citation),
  confident: z.boolean().nullable(),
  createdAt: z.string(),
});
export type ConversationMessage = z.infer<typeof ConversationMessage>;

export const Conversation = z.object({
  id: z.uuid(),
  channel: Channel,
  createdAt: z.string(),
  messages: z.array(ConversationMessage),
});
export type Conversation = z.infer<typeof Conversation>;

export const PublicConfig = z.object({
  name: z.string(),
  suggestedQuestions: z.array(z.string()),
});
export type PublicConfig = z.infer<typeof PublicConfig>;

// ---------------------------------------------------------------------------
// Knowledge
// ---------------------------------------------------------------------------

export const KnowledgeEntry = z.object({
  id: z.uuid(),
  kind: KnowledgeKind,
  title: z.string(),
  content: z.string(),
  question: z.string().nullable(),
  category: z.string().nullable(),
  source: z.string().nullable(),
  url: z.string().nullable(),
  externalKey: z.string().nullable(),
  status: KnowledgeStatus,
  chunkCount: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type KnowledgeEntry = z.infer<typeof KnowledgeEntry>;

const entryFields = {
  kind: KnowledgeKind,
  title: z.string().trim().min(1).max(200),
  content: z.string().trim().min(1).max(50_000),
  question: z.string().trim().max(500).nullish(),
  category: z.string().trim().max(100).nullish(),
  source: z.string().trim().max(200).nullish(),
  url: z.string().trim().max(2000).nullish(),
  externalKey: z.string().trim().max(200).nullish(),
};

export const CreateKnowledgeRequest = z
  .object({ ...entryFields, status: KnowledgeStatus.optional() })
  .refine((v) => v.kind !== "qa" || !!v.question, {
    message: "Q&A entries need a question",
    path: ["question"],
  });
export type CreateKnowledgeRequest = z.infer<typeof CreateKnowledgeRequest>;

export const UpdateKnowledgeRequest = z
  .object(entryFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });
export type UpdateKnowledgeRequest = z.infer<typeof UpdateKnowledgeRequest>;

export const ListKnowledgeQuery = z.object({
  status: KnowledgeStatus.optional(),
  kind: KnowledgeKind.optional(),
  category: z.string().optional(),
  q: z.string().optional(),
});
export type ListKnowledgeQuery = z.infer<typeof ListKnowledgeQuery>;

export const ReindexResponse = z.object({
  entries: z.number().int(),
  chunks: z.number().int(),
});
export type ReindexResponse = z.infer<typeof ReindexResponse>;

// ---------------------------------------------------------------------------
// Unanswered questions
// ---------------------------------------------------------------------------

export const UnansweredQuestion = z.object({
  id: z.uuid(),
  sampleText: z.string(),
  occurrences: z.number().int(),
  firstSeen: z.string(),
  lastSeen: z.string(),
  status: UnansweredStatus,
  resolvedEntryId: z.uuid().nullable(),
});
export type UnansweredQuestion = z.infer<typeof UnansweredQuestion>;

export const ListUnansweredQuery = z.object({
  status: UnansweredStatus.optional(),
});
export type ListUnansweredQuery = z.infer<typeof ListUnansweredQuery>;

export const ResolveUnansweredRequest = z.object({
  entryId: z.uuid(),
});
export type ResolveUnansweredRequest = z.infer<typeof ResolveUnansweredRequest>;

// ---------------------------------------------------------------------------
// Tenant configuration
// ---------------------------------------------------------------------------

export const TenantConfig = z.object({
  name: z.string(),
  plan: Plan,
  answerMode: AnswerMode,
  minScore: z.number().min(0).max(1),
  floorScore: z.number().min(0).max(1),
  topK: z.number().int().min(1).max(20),
  suggestedQuestions: z.array(z.string()),
  fallbackMessage: z.string(),
  outOfScopeMessage: z.string(),
  /** Example questions the assistant should treat as unrelated to the business. */
  offTopicExamples: z.array(z.string()),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
});
export type TenantConfig = z.infer<typeof TenantConfig>;

/** `plan` is not client-editable: it comes from billing/entitlements. */
export const UpdateConfigRequest = z
  .object({
    answerMode: AnswerMode,
    minScore: z.number().min(0).max(1),
    floorScore: z.number().min(0).max(1),
    topK: z.number().int().min(1).max(20),
    suggestedQuestions: z.array(z.string().trim().min(1).max(200)).max(10),
    fallbackMessage: z.string().trim().min(1).max(1000),
    outOfScopeMessage: z.string().trim().min(1).max(1000),
    offTopicExamples: z.array(z.string().trim().min(1).max(200)).max(50),
    contactEmail: z.string().trim().max(200).nullable(),
    contactPhone: z.string().trim().max(50).nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });
export type UpdateConfigRequest = z.infer<typeof UpdateConfigRequest>;
