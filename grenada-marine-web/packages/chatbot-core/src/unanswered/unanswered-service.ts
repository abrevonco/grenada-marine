import { ResolveUnansweredRequest, UnansweredStatus, UpdateUnansweredRequest } from "@abrevon/chatbot-contracts";
import { ChatbotError, notFound } from "../domain/errors";
import type { TenantContext } from "../domain/types";
import type { Database } from "../infrastructure/database/database";
import * as repo from "../infrastructure/database/conversation-repository";
import type { KnowledgeService } from "../knowledge/management/knowledge-service";
import { requireAdmin } from "../tenants/tenant-service";

/**
 * The feedback loop: questions the assistant could not answer confidently are
 * grouped and counted, and the owner closes each gap by writing an answer,
 * which becomes a normal FAQ entry in the retrieval pipeline.
 */
export class UnansweredService {
  constructor(
    private readonly db: Database,
    private readonly knowledge: KnowledgeService,
  ) {}

  async list(ctx: TenantContext, status?: string) {
    requireAdmin(ctx);
    const s = status ? UnansweredStatus.safeParse(status) : null;
    if (s && !s.success) throw new ChatbotError("bad_request", "Invalid status.");
    return this.db.withTenant(ctx.tenant.id, (sql) => repo.listUnanswered(sql, ctx.tenant.id, s?.data));
  }

  async update(ctx: TenantContext, id: string, body: unknown) {
    requireAdmin(ctx);
    const parsed = UpdateUnansweredRequest.safeParse(body);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid request.", parsed.error.issues);
    const updated = await this.db.withTenant(ctx.tenant.id, (sql) => repo.setUnansweredStatus(sql, ctx.tenant.id, id, parsed.data.status));
    if (!updated) throw notFound("Question");
    return updated;
  }

  /** Writes the missing answer as an FAQ entry and marks the question resolved. */
  async resolve(ctx: TenantContext, id: string, body: unknown) {
    requireAdmin(ctx);
    const parsed = ResolveUnansweredRequest.safeParse(body);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid request.", parsed.error.issues);
    const question = await this.db.withTenant(ctx.tenant.id, (sql) => repo.getUnanswered(sql, ctx.tenant.id, id));
    if (!question) throw notFound("Question");
    const entry = await this.knowledge.create(ctx, {
      kind: "faq",
      title: parsed.data.question ?? question.question,
      content: parsed.data.answer,
      category: parsed.data.category ?? null,
      url: parsed.data.url ?? null,
      status: parsed.data.publish ? "published" : "draft",
      metadata: { fromUnansweredQuestion: id },
    });
    const updated = await this.db.withTenant(ctx.tenant.id, (sql) => repo.setUnansweredStatus(sql, ctx.tenant.id, id, "resolved", entry.id));
    return { question: updated!, entry };
  }
}
