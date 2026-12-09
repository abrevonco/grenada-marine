import type { RetrievedPassage } from "../../domain/types";
import { bestWindow, headingMatches, qaMatches } from "./excerpt";
import {
  emptyReason,
  fallbackAnswer,
  toSource,
  uniqueSources,
  type AnswerContext,
  type AnswerResult,
  type AnswerStrategy,
} from "./answer-strategy";

/**
 * Free tier: answers by quoting the best-matching passage, with its source.
 * Text is quoted, never rewritten.
 */
export class ExtractiveAnswerStrategy implements AnswerStrategy {
  readonly mode = "extractive" as const;

  async answer(ctx: AnswerContext): Promise<AnswerResult> {
    const { passages, confidence, thresholds, topicQuery: query } = ctx.retrieval;
    if (passages.length === 0) return fallbackAnswer(ctx, emptyReason(ctx.retrieval));

    // `query` is the question as asked, so a follow-up such as "and for a catamaran?"
    // is read together with the question it follows. A Q&A answer is a reply to
    // one specific question: it only counts when the visitor asked that question,
    // not merely something with similar words.
    const qualifying = passages.filter(
      (p) =>
        (p.similarity >= thresholds.confidentSimilarity || (p.textMatch && p.similarity >= thresholds.minSimilarity)) &&
        (p.kind !== "faq" || qaMatches(query, p)),
    );

    // Precision over recall: a weak match is not stated as an answer. The visitor
    // gets the fallback plus links to the closest pages instead.
    if (confidence !== "high" || qualifying.length === 0) {
      const closest = uniqueSources(passages.slice(0, 3).map((p) => toSource(p)));
      return { ...fallbackAnswer(ctx, "low_confidence"), sources: closest };
    }

    let top: RetrievedPassage;
    let body: string;
    if (qualifying[0].kind === "faq") {
      // A curated answer to a matching question beats any excerpt.
      top = qualifying[0];
      body = top.content;
    } else {
      // Quote the passage whose best excerpt matches the question most closely
      // (retrieval order breaks ties): an entry's chunks can rank close together
      // while only one holds the specific line asked for.
      const [first] = qualifying
        .filter((p) => p.kind !== "faq")
        .map((p, order) => {
          const window = bestWindow(query, p.content);
          return { p, order, window, score: window.score + headingMatches(query, `${p.title} ${p.heading ?? ""}`) };
        })
        .sort((a, b) => b.score - a.score || a.order - b.order);
      top = first.p;
      body = first.window.text;
    }

    const related = passages.filter((p) => p.entryId !== top.entryId);
    return {
      content: body,
      answered: true,
      confidence: "high",
      sources: uniqueSources([toSource(top, body), ...related.slice(0, 2).map((p) => toSource(p))]),
      usage: null,
      unansweredReason: null,
    };
  }
}
