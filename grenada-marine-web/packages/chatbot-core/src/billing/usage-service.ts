import { UsageQuery, type UsageSummary } from "@abrevon/chatbot-contracts";
import { ChatbotError } from "../domain/errors";
import type { TenantContext } from "../domain/types";
import type { Database, Sql } from "../infrastructure/database/database";
import * as repo from "../infrastructure/database/usage-repository";
import { requireAdmin } from "../tenants/tenant-service";
import { effectiveLimits, PLANS } from "./entitlements";

export class UsageService {
  constructor(private readonly db: Database) {}

  /** Current-month totals; used before answering to enforce limits. */
  totals(sql: Sql, tenantId: string) {
    return repo.monthTotals(sql, tenantId, repo.currentMonth());
  }

  /**
   * Counts a hit against the tenant-wide and per-visitor per-minute limits.
   * Throws rate_limited when either is exceeded.
   */
  async checkRate(ctx: TenantContext, visitorHash: string | null) {
    const plan = PLANS[ctx.tenant.plan];
    const [tenantHits, visitorHits] = await this.db.withTenant(ctx.tenant.id, async (sql) => [
      await repo.hitRateLimit(sql, ctx.tenant.id, "tenant", 60),
      visitorHash ? await repo.hitRateLimit(sql, ctx.tenant.id, `visitor:${visitorHash}`, 60) : 0,
    ]);
    if (tenantHits > plan.requestsPerMinute || visitorHits > plan.visitorRequestsPerMinute) {
      throw new ChatbotError("rate_limited", "Too many questions in a short time. Please wait a minute and try again.");
    }
  }

  async summary(ctx: TenantContext, query: unknown = {}): Promise<UsageSummary> {
    requireAdmin(ctx);
    const parsed = UsageQuery.safeParse(query);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid month.", parsed.error.issues);
    const month = parsed.data.month ?? repo.currentMonth();
    const limits = effectiveLimits(ctx.tenant.plan, ctx.tenant.config);
    return this.db.withTenant(ctx.tenant.id, async (sql) => {
      const t = await repo.monthTotals(sql, ctx.tenant.id, month);
      const byModel = await repo.monthByModel(sql, ctx.tenant.id, month);
      const errors = await repo.recentErrors(sql, ctx.tenant.id, month);
      return {
        month,
        plan: ctx.tenant.plan,
        messages: { total: t.messages, visitors: t.visitor_messages, answered: t.answered, extractive: t.extractive, llm: t.llm, unanswered: t.unanswered },
        tokens: { input: t.input_tokens, output: t.output_tokens },
        errors: t.errors,
        blocked: t.blocked,
        limits: { monthlyMessageLimit: limits.monthlyMessageLimit, monthlyTokenLimit: limits.monthlyTokenLimit },
        byModel: byModel.map((m) => ({
          provider: m.provider ?? "unknown",
          model: m.model ?? "unknown",
          requests: m.requests,
          inputTokens: m.input_tokens,
          outputTokens: m.output_tokens,
          errors: m.errors,
        })),
        recentErrors: errors.map((e) => ({
          at: new Date(e.created_at).toISOString(),
          provider: e.provider,
          model: e.model,
          code: e.error_code,
          message: e.error_message,
        })),
      };
    });
  }
}
