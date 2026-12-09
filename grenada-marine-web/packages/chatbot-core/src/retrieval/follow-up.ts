import type { ConversationTurn } from "../domain/types";

/**
 * Signals that a question leans on the previous one: opening with a
 * connective ("and…", "what about…", "for a catamaran?") or ending on a
 * pronoun ("how much is it?", "can you do that?").
 */
const REFERS_BACK =
  /^(and|also|so|then|ok so|what about|how about|same for|same|it|its|it's|that|this|those|these|they|them|their)\b|\b(it|that|this|them|those|these|one)\s*[?.!]*$/i;
/** "for a catamaran?" refers back; "For how long can I store my boat?" does not. */
const ELLIPTICAL = /^(for|with|without)\b/i;
const MAX_ELLIPTICAL_WORDS = 5;

/**
 * Search queries to try for a question, without an LLM.
 *
 * A follow-up that refers back to the previous question ("and for a
 * catamaran?", "how much is it?") is searched together with it. Every other
 * question is searched on its own, however short: "Where is the marina?"
 * after a question about dogs is a new topic, not a follow-up.
 */
export function searchQueryCandidates(question: string, history: ConversationTurn[]): string[] {
  const current = question.trim();
  const previous = previousTopic(history);
  const refersBack =
    REFERS_BACK.test(current) ||
    (ELLIPTICAL.test(current) && current.split(/\s+/).length <= MAX_ELLIPTICAL_WORDS);
  return previous && refersBack ? [`${previous} ${current}`] : [current];
}

/** Longest topic carried into a follow-up, so long chains don't grow without bound. */
const MAX_TOPIC_CHARS = 300;

/**
 * What the previous turn was about: what it actually searched (so a chain
 * like "haul-out for 40 ft?" → "and a catamaran?" → "what about storage?"
 * keeps the whole topic), or the last user message when that isn't known.
 */
function previousTopic(history: ConversationTurn[]): string | undefined {
  const last = [...history].reverse();
  const topic =
    last.find((t) => t.role === "assistant" && t.searchQuery)?.searchQuery ??
    last.find((t) => t.role === "user")?.content;
  return topic?.trim().slice(-MAX_TOPIC_CHARS);
}
