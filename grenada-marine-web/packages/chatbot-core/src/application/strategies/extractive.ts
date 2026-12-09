import type { Citation, TenantConfig } from "@abrevon/chatbot-contracts";
import type { AnswerInput, AnswerResult, AnswerStrategy, RetrievedPassage } from "../../domain/types";
import { joinUnits, keyTerms, sentenceUnits } from "../text";

const MAX_EXCERPT_CHARS = 450;
const MAX_RELATED = 3;
const MAX_SUGGESTIONS = 3;

/**
 * Free tier. Answers only with text copied verbatim from the tenant's
 * knowledge, always attributed. Never paraphrases, never guesses: when the
 * retrieval is not confident it says so and points to a human.
 */
export class ExtractiveAnswerStrategy implements AnswerStrategy {
  readonly mode = "extractive" as const;

  async answer({ searchQuery, passages, confident, config }: AnswerInput): Promise<AnswerResult> {
    // Excerpts and Q&A matching use what was searched, so a follow-up such as
    // "and for a catamaran?" is read together with the question it follows.
    const question = searchQuery;
    // A Q&A answer is a reply to one specific question; it only counts when the
    // visitor asked that question, not merely something with similar words.
    const qualifying = passages.filter((p) => qualifies(p, config) && (p.kind !== "qa" || qaMatches(question, p)));
    if (!confident || qualifying.length === 0) {
      return {
        text: fallbackText(config),
        citations: [],
        related: distinctEntries(passages).slice(0, MAX_RELATED).map(citation),
        confident: false,
        suggestions: suggestions(question, passages, [], config),
      };
    }

    let used: RetrievedPassage[];
    let text: string;

    if (qualifying[0].kind === "qa" && qualifying[0].qaAnswer) {
      // A curated answer to a matching question beats any excerpt.
      used = [qualifying[0]];
      text = qualifying[0].qaAnswer;
    } else {
      // Among confident passages, quote the one whose best excerpt matches the
      // question most closely (retrieval order breaks ties): an entry's chunks
      // can rank close together while only one holds the specific line asked for.
      const ranked = qualifying
        .filter((p) => p.kind !== "qa")
        .map((p, order) => {
          const window = bestWindow(question, p.text);
          return { p, order, window, score: window.score + headingMatches(question, p.heading) };
        })
        .sort((a, b) => b.score - a.score || a.order - b.order);
      const [first, ...rest] = ranked;
      used = [first.p];
      text = `From **${first.p.title}**:\n\n${first.window.text}`;
      // A second source is quoted only when it matches the question at least as
      // well, with at least two matches in the quoted text itself.
      const second = rest.find((r) => r.p.entryId !== first.p.entryId);
      if (second && second.window.score >= 2 && second.score >= first.score) {
        used.push(second.p);
        text += `\n\nFrom **${second.p.title}**:\n\n${second.window.text}`;
      }
    }

    const usedEntries = new Set(used.map((p) => p.entryId));
    return {
      text,
      citations: used.map(citation),
      related: distinctEntries(passages.filter((p) => !usedEntries.has(p.entryId)))
        .slice(0, MAX_RELATED)
        .map(citation),
      confident: true,
      suggestions: suggestions(question, passages, used, config),
    };
  }
}

/** Similarity at which a Q&A question is taken as the same question regardless of wording. */
const QA_SAME_QUESTION_SIMILARITY = 0.85;
/** Otherwise, share of the visitor's key terms the stored question must contain. */
const QA_MIN_TERM_OVERLAP = 0.5;

/**
 * Whether a Q&A entry answers the visitor's question. Embeddings alone blur
 * "do you work on my boat?" (the yard's services) with "can I work on my
 * boat?" (the DIY policy), so a Q&A also needs half the question's key terms
 * in its stored question, unless the two are near-identical. The answer's
 * words don't count: they are too broad ("boats", "work"). To catch other
 * wordings, a stored question can list them ("Office hours? When are you open?").
 */
function qaMatches(question: string, p: RetrievedPassage): boolean {
  if (p.similarity >= QA_SAME_QUESTION_SIMILARITY) return true;
  const asked = new Set(keyTerms(question));
  if (asked.size === 0 || !p.qaQuestion) return false;
  const stored = new Set(keyTerms(p.qaQuestion));
  const shared = [...asked].filter((t) => stored.has(t)).length;
  return shared / asked.size >= QA_MIN_TERM_OVERLAP;
}

function qualifies(p: RetrievedPassage, config: TenantConfig): boolean {
  return p.similarity >= config.minScore || (p.textMatch && p.similarity >= config.floorScore);
}

export function fallbackText(config: Pick<TenantConfig, "fallbackMessage" | "contactEmail" | "contactPhone">): string {
  const contacts = [config.contactEmail, config.contactPhone].filter(Boolean);
  if (contacts.length === 0) return config.fallbackMessage;
  return `${config.fallbackMessage} You can reach the team at ${contacts.join(" or ")}.`;
}

/** Weight of a question number falling inside a range the text states ("52 ft" in "50 – 54 ft"). */
const NUMBER_IN_RANGE_WEIGHT = 2;

/** Question terms in a passage heading: the heading says what the passage is about. */
function headingMatches(question: string, heading: string): number {
  const terms = new Set(keyTerms(question));
  return new Set(keyTerms(heading).filter((t) => terms.has(t))).size;
}

export function excerpt(question: string, text: string): string {
  return bestWindow(question, text).text;
}

/**
 * Best contiguous run of sentences within one line (at most
 * MAX_EXCERPT_CHARS), scored by the question's key terms it contains plus
 * question numbers that fall in a range it states. Ties go to the earliest
 * (then shortest) run, since texts lead with essentials. With no match at
 * all, the passage opening is used (score 0).
 */
function bestWindow(question: string, text: string): { text: string; score: number } {
  const units = sentenceUnits(text);
  const sentences = units.map((u) => u.text);
  const terms = new Set(keyTerms(question));
  const numbers = questionNumbers(question);
  const sentenceHits = sentences.map((s) => {
    const hits = new Map<string, number>();
    for (const t of keyTerms(s)) if (terms.has(t)) hits.set(t, 1);
    for (const { n, unit } of numbers) if (inStatedRange(n, s, unit)) hits.set(`#${n}`, NUMBER_IN_RANGE_WEIGHT);
    return hits;
  });

  let best = { start: 0, end: 0, score: 0 };
  for (let start = 0; start < sentences.length; start++) {
    const covered = new Map<string, number>();
    let length = 0;
    for (let end = start; end < sentences.length; end++) {
      length += sentences[end].length + 1;
      // Windows stay within one line: lines are list items or paragraphs, and
      // gluing on a neighbouring rate row for one extra word misleads.
      if (end > start && (length > MAX_EXCERPT_CHARS || units[end].startsLine)) break;
      for (const [key, weight] of sentenceHits[end]) covered.set(key, weight);
      const score = [...covered.values()].reduce((a, b) => a + b, 0);
      if (score > best.score) {
        best = { start, end, score };
      }
    }
  }

  if (best.score === 0) {
    let end = 0;
    let length = sentences[0]?.length ?? 0;
    while (end + 1 < sentences.length && length + sentences[end + 1].length + 1 <= MAX_EXCERPT_CHARS) {
      length += sentences[++end].length + 1;
    }
    return { text: joinUnits(units.slice(0, end + 1)), score: 0 };
  }
  return { text: joinUnits(units.slice(best.start, best.end + 1)), score: best.score };
}

/** Whether `n` lies in a range the sentence states: "50 – 54", "up to 35", "56 ft and above". */
export function inStatedRange(n: number, sentence: string, unit?: string): boolean {
  // With a unit on both sides they must agree: "40 ft" is in "36 – 45 ft", not "0 – 120 days".
  const sameUnit = (u: string | undefined) => !unit || !u || normalizeUnit(u) === unit;
  for (const m of sentence.matchAll(/(\d+(?:\.\d+)?)\s*(?:–|-|to)\s*(\d+(?:\.\d+)?)\s*([a-z']+)?/gi)) {
    if (n >= Number(m[1]) && n <= Number(m[2]) && sameUnit(m[3])) return true;
  }
  for (const m of sentence.matchAll(/up to (\d+(?:\.\d+)?)\s*([a-z']+)?/gi)) {
    if (n <= Number(m[1]) && sameUnit(m[2])) return true;
  }
  for (const m of sentence.matchAll(/(\d+(?:\.\d+)?)\s*([a-z]*)\s+and (?:above|over|up)\b/gi)) {
    if (n >= Number(m[1]) && sameUnit(m[2] || undefined)) return true;
  }
  return false;
}

const UNITS: Record<string, string> = {
  ft: "ft", feet: "ft", foot: "ft", "'": "ft",
  m: "m", metre: "m", metres: "m", meter: "m", meters: "m",
  day: "day", days: "day", month: "month", months: "month",
  ton: "ton", tons: "ton", tonne: "ton", tonnes: "ton",
  hour: "hour", hours: "hour", hr: "hour", hrs: "hour",
};

/** A known unit in canonical form, or a value that matches no unit. */
function normalizeUnit(word: string): string {
  return UNITS[word.toLowerCase()] ?? `?${word.toLowerCase()}`;
}

/** Numbers in the question with the unit that follows them, if any ("40 ft" → 40, "ft"). */
function questionNumbers(question: string): { n: number; unit?: string }[] {
  return [...question.matchAll(/(\d+(?:\.\d+)?)\s*(ft|feet|foot|'|m|metres?|meters?|days?|months?|tons?|tonnes?|hours?|hrs?)?\b/gi)].map(
    (m) => ({ n: Number(m[1]), unit: m[2] ? normalizeUnit(m[2]) : undefined }),
  );
}

function citation(p: RetrievedPassage): Citation {
  return {
    entryId: p.entryId,
    chunkId: p.chunkId,
    title: p.title,
    url: p.url,
    category: p.category,
    score: Math.round(p.similarity * 1000) / 1000,
  };
}

function distinctEntries(passages: RetrievedPassage[]): RetrievedPassage[] {
  const seen = new Set<string>();
  return passages.filter((p) => !seen.has(p.entryId) && seen.add(p.entryId));
}

function suggestions(
  question: string,
  passages: RetrievedPassage[],
  used: RetrievedPassage[],
  config: TenantConfig,
): string[] {
  const usedEntries = new Set(used.map((p) => p.entryId));
  const asked = question.trim().toLowerCase();
  const out: string[] = [];
  const add = (q: string | null) => {
    if (!q || out.length >= MAX_SUGGESTIONS) return;
    const key = q.trim().toLowerCase();
    if (key === asked || out.some((o) => o.toLowerCase() === key)) return;
    out.push(q.trim());
  };
  // The title is the Q&A's main wording; the stored question may list several.
  for (const p of passages) if (p.kind === "qa" && !usedEntries.has(p.entryId)) add(p.title);
  for (const q of config.suggestedQuestions) add(q);
  return out;
}
