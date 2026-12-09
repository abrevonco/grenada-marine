/**
 * Small, dependency-free text helpers shared by chunking, follow-up
 * detection and extractive answering. English only for now.
 */

const STOPWORDS = new Set(
  (
    "a an and are as at be been but by can could do does did for from had has have how i if in into is it its " +
    "me my of on or our out so than that the their them then there these they this those to too up us was we " +
    "were what when where which who whom why will with would you your yours about any also am just please tell " +
    "know get much many"
  ).split(" "),
);

/** Light suffix stripping, enough to match "hauling"/"hauled"/"hauls" with "haul". */
export function stem(word: string): string {
  let w = word.toLowerCase().replace(/'s$/, "");
  if (w.length <= 3) return w;
  if (w.endsWith("ies") && w.length > 4) return w.slice(0, -3) + "y";
  if (w.endsWith("sses")) return w.slice(0, -2);
  if (w.endsWith("ing") && w.length > 5) w = w.slice(0, -3);
  else if (w.endsWith("ed") && w.length > 4) w = w.slice(0, -2);
  else if (w.endsWith("es") && /(x|ch|sh|ss)es$/.test(w)) w = w.slice(0, -2);
  else if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) w = w.slice(0, -1);
  // "hauling" -> "haul", "stopping" -> "stop"
  if (/([b-df-hj-np-tv-z])\1$/.test(w) && !/(ll|ss|zz)$/.test(w)) w = w.slice(0, -1);
  return w;
}

/** Lower-cased words; hyphenated words also yield their joined form ("wi-fi" → "wi", "fi", "wifi"). */
export function words(text: string): string[] {
  const out: string[] = [];
  for (const token of text.toLowerCase().match(/[a-z0-9]+(?:'[a-z]+)?(?:-[a-z0-9]+)*/g) ?? []) {
    const parts = token.split("-");
    out.push(...parts);
    if (parts.length > 1) out.push(parts.join(""));
  }
  return out;
}

/** Content-bearing stems of a text. */
export function keyTerms(text: string): string[] {
  return words(text)
    .filter((w) => !STOPWORDS.has(w) && (w.length > 1 || /\d/.test(w)))
    .map(stem);
}

export type SentenceUnit = { text: string; startsLine: boolean };

/**
 * Terminal punctuation followed by a capital, digit or quote — except after
 * common abbreviations, so "transport to St. George's" stays one sentence.
 */
const SENTENCE_BREAK =
  /(?<!\b(?:St|Mt|Mr|Mrs|Ms|Dr|No|Nos|Ltd|Inc|Co|approx|vs|etc|e\.g|i\.e|W\.I)\.)(?<=[.!?])\s+(?=["'“(A-Z0-9])/;

/**
 * Splits text into sentence-like units. Line breaks always split (lists and
 * tables are written one item per line); within a line, split after
 * terminal punctuation followed by a capital, digit or quote.
 */
export function sentenceUnits(text: string): SentenceUnit[] {
  return text.split(/\n+/).flatMap((line) =>
    line
      .split(SENTENCE_BREAK)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s, i) => ({ text: s, startsLine: i === 0 })),
  );
}

export function splitSentences(text: string): string[] {
  return sentenceUnits(text).map((u) => u.text);
}

/** Inverse of `sentenceUnits` for a contiguous run of units. */
export function joinUnits(units: SentenceUnit[]): string {
  return units.map((u, i) => (i === 0 ? u.text : (u.startsLine ? "\n" : " ") + u.text)).join("");
}
