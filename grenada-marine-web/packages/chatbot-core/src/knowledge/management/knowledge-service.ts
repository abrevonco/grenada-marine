import {
  CreateKnowledgeEntryRequest,
  ListKnowledgeQuery,
  UpdateKnowledgeEntryRequest,
  type KnowledgeKind,
  type KnowledgeStatus,
} from "@abrevon/chatbot-contracts";
import { ChatbotError, notFound } from "../../domain/errors";
import type { FileStorage } from "../../domain/ports";
import type { KnowledgeEntry, TenantContext } from "../../domain/types";
import type { Database } from "../../infrastructure/database/database";
import * as repo from "../../infrastructure/database/knowledge-repository";
import { requireAdmin } from "../../tenants/tenant-service";
import type { IndexingService } from "../processing/indexing-service";

function parse<T>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false; error: { issues: unknown } } }, input: unknown): T {
  const r = schema.safeParse(input);
  if (!r.success) throw new ChatbotError("bad_request", "Invalid request.", r.error.issues);
  return r.data;
}

/** An entry imported from structured business data (e.g. the website's content files). */
export type ImportedEntry = {
  importKey: string;
  kind: Exclude<KnowledgeKind, "document" | "webpage">;
  title: string;
  content: string;
  category?: string | null;
  url?: string | null;
  metadata?: Record<string, unknown>;
};

/**
 * Review, edit, publish, archive and delete knowledge. Every change that
 * affects searchable text triggers re-indexing; status changes do not need
 * one because retrieval filters on status at query time.
 */
export class KnowledgeService {
  constructor(
    private readonly db: Database,
    private readonly indexing: IndexingService,
    private readonly storage: FileStorage,
  ) {}

  async list(ctx: TenantContext, query: unknown = {}) {
    requireAdmin(ctx);
    const q = parse(ListKnowledgeQuery, query);
    return this.db.withTenant(ctx.tenant.id, (sql) => repo.listEntries(sql, ctx.tenant.id, q));
  }

  async get(ctx: TenantContext, id: string): Promise<KnowledgeEntry> {
    requireAdmin(ctx);
    const entry = await this.db.withTenant(ctx.tenant.id, (sql) => repo.getEntry(sql, ctx.tenant.id, id));
    if (!entry) throw notFound("Knowledge entry");
    return entry;
  }

  async create(ctx: TenantContext, input: unknown): Promise<KnowledgeEntry> {
    requireAdmin(ctx);
    const data = parse(CreateKnowledgeEntryRequest, input);
    const entry = await this.db.withTenant(ctx.tenant.id, (sql) =>
      repo.insertEntry(sql, ctx.tenant.id, {
        kind: data.kind,
        title: data.title,
        content: data.content,
        category: data.category ?? null,
        source: "manual",
        url: data.url ?? null,
        status: data.status,
        documentId: null,
        metadata: data.metadata ?? {},
      }),
    );
    return this.reindexAndReload(ctx, entry);
  }

  async update(ctx: TenantContext, id: string, input: unknown): Promise<KnowledgeEntry> {
    requireAdmin(ctx);
    const patch = parse(UpdateKnowledgeEntryRequest, input);
    const entry = await this.db.withTenant(ctx.tenant.id, (sql) => repo.updateEntry(sql, ctx.tenant.id, id, patch));
    if (!entry) throw notFound("Knowledge entry");
    if (patch.title !== undefined || patch.content !== undefined) return this.reindexAndReload(ctx, entry);
    return entry;
  }

  setStatus(ctx: TenantContext, id: string, status: KnowledgeStatus) {
    return this.update(ctx, id, { status });
  }

  /** Deletes an entry. For an uploaded document, the document and file go too. */
  async delete(ctx: TenantContext, id: string): Promise<void> {
    requireAdmin(ctx);
    const doc = await this.db.withTenant(ctx.tenant.id, async (sql) => {
      const entry = await repo.getEntry(sql, ctx.tenant.id, id);
      if (!entry) throw notFound("Knowledge entry");
      if (entry.documentId) {
        const d = await repo.getDocument(sql, ctx.tenant.id, entry.documentId);
        await repo.deleteDocument(sql, ctx.tenant.id, entry.documentId); // cascades to the entry and chunks
        return d;
      }
      await repo.deleteEntry(sql, ctx.tenant.id, id);
      return null;
    });
    if (doc) await this.storage.delete(ctx.tenant.id, doc.storageKey).catch(() => undefined);
  }

  async reindex(ctx: TenantContext, id: string) {
    const entry = await this.get(ctx, id);
    return this.indexing.indexEntry(ctx.tenant.id, entry, { force: true });
  }

  async reindexPending(ctx: TenantContext) {
    requireAdmin(ctx);
    return this.indexing.indexPending(ctx.tenant.id);
  }

  /**
   * Creates or updates entries from structured data, keyed by `importKey`, so
   * repeated imports update in place. Entries removed from the source are
   * archived when `archiveMissing` is set.
   */
  async importEntries(ctx: TenantContext, items: ImportedEntry[], opts: { publish?: boolean; archiveMissing?: boolean } = {}) {
    requireAdmin(ctx);
    const results: { importKey: string; entryId: string; outcome: "created" | "updated" | "unchanged" }[] = [];
    for (const item of items) {
      const data = parse(CreateKnowledgeEntryRequest, { ...item, status: opts.publish ? "published" : "draft" });
      const metadata = { ...item.metadata, importKey: item.importKey };
      const { entry, outcome } = await this.db.withTenant(ctx.tenant.id, async (sql) => {
        const existing = await repo.findImportedEntry(sql, ctx.tenant.id, item.importKey);
        if (!existing) {
          const created = await repo.insertEntry(sql, ctx.tenant.id, {
            kind: data.kind,
            title: data.title,
            content: data.content,
            category: data.category ?? null,
            source: "import",
            url: data.url ?? null,
            status: data.status,
            documentId: null,
            metadata,
          });
          return { entry: created, outcome: "created" as const };
        }
        const same =
          existing.title === data.title &&
          existing.content === data.content &&
          existing.category === (data.category ?? null) &&
          existing.url === (data.url ?? null) &&
          // Alternative wordings are indexed with the answer, so changing them must re-index.
          JSON.stringify(existing.metadata.aliases ?? []) === JSON.stringify(item.metadata?.aliases ?? []);
        if (same && (!opts.publish || existing.status === "published")) return { entry: existing, outcome: "unchanged" as const };
        const updated = await repo.updateEntry(sql, ctx.tenant.id, existing.id, {
          title: data.title,
          content: data.content,
          category: data.category ?? null,
          url: data.url ?? null,
          metadata,
          ...(opts.publish ? { status: "published" as const } : {}),
        });
        return { entry: updated!, outcome: "updated" as const };
      });
      await this.indexing.indexEntry(ctx.tenant.id, entry);
      results.push({ importKey: item.importKey, entryId: entry.id, outcome });
    }
    if (opts.archiveMissing) {
      const keep = new Set(items.map((i) => i.importKey));
      await this.db.withTenant(ctx.tenant.id, async (sql) => {
        const all = await repo.listEntries(sql, ctx.tenant.id, { limit: 10_000, offset: 0 });
        for (const e of all.items) {
          if (e.source === "import" && !keep.has(String(e.metadata.importKey)) && e.status !== "archived") {
            await repo.updateEntry(sql, ctx.tenant.id, e.id, { status: "archived" });
          }
        }
      });
    }
    return results;
  }

  private async reindexAndReload(ctx: TenantContext, entry: KnowledgeEntry) {
    await this.indexing.indexEntry(ctx.tenant.id, entry);
    return (await this.db.withTenant(ctx.tenant.id, (sql) => repo.getEntry(sql, ctx.tenant.id, entry.id)))!;
  }
}
