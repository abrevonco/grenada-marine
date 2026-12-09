import { createHash, randomUUID } from "node:crypto";
import { MAX_UPLOAD_BYTES, UploadDocumentFields } from "@abrevon/chatbot-contracts";
import { ChatbotError, notFound } from "../../domain/errors";
import type { FileStorage } from "../../domain/ports";
import type { DocumentRecord, KnowledgeEntry, TenantContext } from "../../domain/types";
import type { Database } from "../../infrastructure/database/database";
import * as repo from "../../infrastructure/database/knowledge-repository";
import { detectMimeType, extractText } from "../../infrastructure/documents/extract";
import { requireAdmin } from "../../tenants/tenant-service";
import type { IndexingService } from "../processing/indexing-service";

export type UploadInput = {
  filename: string;
  mimeType?: string;
  bytes: Uint8Array;
  fields?: unknown;
};

const titleFromFilename = (name: string) =>
  name
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());

/**
 * Uploaded files become knowledge entries (kind "document") whose text the
 * owner can review and edit before publishing. The original file is kept for
 * reference and re-processing.
 */
export class DocumentService {
  constructor(
    private readonly db: Database,
    private readonly storage: FileStorage,
    private readonly indexing: IndexingService,
  ) {}

  async upload(ctx: TenantContext, input: UploadInput): Promise<{ document: DocumentRecord; entry: KnowledgeEntry | null }> {
    requireAdmin(ctx);
    const fieldsResult = UploadDocumentFields.safeParse(input.fields ?? {});
    if (!fieldsResult.success) throw new ChatbotError("bad_request", "Invalid upload fields.", fieldsResult.error.issues);
    const fields = fieldsResult.data;
    if (input.bytes.byteLength === 0) throw new ChatbotError("bad_request", "The file is empty.");
    if (input.bytes.byteLength > MAX_UPLOAD_BYTES) {
      throw new ChatbotError("payload_too_large", `Files must be under ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.`);
    }
    const filename = input.filename.replace(/[/\\]/g, "_").slice(0, 200) || "document";
    const mimeType = detectMimeType(filename, input.mimeType);
    const ext = filename.toLowerCase().match(/\.[a-z0-9]{1,8}$/)?.[0] ?? "";
    const storageKey = `${randomUUID()}${ext}`;
    const checksum = createHash("sha256").update(input.bytes).digest("hex");

    await this.storage.put(ctx.tenant.id, storageKey, input.bytes);
    const document = await this.db.withTenant(ctx.tenant.id, (sql) =>
      repo.insertDocument(sql, ctx.tenant.id, { filename, mimeType, byteSize: input.bytes.byteLength, storageKey, checksum }),
    );

    let extracted;
    try {
      extracted = await extractText(input.bytes, mimeType);
      if (!extracted.text.trim()) throw new ChatbotError("bad_request", "No text could be read from this file.");
    } catch (err) {
      const message = err instanceof ChatbotError ? err.message : `Could not read the file: ${(err as Error).message}`;
      await this.db.withTenant(ctx.tenant.id, (sql) => repo.updateDocument(sql, ctx.tenant.id, document.id, { status: "failed", error: message }));
      return { document: (await this.getDocument(ctx, document.id))!, entry: null };
    }

    const entry = await this.db.withTenant(ctx.tenant.id, async (sql) => {
      const e = await repo.insertEntry(sql, ctx.tenant.id, {
        kind: "document",
        title: fields.title || extracted.title || titleFromFilename(filename),
        content: extracted.text,
        category: fields.category || null,
        source: "document",
        url: null,
        status: fields.publish ? "published" : "draft",
        documentId: document.id,
        metadata: { filename, pageCount: extracted.pageCount },
      });
      await repo.updateDocument(sql, ctx.tenant.id, document.id, { status: "ready", pageCount: extracted.pageCount });
      return e;
    });
    await this.indexing.indexEntry(ctx.tenant.id, entry);
    return {
      document: (await this.getDocument(ctx, document.id))!,
      entry: await this.db.withTenant(ctx.tenant.id, (sql) => repo.getEntry(sql, ctx.tenant.id, entry.id)),
    };
  }

  async list(ctx: TenantContext) {
    requireAdmin(ctx);
    return this.db.withTenant(ctx.tenant.id, (sql) => repo.listDocuments(sql, ctx.tenant.id));
  }

  async getDocument(ctx: TenantContext, id: string) {
    requireAdmin(ctx);
    return this.db.withTenant(ctx.tenant.id, (sql) => repo.getDocument(sql, ctx.tenant.id, id));
  }

  async download(ctx: TenantContext, id: string) {
    const doc = await this.getDocument(ctx, id);
    if (!doc) throw notFound("Document");
    return { document: doc, bytes: await this.storage.get(ctx.tenant.id, doc.storageKey) };
  }

  async delete(ctx: TenantContext, id: string) {
    const doc = await this.getDocument(ctx, id);
    if (!doc) throw notFound("Document");
    await this.db.withTenant(ctx.tenant.id, (sql) => repo.deleteDocument(sql, ctx.tenant.id, id));
    await this.storage.delete(ctx.tenant.id, doc.storageKey).catch(() => undefined);
  }
}
