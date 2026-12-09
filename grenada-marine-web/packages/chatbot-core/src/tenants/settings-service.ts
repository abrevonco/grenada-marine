import type { TenantConfig, TenantConfigResponse, WidgetConfigResponse } from "@abrevon/chatbot-contracts";
import { decideAnswerMode, PLANS } from "../billing/entitlements";
import type { UsageService } from "../billing/usage-service";
import { ChatbotError } from "../domain/errors";
import type { EmbeddingProvider, LLMProvider } from "../domain/ports";
import type { TenantContext } from "../domain/types";
import type { Database } from "../infrastructure/database/database";
import { requireAdmin, type TenantService } from "./tenant-service";

/** Tenant configuration as the owner sees and edits it, with entitlement checks. */
export class SettingsService {
  constructor(
    private readonly db: Database,
    private readonly tenants: TenantService,
    private readonly usage: UsageService,
    private readonly embeddings: EmbeddingProvider,
    private readonly llmProviders: Map<string, LLMProvider>,
  ) {}

  async get(ctx: TenantContext): Promise<TenantConfigResponse> {
    requireAdmin(ctx);
    const tenant = await this.tenants.refresh(ctx);
    const totals = await this.db.withTenant(tenant.id, (sql) => this.usage.totals(sql, tenant.id));
    const decision = decideAnswerMode({
      plan: tenant.plan,
      config: tenant.config,
      availableProviders: [...this.llmProviders.values()],
      tokensUsedThisMonth: totals.input_tokens + totals.output_tokens,
    });
    return {
      tenant: { id: tenant.id, slug: tenant.slug, name: tenant.name, plan: tenant.plan },
      config: tenant.config,
      entitlements: PLANS[tenant.plan],
      availableLlmProviders: [...this.llmProviders.values()].map((p) => ({ id: p.id, label: p.label, defaultModel: p.defaultModel, local: p.local })),
      embedding: {
        provider: this.embeddings.id.split(":")[0],
        model: this.embeddings.id,
        dimensions: this.embeddings.dimensions,
        recommendedMinSimilarity: this.embeddings.recommendedThresholds.minSimilarity,
        recommendedConfidentSimilarity: this.embeddings.recommendedThresholds.confidentSimilarity,
      },
      effectiveMode: decision.mode,
      effectiveModeReason: decision.reason,
    };
  }

  async update(ctx: TenantContext, patch: unknown): Promise<TenantConfigResponse> {
    requireAdmin(ctx);
    const updated = await this.tenants.updateConfig(ctx, patch, (next: TenantConfig) => {
      if (next.answering.mode === "llm" && !PLANS[ctx.tenant.plan].answerModes.includes("llm")) {
        throw new ChatbotError("forbidden", "AI answers are part of the paid plan.");
      }
      if (next.answering.llmProvider && !this.llmProviders.has(next.answering.llmProvider)) {
        throw new ChatbotError("bad_request", `LLM provider "${next.answering.llmProvider}" is not configured on this server.`);
      }
    });
    return this.get({ ...ctx, tenant: updated });
  }

  /** Public subset shown by the website widget. */
  widget(ctx: TenantContext): WidgetConfigResponse {
    const a = ctx.tenant.config.assistant;
    return {
      assistantName: a.name,
      greeting: a.greeting,
      suggestedQuestions: a.suggestedQuestions,
      inputPlaceholder: a.inputPlaceholder,
      disclaimer: a.disclaimer,
    };
  }
}
