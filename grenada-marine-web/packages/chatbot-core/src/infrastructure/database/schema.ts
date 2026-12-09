/**
 * Drizzle mapping of the `chatbot` schema. The DDL itself (constraints,
 * RLS policies, grants) lives in migrations/*.sql; keep the two in step.
 */
import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  integer,
  jsonb,
  pgSchema,
  real,
  text,
  timestamp,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import type { Citation } from "@abrevon/chatbot-contracts";

export const EMBEDDING_DIMENSIONS = 768;

const tsvector = customType<{ data: string }>({ dataType: () => "tsvector" });
const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const chatbot = pgSchema("chatbot");

export const tenants = chatbot.table("tenants", {
  id: uuid("id").primaryKey(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  plan: text("plan", { enum: ["free", "paid"] }).notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const apiKeys = chatbot.table("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  scope: text("scope", { enum: ["admin", "chat"] }).notNull(),
  keyHash: text("key_hash").notNull(),
  prefix: text("prefix").notNull(),
  allowedOrigins: text("allowed_origins").array().notNull().default(sql`'{}'`),
});

export const tenantConfig = chatbot.table("tenant_config", {
  tenantId: uuid("tenant_id").primaryKey(),
  answerMode: text("answer_mode", { enum: ["extractive", "llm"] }).notNull(),
  minScore: real("min_score").notNull(),
  floorScore: real("floor_score").notNull(),
  topK: integer("top_k").notNull(),
  suggestedQuestions: text("suggested_questions").array().notNull(),
  fallbackMessage: text("fallback_message").notNull(),
  outOfScopeMessage: text("out_of_scope_message").notNull(),
  offTopicExamples: text("off_topic_examples").array().notNull(),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const knowledgeEntries = chatbot.table("knowledge_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  kind: text("kind", { enum: ["manual", "qa", "policy", "structured"] }).notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  question: text("question"),
  category: text("category"),
  source: text("source"),
  url: text("url"),
  externalKey: text("external_key"),
  status: text("status", { enum: ["draft", "published", "archived"] }).notNull(),
  contentHash: text("content_hash"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const knowledgeChunks = chatbot.table("knowledge_chunks", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  entryId: uuid("entry_id").notNull(),
  ord: integer("ord").notNull(),
  heading: text("heading").notNull(),
  text: text("text").notNull(),
  embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  embeddingModel: text("embedding_model").notNull(),
  tsv: tsvector("tsv").generatedAlwaysAs(sql`null`),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const conversations = chatbot.table("conversations", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  channel: text("channel", { enum: ["playground", "api", "widget"] }).notNull(),
  visitorRef: text("visitor_ref"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const messages = chatbot.table("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  conversationId: uuid("conversation_id").notNull(),
  role: text("role", { enum: ["user", "assistant"] }).notNull(),
  content: text("content").notNull(),
  searchQuery: text("search_query"),
  answerMode: text("answer_mode", { enum: ["extractive", "llm"] }),
  citations: jsonb("citations").$type<Citation[]>().notNull().default([]),
  confident: boolean("confident"),
  outcome: text("outcome", { enum: ["answered", "not_found", "out_of_scope"] }),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const unansweredQuestions = chatbot.table("unanswered_questions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull(),
  sampleText: text("sample_text").notNull(),
  embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  occurrences: integer("occurrences").notNull().default(1),
  firstSeen: ts("first_seen").notNull().defaultNow(),
  lastSeen: ts("last_seen").notNull().defaultNow(),
  status: text("status", { enum: ["open", "resolved", "dismissed"] }).notNull(),
  resolvedEntryId: uuid("resolved_entry_id"),
});
