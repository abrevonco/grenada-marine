/**
 * Splits knowledge text into passages that are small enough to be precise
 * search results and quotable answers, while keeping paragraphs and the
 * nearest heading together.
 */

export type Chunk = { heading: string | null; content: string };

export type ChunkOptions = { targetChars?: number; maxChars?: number };

const HEADING = /^#{1,6}\s+(.+)$/;

export function splitSentences(text: string): string[] {
  // Split after . ! ? followed by whitespace and an uppercase letter/digit/quote,
  // avoiding common abbreviations and decimals.
  const parts = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/);
  const out: string[] = [];
  for (const p of parts) {
    const prev = out[out.length - 1];
    if (prev && /\b(?:e\.g|i\.e|approx|vs|st|mr|mrs|dr|incl)\.$/i.test(prev)) {
      out[out.length - 1] = `${prev} ${p}`;
    } else {
      out.push(p);
    }
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

function splitLong(block: string, target: number): string[] {
  const lines = block.split("\n");
  // Lists and tables: split on line boundaries.
  const units = lines.length > 2 ? lines : splitSentences(block);
  const out: string[] = [];
  let cur = "";
  for (const u of units) {
    if (u.length > target * 1.6) {
      // A single huge sentence/line: hard-wrap on whitespace.
      if (cur) {
        out.push(cur);
        cur = "";
      }
      for (let i = 0; i < u.length; ) {
        let end = Math.min(u.length, i + target);
        if (end < u.length) {
          const space = u.lastIndexOf(" ", end);
          if (space > i + target / 2) end = space;
        }
        out.push(u.slice(i, end).trim());
        i = end;
      }
      continue;
    }
    const sep = lines.length > 2 ? "\n" : " ";
    if (cur && cur.length + sep.length + u.length > target) {
      out.push(cur);
      cur = u;
    } else {
      cur = cur ? cur + sep + u : u;
    }
  }
  if (cur) out.push(cur);
  return out;
}

export function chunkText(text: string, opts: ChunkOptions = {}): Chunk[] {
  const target = opts.targetChars ?? 900;
  const max = opts.maxChars ?? 1400;
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const chunks: Chunk[] = [];
  let heading: string | null = null;
  let buf: string[] = [];
  let len = 0;

  const flush = () => {
    if (buf.length) chunks.push({ heading, content: buf.join("\n\n") });
    buf = [];
    len = 0;
  };

  for (const block of blocks) {
    const lines = block.split("\n");
    const h = lines[0].match(HEADING);
    let body = block;
    if (h) {
      flush();
      heading = h[1].replace(/#+$/, "").trim();
      body = lines.slice(1).join("\n").trim();
      if (!body) continue;
    }
    const pieces = body.length > max ? splitLong(body, target) : [body];
    for (const piece of pieces) {
      if (len > 0 && len + piece.length > target) flush();
      buf.push(piece);
      len += piece.length + 2;
    }
  }
  flush();
  return chunks;
}

/** The text that is embedded for a chunk: title and heading give it context. */
export function embeddingText(entry: { title: string; kind: string; metadata?: Record<string, unknown> }, chunk: Chunk): string {
  if (entry.kind === "faq") return `Question: ${[entry.title, ...aliasesOf(entry)].join(" / ")}
Answer: ${chunk.content}`;
  const head =
    chunk.heading && chunk.heading !== entry.title && !chunk.heading.startsWith(`${entry.title} — `)
      ? `${entry.title} — ${chunk.heading}`
      : (chunk.heading ?? entry.title);
  return `${head}\n\n${chunk.content}`;
}

/** Alternative wordings of a Q&A question, so "when are you open?" also finds "Office hours". */
export function aliasesOf(entry: { metadata?: Record<string, unknown> }): string[] {
  const a = entry.metadata?.aliases;
  return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : [];
}
