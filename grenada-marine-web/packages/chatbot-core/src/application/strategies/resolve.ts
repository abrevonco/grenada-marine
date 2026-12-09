import type { AnswerMode, Plan } from "@abrevon/chatbot-contracts";
import type { AnswerStrategy } from "../../domain/types";

export type StrategyRegistry = Partial<Record<AnswerMode, AnswerStrategy>>;

/**
 * Server-side choice of answer strategy. The tenant's configured mode only
 * counts if the plan entitles it and a provider is registered; otherwise
 * the free extractive strategy answers. Clients cannot select a strategy.
 */
export function resolveStrategy(
  plan: Plan,
  configured: AnswerMode,
  registry: StrategyRegistry & { extractive: AnswerStrategy },
): AnswerStrategy {
  const entitled: AnswerMode = plan === "paid" ? configured : "extractive";
  return registry[entitled] ?? registry.extractive;
}
