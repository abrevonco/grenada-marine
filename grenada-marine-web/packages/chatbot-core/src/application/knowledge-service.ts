import { createHash } from "node:crypto";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import type {
  CreateKnowledgeRequest,
  KnowledgeEntry,
  ListKnowledgeQuery,
  ReindexResponse,
  UpdateKnowledgeRequest,
} from "@abrevon/chatbot-contracts";
import type { Database, TenantTx } from "../infrastructure/database/client";
import { knowledgeChunks, knowledgeEntries } from "../infrastructure/database/schema";
import { ChatbotError } from "../domain/errors";
import type { Embedder } from "../domain/types";
import { CHUNKER_VERSION, chunkEntry } from "./chunker";

/** Bump when what gets embedded changes, so published entries are re-indexed. */
const INDEX_VERSION = `${CHUNKER_VERSION}.4`;

type EntryRow = typeof knowledgeEntries.$inferSelect;
type Indexed = { hash: string; chunks: { ord: number; heading: string; text: string; embedding: number[] }[] };

/**
 * Knowledge management for one tenant. Only published entries have chunks,
 * so drafts and archived entries can never be retrieved. Embeddings are
 * computed before any write: if the embedding service is down, nothing
 * changes and the caller gets `embedding_unavailable`.
 */
export class KnowledgeService {
  constructor(
    private readonly database: Database,
    private readonly embedder: Embedder,
    private readonly tenantId: string,
  ) {}

  private tx<T>(fn: (tx: TenantTx) => Promise<T>) {
    return this.database.withTenant(this.tenantId, fn);
  }

  async list(query: ListKnowledgeQuery = {}): Promise<KnowledgeEntry[]> {
    const filters: SQL[] = [];
    if (query.status) filters.push(eq(knowledgeEntries.status, query.status));
    if (query.kind) filters.push(eq(knowledgeEntries.kind, query.kind));
    if (query.category) filters.push(eq(knowledgeEntries.category, query.category));
    if (query.q) {
      const pattern = `%${query.q.replace(/[%_\\]/g, "\\$&")}%`;
      filters.push(or(ilike(knowledgeEntries.title, pattern), ilike(knowledgeEntries.content, pattern))!);
    }
    return this.tx(async (tx) => {
      const rows = await tx
        .select({ entry: knowledgeEntries, chunkCount: chunkCountSql })
        .from(knowledgeEntries)
        .where(filters.length ? and(...filters) : undefined)
        .orderBy(desc(knowledgeEntries.updatedAt));
      return rows.map((r) => toDto(r.entry, r.chunkCount));
    });
  }

  async get(id: string): Promise<KnowledgeEntry> {
    return this.tx((tx) => this.load(tx, id));
  }

  async create(input: CreateKnowledgeRequest): Promise<KnowledgeEntry> {
    const status = input.status ?? "draft";
    const fields = {
      kind: input.kind,
      title: input.title,
      content: input.content,
      question: input.question ?? null,
      category: input.category ?? null,
      source: input.source ?? null,
      url: input.url ?? null,
      externalKey: input.externalKey ?? null,
    };
    const indexed = status === "published" ? await this.index(fields) : null;
    return this.tx(async (tx) => {
      const [row] = await tx
        .insert(knowledgeEntries)
        .values({ ...fields, tenantId: this.tenantId, status, contentHash: indexed?.hash ?? null })
        .returning();
      if (indexed) await this.writeChunks(tx, row.id, indexed);
      return this.load(tx, row.id);
    });
  }

  /**
   * Creates or updates the entry with this external key. Used by importers
   * (seed scripts now, document and website ingestion later) so re-running
   * an import updates entries instead of duplicating them.
   */
  async upsertByExternalKey(input: CreateKnowledgeRequest & { externalKey: string }): Promise<KnowledgeEntry> {
    const existing = await this.tx((tx) =>
      tx.select().from(knowledgeEntries).where(eq(knowledgeEntries.externalKey, input.externalKey)).limit(1),
    );
    if (existing.length === 0) return this.create(input);
    const { status, ...fields } = input;
    const updated = await this.update(existing[0].id, fields);
    if (status && status !== updated.status) {
      if (status === "published") return this.publish(updated.id);
      if (status === "archived") return this.archive(updated.id);
    }
    return updated;
  }

  async update(id: string, input: UpdateKnowledgeRequest): Promise<KnowledgeEntry> {
    const current = await this.tx((tx) => this.loadRow(tx, id));
    const next = { ...current, ...stripUndefined(input) };
    if (next.kind === "qa" && !next.question) {
      throw new ChatbotError("invalid_request", "Q&A entries need a question");
    }
    const indexed = current.status === "published" ? await this.index(next, current.contentHash) : null;
    return this.tx(async (tx) => {
      await tx
        .update(knowledgeEntries)
        .set({
          ...stripUndefined(input),
          ...(indexed ? { contentHash: indexed.hash } : {}),
          updatedAt: new Date(),
        })
        .where(eq(knowledgeEntries.id, id));
      if (indexed) await this.writeChunks(tx, id, indexed);
      return this.load(tx, id);
    });
  }

  async publish(id: string): Promise<KnowledgeEntry> {
    const current = await this.tx((tx) => this.loadRow(tx, id));
    const indexed = await this.index(current, current.status === "published" ? current.contentHash : null);
    return this.tx(async (tx) => {
      await tx
        .update(knowledgeEntries)
        .set({ status: "published", updatedAt: new Date(), ...(indexed ? { contentHash: indexed.hash } : {}) })
        .where(eq(knowledgeEntries.id, id));
      if (indexed) await this.writeChunks(tx, id, indexed);
      return this.load(tx, id);
    });
  }

  async archive(id: string): Promise<KnowledgeEntry> {
    return this.setUnpublished(id, "archived");
  }

  async unpublish(id: string): Promise<KnowledgeEntry> {
    return this.setUnpublished(id, "draft");
  }

  async delete(id: string): Promise<void> {
    await this.tx(async (tx) => {
      const deleted = await tx.delete(knowledgeEntries).where(eq(knowledgeEntries.id, id)).returning({ id: knowledgeEntries.id });
      if (deleted.length === 0) throw notFound();
    });
  }

  /** Re-embeds every published entry, e.g. after changing the embedding model. */
  async reindexAll(): Promise<ReindexResponse> {
    const published = await this.tx((tx) =>
      tx.select().from(knowledgeEntries).where(eq(knowledgeEntries.status, "published")),
    );
    let chunks = 0;
    for (const entry of published) {
      const indexed = (await this.index(entry))!;
      chunks += indexed.chunks.length;
      await this.tx(async (tx) => {
        await this.writeChunks(tx, entry.id, indexed);
        await tx.update(knowledgeEntries).set({ contentHash: indexed.hash }).where(eq(knowledgeEntries.id, entry.id));
      });
    }
    return { entries: published.length, chunks };
  }

  // -------------------------------------------------------------------------

  private async setUnpublished(id: string, status: "draft" | "archived") {
    return this.tx(async (tx) => {
      const updated = await tx
        .update(knowledgeEntries)
        .set({ status, contentHash: null, updatedAt: new Date() })
        .where(eq(knowledgeEntries.id, id))
        .returning({ id: knowledgeEntries.id });
      if (updated.length === 0) throw notFound();
      await tx.delete(knowledgeChunks).where(eq(knowledgeChunks.entryId, id));
      return this.load(tx, id);
    });
  }

  /**
   * Chunks and embeds an entry. Returns null when `previousHash` shows the
   * text and embedding model are unchanged, so nothing needs rewriting.
   */
  private async index(
    entry: Pick<EntryRow, "kind" | "title" | "content" | "question">,
    previousHash?: string | null,
  ): Promise<Indexed | null> {
    // Q&A chunks are headed by the question, so the question is embedded with its answer.
    const heading = entry.kind === "qa" && entry.question ? entry.question : entry.title;
    const hash = createHash("sha256")
      .update([INDEX_VERSION, this.embedder.model, entry.kind, heading, entry.title, entry.content].join("\u0000"))
      .digest("hex");
    if (previousHash && previousHash === hash) return null;
    const chunks = chunkEntry(heading, entry.content);
    const embeddings = await this.embedder.embed(
      chunks.map((c) => `${c.heading}\n\n${c.text}`),
      "document",
    );
    return { hash, chunks: chunks.map((c, i) => ({ ...c, embedding: embeddings[i] })) };
  }

  private async writeChunks(tx: TenantTx, entryId: string, indexed: Indexed) {
    await tx.delete(knowledgeChunks).where(eq(knowledgeChunks.entryId, entryId));
    if (indexed.chunks.length === 0) return;
    await tx.insert(knowledgeChunks).values(
      indexed.chunks.map((c) => ({
        tenantId: this.tenantId,
        entryId,
        ord: c.ord,
        heading: c.heading,
        text: c.text,
        embedding: c.embedding,
        embeddingModel: this.embedder.model,
      })),
    );
  }

  private async loadRow(tx: TenantTx, id: string): Promise<EntryRow> {
    const [row] = await tx.select().from(knowledgeEntries).where(eq(knowledgeEntries.id, id)).limit(1);
    if (!row) throw notFound();
    return row;
  }

  private async load(tx: TenantTx, id: string): Promise<KnowledgeEntry> {
    const [row] = await tx
      .select({ entry: knowledgeEntries, chunkCount: chunkCountSql })
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.id, id))
      .limit(1);
    if (!row) throw notFound();
    return toDto(row.entry, row.chunkCount);
  }
}

// Outer columns are written out: Drizzle renders column references unqualified in
// selected fields, which inside this subquery would bind to the chunk table.
const chunkCountSql = sql<number>`(
  select count(*)::int from chatbot.knowledge_chunks c
   where c.tenant_id = knowledge_entries.tenant_id and c.entry_id = knowledge_entries.id
)`.mapWith(Number);

const notFound = () => new ChatbotError("not_found", "Knowledge entry not found");

function stripUndefined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

function toDto(row: EntryRow, chunkCount: number): KnowledgeEntry {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    content: row.content,
    question: row.question,
    category: row.category,
    source: row.source,
    url: row.url,
    externalKey: row.externalKey,
    status: row.status,
    chunkCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
