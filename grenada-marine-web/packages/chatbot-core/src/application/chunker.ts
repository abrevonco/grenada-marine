import { splitSentences } from "./text";

export type Chunk = { ord: number; heading: string; text: string };

export type ChunkOptions = {
  /** Target maximum characters per chunk. */
  maxChars?: number;
  /** Characters of trailing context carried into the next chunk. */
  overlapChars?: number;
};

type Section = { heading: string; body: string };

/**
 * Splits an entry into retrieval chunks. Markdown headings (`#`, `##`, …)
 * start a new section and are carried as the chunk heading together with
 * the entry title, so every chunk stays self-describing. Paragraphs are
 * packed up to `maxChars`; oversized paragraphs are split on sentences.
 * Consecutive chunks of a section share up to `overlapChars` of text.
 */
export function chunkEntry(title: string, content: string, options: ChunkOptions = {}): Chunk[] {
  const maxChars = options.maxChars ?? 800;
  const overlapChars = options.overlapChars ?? 120;
  const chunks: Chunk[] = [];

  for (const section of sections(content)) {
    const heading = section.heading ? `${title} — ${section.heading}` : title;
    const units = section.body
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .flatMap((p) => (p.length > maxChars ? splitLong(p, maxChars) : [p]));

    let current = "";
    for (const unit of units) {
      if (current && current.length + unit.length + 2 > maxChars) {
        chunks.push({ ord: chunks.length, heading, text: current });
        current = tail(current, overlapChars);
      }
      current = current ? `${current}\n\n${unit}` : unit;
    }
    if (current) chunks.push({ ord: chunks.length, heading, text: current });
  }

  return chunks;
}

function sections(content: string): Section[] {
  const result: Section[] = [];
  let heading = "";
  let lines: string[] = [];
  const flush = () => {
    const body = lines.join("\n").trim();
    if (body) result.push({ heading, body });
    lines = [];
  };
  for (const line of content.replace(/\r\n/g, "\n").split("\n")) {
    const match = /^#{1,6}\s+(.*)$/.exec(line.trim());
    if (match) {
      flush();
      heading = match[1].trim();
    } else {
      lines.push(line);
    }
  }
  flush();
  return result;
}

/** Packs sentences of an oversized paragraph into pieces of at most `maxChars` (one sentence may exceed it). */
function splitLong(paragraph: string, maxChars: number): string[] {
  const pieces: string[] = [];
  let current = "";
  for (const sentence of splitSentences(paragraph)) {
    if (current && current.length + sentence.length + 1 > maxChars) {
      pieces.push(current);
      current = "";
    }
    current = current ? `${current} ${sentence}` : sentence;
  }
  if (current) pieces.push(current);
  return pieces;
}

/** Last whole sentences of `text` fitting in `maxChars`, or "" when none fit. */
function tail(text: string, maxChars: number): string {
  if (maxChars <= 0) return "";
  const sentences = splitSentences(text);
  let out = "";
  for (let i = sentences.length - 1; i >= 0; i--) {
    const next = out ? `${sentences[i]} ${out}` : sentences[i];
    if (next.length > maxChars) break;
    out = next;
  }
  return out;
}
