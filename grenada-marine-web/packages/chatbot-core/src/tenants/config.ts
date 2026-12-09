import { TenantConfig, type UpdateTenantConfigRequest } from "@abrevon/chatbot-contracts";

export const DEFAULT_TENANT_CONFIG: TenantConfig = {
  assistant: {
    name: "Assistant",
    greeting: "Hello. Ask me about our services, facilities, prices or how to book, and I'll point you to the answer.",
    inputPlaceholder: "Ask a question…",
    suggestedQuestions: [],
    fallbackMessage:
      "I couldn't find that in our published information, so I don't want to guess. Please contact the office and the team will help.",
    disclaimer: "Answers come from our published information. Please confirm prices and availability with the office.",
  },
  answering: {
    mode: "extractive",
    llmProvider: null,
    llmModel: null,
    maxOutputTokens: 600,
    temperature: 0.2,
    instructions: "",
  },
  retrieval: { topK: 5, minSimilarity: null, confidentSimilarity: null },
  limits: { monthlyMessageLimit: null, monthlyTokenLimit: null },
  allowedOrigins: [],
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Reads stored configuration leniently: unknown keys are dropped and invalid or
 * missing sections fall back to defaults, so a config written by an older
 * version never breaks a tenant.
 */
export function normalizeConfig(raw: unknown): TenantConfig {
  const stored = isObject(raw) ? raw : {};
  const merged: Record<string, unknown> = {};
  for (const [section, defaults] of Object.entries(DEFAULT_TENANT_CONFIG)) {
    const value = stored[section];
    if (Array.isArray(defaults)) {
      merged[section] = Array.isArray(value) ? value : defaults;
    } else {
      merged[section] = { ...defaults, ...(isObject(value) ? value : {}) };
    }
  }
  const parsed = TenantConfig.safeParse(merged);
  if (parsed.success) return parsed.data;
  // Repair section by section.
  const repaired = { ...DEFAULT_TENANT_CONFIG } as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_TENANT_CONFIG) as (keyof TenantConfig)[]) {
    const ok = TenantConfig.shape[key].safeParse(merged[key]);
    if (ok.success) repaired[key] = ok.data;
  }
  return repaired as TenantConfig;
}

export function mergeConfig(current: TenantConfig, patch: UpdateTenantConfigRequest): TenantConfig {
  return TenantConfig.parse({
    assistant: { ...current.assistant, ...patch.assistant },
    answering: { ...current.answering, ...patch.answering },
    retrieval: { ...current.retrieval, ...patch.retrieval },
    limits: { ...current.limits, ...patch.limits },
    allowedOrigins: patch.allowedOrigins ?? current.allowedOrigins,
  });
}
