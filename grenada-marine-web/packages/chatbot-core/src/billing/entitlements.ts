import type { AnswerMode, Plan, PlanEntitlements, TenantConfig } from "@abrevon/chatbot-contracts";

/**
 * Plan ceilings. Tenants can lower their own limits in configuration but never
 * exceed these. Plan changes are made by the platform (CLI / billing), never by
 * a tenant: the database grants chatbot_app no UPDATE on tenants.plan.
 */
export const PLANS: Record<Plan, PlanEntitlements> = {
  free: {
    plan: "free",
    answerModes: ["extractive"],
    monthlyMessageLimit: 2_000,
    monthlyTokenLimit: 0,
    maxOutputTokens: 0,
    requestsPerMinute: 60,
    visitorRequestsPerMinute: 12,
  },
  paid: {
    plan: "paid",
    answerModes: ["extractive", "llm"],
    monthlyMessageLimit: 25_000,
    monthlyTokenLimit: 10_000_000,
    maxOutputTokens: 1_500,
    requestsPerMinute: 240,
    visitorRequestsPerMinute: 20,
  },
};

export type EffectiveLimits = { monthlyMessageLimit: number; monthlyTokenLimit: number; maxOutputTokens: number };

export function effectiveLimits(plan: Plan, config: TenantConfig): EffectiveLimits {
  const p = PLANS[plan];
  const cap = (tenant: number | null, ceiling: number) => (tenant == null ? ceiling : Math.min(tenant, ceiling));
  return {
    monthlyMessageLimit: cap(config.limits.monthlyMessageLimit, p.monthlyMessageLimit),
    monthlyTokenLimit: cap(config.limits.monthlyTokenLimit, p.monthlyTokenLimit),
    maxOutputTokens: Math.min(config.answering.maxOutputTokens, p.maxOutputTokens),
  };
}

export type ModeDecision = {
  requested: AnswerMode;
  mode: AnswerMode;
  /** Why the effective mode differs from the requested one. */
  reason: string | null;
  provider: string | null;
  model: string | null;
};

/**
 * Decides, server-side, which answer strategy a request gets. The client can
 * only ask (playground preview); plan, configuration, provider availability
 * and budget decide.
 */
export function decideAnswerMode(input: {
  plan: Plan;
  config: TenantConfig;
  requested?: AnswerMode;
  availableProviders: { id: string; defaultModel: string }[];
  tokensUsedThisMonth: number;
}): ModeDecision {
  const requested = input.requested ?? input.config.answering.mode;
  const base = { requested, provider: null, model: null };
  if (requested === "extractive") return { ...base, mode: "extractive", reason: null };

  if (!PLANS[input.plan].answerModes.includes("llm")) {
    return { ...base, mode: "extractive", reason: "AI answers are part of the paid plan." };
  }
  const providerId = input.config.answering.llmProvider ?? input.availableProviders[0]?.id ?? null;
  const provider = input.availableProviders.find((p) => p.id === providerId);
  if (!provider) {
    return {
      ...base,
      mode: "extractive",
      reason: providerId ? `LLM provider "${providerId}" is not configured on the server.` : "No LLM provider is configured on the server.",
    };
  }
  const limits = effectiveLimits(input.plan, input.config);
  if (input.tokensUsedThisMonth >= limits.monthlyTokenLimit) {
    return { ...base, mode: "extractive", reason: "The monthly AI token limit has been reached." };
  }
  return { requested, mode: "llm", reason: null, provider: provider.id, model: input.config.answering.llmModel ?? provider.defaultModel };
}
