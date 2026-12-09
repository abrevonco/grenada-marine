import type { ConversationTurn } from "../domain/types";
import { words } from "./text";

const ANAPHORA =
  /^(it|its|it's|that|this|those|these|they|them|their|there|and|also|what about|how about|same|ok so|so)\b|\b(it|that|this|them|those|these)\??$/i;

/**
 * Search queries to try for a question, best guess first, without an LLM.
 *
 * - Referential follow-ups ("how much is it?", "and for catamarans?") are
 *   searched together with the previous user question.
 * - Short questions that might be follow-ups ("for a catamaran?") are tried
 *   both on their own and combined; the retriever keeps the stronger result,
 *   so a short standalone question ("office hours?") is not dragged back to
 *   the previous topic.
 */
export function searchQueryCandidates(question: string, history: ConversationTurn[]): string[] {
  const current = question.trim();
  const previous = [...history].reverse().find((t) => t.role === "user")?.content.trim();
  if (!previous) return [current];
  const combined = `${previous} ${current}`;
  if (ANAPHORA.test(current)) return [combined];
  if (words(current).length < 6) return [current, combined];
  return [current];
}
