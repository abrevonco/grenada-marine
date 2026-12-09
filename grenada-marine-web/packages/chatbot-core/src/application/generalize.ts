import { keyTerms } from "./text";

const GENERIC_NAME = "boat";

type Token = { text: string; core: string; trailing: string };

/**
 * Words of a question worth checking against the tenant's vocabulary:
 * capitalised names (not the first word) and the question's key terms.
 */
export function vocabularyCandidates(question: string): string[] {
  const names = tokens(question)
    .filter((t, i) => isNameLike(t, i))
    .map((t) => t.core.toLowerCase());
  return [...new Set([...names, ...keyTermWords(question)])];
}

/**
 * Replaces names the tenant's knowledge never mentions (a boat make or
 * model such as "Beneteau", "Leopard 45", "Hallberg-Rassy") with a generic
 * noun, so "Can you service my Beneteau?" can be searched as "Can you
 * service my boat?". Names the knowledge does mention (e.g. "Volvo Penta")
 * are kept.
 *
 * Returns null when nothing was replaced, or when nothing else in the
 * question is part of the tenant's vocabulary either — "Who won the World
 * Cup?" must not become a question about boats.
 */
export function generalizeUnknownNames(question: string, known: Set<string>): string | null {
  const list = tokens(question);
  const out: string[] = [];
  let replaced = false;
  let inRun = false;

  // Plain (non-name) words, to check the question is otherwise about the business.
  const plainWords: string[] = [];

  list.forEach((token, i) => {
    if (!isNameLike(token, i)) plainWords.push(token.core);
    const unknownName = isNameLike(token, i) && !known.has(token.core.toLowerCase());
    const modelNumber = inRun && /^\d+[a-z]*$/i.test(token.core);
    if (unknownName || modelNumber) {
      if (!inRun) out.push(GENERIC_NAME);
      // Keep punctuation that ends the run ("Beneteau?" → "boat?").
      if (token.trailing) out[out.length - 1] += token.trailing;
      inRun = !token.trailing;
      replaced = true;
      return;
    }
    inRun = false;
    out.push(token.text);
  });

  if (!replaced) return null;
  const generic = out.join(" ").replace(new RegExp(`\\b${GENERIC_NAME} ${GENERIC_NAME}\\b`, "g"), GENERIC_NAME);
  // A known *name* ("World", from "Island Water World") is not enough.
  const otherKnown = keyTermWords(plainWords.join(" ")).some((w) => known.has(w));
  return otherKnown ? generic : null;
}

function tokens(question: string): Token[] {
  return question
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((text) => {
      const match = /^(.*?)([?!.,;:]*)$/.exec(text)!;
      return { text, core: match[1], trailing: match[2] };
    });
}

/** A capitalised word that is not the question's first word, nor "I". */
function isNameLike(token: Token, index: number): boolean {
  return index > 0 && token.core !== "I" && /^[A-Z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)*$/.test(token.core);
}

/** Lower-cased words of the question that carry meaning (stopwords dropped, unstemmed). */
function keyTermWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9'-]+/)
    .filter((w) => w && keyTerms(w).length > 0);
}
