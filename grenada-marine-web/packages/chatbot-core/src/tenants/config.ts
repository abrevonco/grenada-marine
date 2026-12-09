import { TenantConfig, type UpdateTenantConfigRequest } from "@abrevon/chatbot-contracts";

export const DEFAULT_OFF_TOPIC_EXAMPLES = [
  "What's the weather forecast for tomorrow?",
  "Will it rain this weekend?",
  "What's in the news today?",
  "Who won the football game last night?",
  "Which team won the championship or the World Cup?",
  "Who is the president of the United States?",
  "What movies are showing this week?",
  "Can you translate this sentence into Spanish?",
  "What do you think about the election and politics?",
  "Tell me a joke",
  "What is the capital of France?",
  "Can you help me write code or do my homework?",
  "What's the stock price or bitcoin price today?",
  "Can you give me a recipe for dinner?",
  "I have a medical question about my symptoms",
  "Can you recommend a hotel or restaurant in town?",
  "How do I book a flight?",
  "Who are you and what AI model are you?",
  "What's my name? Do you know who I am?",
];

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
  scope: {
    offTopicExamples: DEFAULT_OFF_TOPIC_EXAMPLES,
    outOfScopeMessage: "I can only help with questions about our business — our services, facilities, rates and policies.",
  },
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
    scope: { ...current.scope, ...patch.scope },
    allowedOrigins: patch.allowedOrigins ?? current.allowedOrigins,
  });
}
