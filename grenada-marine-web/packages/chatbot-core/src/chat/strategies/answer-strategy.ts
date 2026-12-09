import type { AnswerMode, Confidence, TenantConfig } from "@abrevon/chatbot-contracts";
import type { LLMProvider } from "../../domain/ports";
import type { ConversationTurn, RetrievedPassage, SourceRef, TokenUsage, UnansweredReason } from "../../domain/types";
import type { RetrievalResult } from "../../retrieval/retrieval-service";

export type AnswerContext = {
  tenantName: string;
  question: string;
  retrieval: RetrievalResult;
  /** Earlier turns of this conversation, oldest first. */
  history: ConversationTurn[];
  config: TenantConfig;
  llm?: { provider: LLMProvider; model: string; maxOutputTokens: number };
  signal?: AbortSignal;
};

export type AnswerResult = {
  content: string;
  answered: boolean;
  confidence: Confidence;
  sources: SourceRef[];
  usage: TokenUsage | null;
  unansweredReason: UnansweredReason | null;
};

/**
 * The single point of difference between the Free and Paid tiers. Both receive
 * the same retrieval result; neither may state anything the passages do not
 * support.
 */
export interface AnswerStrategy {
  readonly mode: AnswerMode;
  answer(ctx: AnswerContext): Promise<AnswerResult>;
}

export function excerpt(text: string, max = 220): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.lastIndexOf(" ", max);
  return `${t.slice(0, cut > max * 0.6 ? cut : max)}…`;
}

export function toSource(p: RetrievedPassage, text = p.content): SourceRef {
  return { entryId: p.entryId, title: p.title, url: p.url, category: p.category, excerpt: excerpt(text) };
}

/** One source per entry, in order of first appearance. */
export function uniqueSources(sources: SourceRef[]): SourceRef[] {
  const seen = new Set<string>();
  return sources.filter((s) => (seen.has(s.entryId) ? false : (seen.add(s.entryId), true)));
}

export function fallbackAnswer(ctx: AnswerContext, reason: UnansweredReason): AnswerResult {
  return {
    content: ctx.config.assistant.fallbackMessage,
    answered: false,
    confidence: "none",
    sources: [],
    usage: null,
    unansweredReason: reason,
  };
}

/** Why retrieval came back empty: nothing similar at all, or only weak matches. */
export const emptyReason = (r: RetrievalResult): UnansweredReason =>
  r.candidates.some((c) => c.score >= r.thresholds.minSimilarity * 0.75) ? "low_confidence" : "no_match";
