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

  async answer({ question, passages, confident, config }: AnswerInput): Promise<AnswerResult> {
    const qualifying = passages.filter((p) => qualifies(p, config));
    if (!confident || qualifying.length === 0) {
      return {
        text: fallbackText(config),
        citations: [],
        related: distinctEntries(passages).slice(0, MAX_RELATED).map(citation),
        confident: false,
        suggestions: suggestions(question, passages, [], config),
      };
    }

    const primary = qualifying[0];
    const used: RetrievedPassage[] = [primary];
    let text: string;

    if (primary.kind === "qa" && primary.qaAnswer) {
      text = primary.qaAnswer;
    } else {
      text = `From **${primary.title}**:\n\n${excerpt(question, primary.text)}`;
      const secondary = qualifying.find((p) => p.entryId !== primary.entryId && p.kind !== "qa");
      if (secondary && overlap(question, secondary.text) > 0) {
        used.push(secondary);
        text += `\n\nFrom **${secondary.title}**:\n\n${excerpt(question, secondary.text)}`;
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

function qualifies(p: RetrievedPassage, config: TenantConfig): boolean {
  return p.similarity >= config.minScore || (p.textMatch && p.similarity >= config.floorScore);
}

export function fallbackText(config: Pick<TenantConfig, "fallbackMessage" | "contactEmail" | "contactPhone">): string {
  const contacts = [config.contactEmail, config.contactPhone].filter(Boolean);
  if (contacts.length === 0) return config.fallbackMessage;
  return `${config.fallbackMessage} You can reach the team at ${contacts.join(" or ")}.`;
}

/**
 * Best contiguous run of sentences (at most MAX_EXCERPT_CHARS) by coverage
 * of the question's key terms. Ties go to the shorter, then earlier run.
 * With no overlap at all, the passage opening is used.
 */
export function excerpt(question: string, text: string): string {
  const units = sentenceUnits(text);
  const sentences = units.map((u) => u.text);
  const terms = new Set(keyTerms(question));
  const sentenceTerms = sentences.map((s) => new Set(keyTerms(s)));

  let best = { start: 0, end: 0, coverage: -1, length: Infinity };
  for (let start = 0; start < sentences.length; start++) {
    const covered = new Set<string>();
    let length = 0;
    for (let end = start; end < sentences.length; end++) {
      length += sentences[end].length + 1;
      if (end > start && length > MAX_EXCERPT_CHARS) break;
      for (const t of sentenceTerms[end]) if (terms.has(t)) covered.add(t);
      if (covered.size > best.coverage || (covered.size === best.coverage && length < best.length)) {
        best = { start, end, coverage: covered.size, length };
      }
    }
  }

  if (best.coverage <= 0) {
    let end = 0;
    let length = sentences[0]?.length ?? 0;
    while (end + 1 < sentences.length && length + sentences[end + 1].length + 1 <= MAX_EXCERPT_CHARS) {
      length += sentences[++end].length + 1;
    }
    return joinUnits(units.slice(0, end + 1));
  }
  return joinUnits(units.slice(best.start, best.end + 1));
}

function overlap(question: string, text: string): number {
  const terms = new Set(keyTerms(question));
  return keyTerms(text).filter((t) => terms.has(t)).length;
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
  for (const p of passages) if (p.kind === "qa" && !usedEntries.has(p.entryId)) add(p.qaQuestion);
  for (const q of config.suggestedQuestions) add(q);
  return out;
}
