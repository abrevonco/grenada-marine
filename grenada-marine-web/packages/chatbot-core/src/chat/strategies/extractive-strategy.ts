import { splitSentences } from "../../knowledge/processing/chunking";
import { contentTokens } from "../../infrastructure/embeddings/providers";
import type { RetrievedPassage } from "../../domain/types";
import {
  emptyReason,
  fallbackAnswer,
  toSource,
  uniqueSources,
  type AnswerContext,
  type AnswerResult,
  type AnswerStrategy,
} from "./answer-strategy";

const TARGET_CHARS = 520;

/**
 * Picks the most relevant part of a passage: the sentences (or list lines)
 * that share the most terms with the question, plus neighbours for context,
 * kept in their original order. Text is quoted, never rewritten.
 */
export function selectExcerpt(passage: string, question: string, target = TARGET_CHARS): string {
  const text = passage.trim();
  if (text.length <= target) return text;

  const isList = text.split("\n").filter((l) => /^\s*(?:[-•*]|\d+[.)])\s+/.test(l)).length >= 2;
  const units = isList ? text.split("\n").map((l) => l.trim()).filter(Boolean) : text.split(/\n\s*\n/).flatMap((p) => splitSentences(p));
  if (units.length <= 1) return text.slice(0, target).replace(/\s+\S*$/, "") + "…";

  const q = new Set(contentTokens(question));
  const scores = units.map((u) => {
    const tokens = contentTokens(u);
    return tokens.length ? tokens.filter((t) => q.has(t)).length + tokens.filter((t) => q.has(t)).length / tokens.length : 0;
  });
  let best = 0;
  scores.forEach((s, i) => s > scores[best] && (best = i));

  const chosen = new Set([best]);
  let length = units[best].length;
  // Grow around the best unit, preferring the higher-scoring neighbour.
  for (let lo = best - 1, hi = best + 1; lo >= 0 || hi < units.length; ) {
    const pickHi = hi < units.length && (lo < 0 || scores[hi] >= scores[lo] || hi === best + 1);
    const i = pickHi ? hi++ : lo--;
    if (length + units[i].length > target) break;
    chosen.add(i);
    length += units[i].length + 1;
  }
  const idx = [...chosen].sort((a, b) => a - b);
  const joined = idx.map((i) => units[i]).join(isList ? "\n" : " ");
  const prefix = idx[0] > 0 ? "… " : "";
  const suffix = idx[idx.length - 1] < units.length - 1 ? " …" : "";
  return `${prefix}${joined}${suffix}`;
}

/** Free tier: answers by quoting the best passage, with its source. */
export class ExtractiveAnswerStrategy implements AnswerStrategy {
  readonly mode = "extractive" as const;

  async answer(ctx: AnswerContext): Promise<AnswerResult> {
    const { passages, confidence } = ctx.retrieval;
    if (passages.length === 0) return fallbackAnswer(ctx, emptyReason(ctx.retrieval));

    const top = passages[0];
    const body = top.kind === "faq" ? top.content : selectExcerpt(top.content, ctx.question);
    const related = passages.slice(1).filter((p: RetrievedPassage) => p.entryId !== top.entryId);

    const content =
      confidence === "high"
        ? body
        : `I'm not certain this answers your question, but this is the closest information I found:\n\n${body}`;

    return {
      content,
      answered: true,
      confidence,
      sources: uniqueSources([toSource(top, body), ...related.slice(0, 2).map((p) => toSource(p))]),
      usage: null,
      unansweredReason: null,
    };
  }
}
