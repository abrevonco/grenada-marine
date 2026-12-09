import { createHash } from "node:crypto";
import type { EmbeddingProvider } from "../../domain/ports";
import type { KnowledgeEntry } from "../../domain/types";
import type { Database } from "../../infrastructure/database/database";
import * as repo from "../../infrastructure/database/knowledge-repository";
import { aliasesOf, chunkText, embeddingText, type Chunk } from "./chunking";
import { CHUNKER_VERSION, chunkEntry } from "./entry-chunker";

export type IndexOutcome = { entryId: string; status: "indexed" | "unchanged" | "failed"; chunks: number; error?: string };

/**
 * Keeps an entry's chunks and embeddings in step with its content. Indexing is
 * idempotent: an entry whose text and embedding model have not changed is
 * skipped. Embedding happens outside the database transaction so a slow model
 * never holds locks; the swap of old for new chunks is atomic.
 */
export class IndexingService {
  constructor(
    private readonly db: Database,
    private readonly embeddings: EmbeddingProvider,
  ) {}

  chunk(entry: Pick<KnowledgeEntry, "kind" | "title" | "content">): Chunk[] {
    if (entry.kind === "faq") {
      return chunkText(entry.content, { targetChars: 1200, maxChars: 1800 }).map((c) => ({ ...c, heading: entry.title }));
    }
    // Small sections are packed together under the entry title, so short rate tables and
    // policy lists stay whole instead of becoming tiny, context-free chunks.
    return chunkEntry(entry.title, entry.content).map((c) => ({ heading: c.heading, content: c.text }));
  }

  private hash(entry: Pick<KnowledgeEntry, "kind" | "title" | "content" | "metadata">) {
    return createHash("sha256").update(`v${CHUNKER_VERSION}
${entry.kind}\n${entry.title}\n${aliasesOf(entry).join("|")}\n${entry.content}`).digest("hex");
  }

  async indexEntry(tenantId: string, entry: KnowledgeEntry, opts: { force?: boolean } = {}): Promise<IndexOutcome> {
    const hash = this.hash(entry);
    const model = this.embeddings.id;
    if (!opts.force) {
      const state = await this.db.withTenant(tenantId, (sql) => repo.getIndexState(sql, tenantId, entry.id));
      if (state?.index_status === "indexed" && state.indexed_hash === hash && state.indexed_model === model) {
        return { entryId: entry.id, status: "unchanged", chunks: entry.chunkCount };
      }
    }
    try {
      const chunks = this.chunk(entry);
      const vectors = chunks.length ? await this.embeddings.embedDocuments(chunks.map((c) => embeddingText(entry, c))) : [];
      await this.db.withTenant(tenantId, async (sql) => {
        // Content may have changed while we were embedding; only write if not.
        const current = await repo.getEntry(sql, tenantId, entry.id);
        if (!current || this.hash(current) !== hash) return;
        await repo.replaceChunks(
          sql,
          tenantId,
          entry.id,
          chunks.map((c, i) => ({ ordinal: i, heading: c.heading, content: c.content, embedding: vectors[i] })),
          model,
          hash,
        );
      });
      return { entryId: entry.id, status: "indexed", chunks: chunks.length };
    } catch (err) {
      const message = (err as Error).message;
      await this.db.withTenant(tenantId, (sql) => repo.markIndexFailed(sql, tenantId, entry.id, message));
      return { entryId: entry.id, status: "failed", chunks: 0, error: message };
    }
  }

  /** Re-indexes everything that is pending, failed or built with another model. */
  async indexPending(tenantId: string, opts: { limit?: number } = {}): Promise<IndexOutcome[]> {
    const entries = await this.db.withTenant(tenantId, (sql) =>
      repo.listEntriesNeedingIndex(sql, tenantId, this.embeddings.id, opts.limit ?? 10_000),
    );
    const outcomes: IndexOutcome[] = [];
    for (const e of entries) outcomes.push(await this.indexEntry(tenantId, e, { force: true }));
    return outcomes;
  }
}
