import type * as C from "@abrevon/chatbot-contracts";
import type { ChatMessage, DocumentRecord, KnowledgeEntry, UnansweredQuestion } from "../domain/types";

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export const serializeEntry = (e: KnowledgeEntry): C.KnowledgeEntry => ({
  id: e.id,
  kind: e.kind,
  title: e.title,
  content: e.content,
  category: e.category,
  source: e.source,
  url: e.url,
  status: e.status,
  documentId: e.documentId,
  metadata: e.metadata,
  index: { status: e.indexStatus, error: e.indexError, chunks: e.chunkCount, indexedAt: iso(e.indexedAt) },
  createdAt: e.createdAt.toISOString(),
  updatedAt: e.updatedAt.toISOString(),
  publishedAt: iso(e.publishedAt),
});

export const serializeMessage = (m: ChatMessage): C.ChatMessage => ({
  id: m.id,
  role: m.role,
  content: m.content,
  answered: m.answered,
  confidence: m.confidence,
  mode: m.mode,
  sources: m.sources,
  createdAt: m.createdAt.toISOString(),
});

export const serializeDocument = (d: DocumentRecord): C.DocumentRecord => ({
  id: d.id,
  filename: d.filename,
  mimeType: d.mimeType,
  byteSize: d.byteSize,
  status: d.status,
  error: d.error,
  pageCount: d.pageCount,
  entryId: d.entryId,
  createdAt: d.createdAt.toISOString(),
  updatedAt: d.updatedAt.toISOString(),
});

export const serializeUnanswered = (u: UnansweredQuestion): C.UnansweredQuestion => ({
  id: u.id,
  question: u.question,
  reason: u.reason,
  status: u.status,
  occurrences: u.occurrences,
  firstAskedAt: u.firstAskedAt.toISOString(),
  lastAskedAt: u.lastAskedAt.toISOString(),
  resolvedEntryId: u.resolvedEntryId,
});
