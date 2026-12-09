/**
 * Dependency-free HTML → text for website ingestion. It keeps headings (as
 * markdown "#" lines), paragraphs, list items and table rows, and drops
 * navigation, scripts and other page chrome.
 */

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  middot: "·",
  copy: "©",
  reg: "®",
  deg: "°",
  prime: "′",
  Prime: "″",
  times: "×",
  eacute: "é",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code] ?? m;
  });
}

const DROP_BLOCKS = ["script", "style", "noscript", "template", "svg", "iframe", "canvas", "form", "nav", "header", "footer", "aside", "button", "select", "dialog"];

export type HtmlPage = { title: string | null; text: string; links: string[]; description: string | null; canonical: string | null; noindex: boolean };

export function parseHtml(html: string, baseUrl?: string): HtmlPage {
  const title = decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim() ?? "") || null;
  const meta = (name: string) =>
    html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i"))?.[1] ??
    html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i"))?.[1] ??
    null;
  const description = meta("description") ?? meta("og:description");
  const robots = meta("robots") ?? "";
  const canonical = html.match(/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i)?.[1] ?? null;

  const links: string[] = [];
  for (const m of html.matchAll(/<a\s[^>]*href=["']([^"'#]+)(?:#[^"']*)?["']/gi)) {
    try {
      links.push(new URL(decodeEntities(m[1]), baseUrl).toString());
    } catch {
      /* ignore invalid hrefs */
    }
  }

  let body = html.match(/<main[\s>][\s\S]*<\/main>/i)?.[0] ?? html.match(/<body[\s>][\s\S]*<\/body>/i)?.[0] ?? html;
  body = body.replace(/<!--[\s\S]*?-->/g, " ");
  for (const tag of DROP_BLOCKS) {
    body = body.replace(new RegExp(`<${tag}[\\s>][\\s\\S]*?<\\/${tag}>`, "gi"), " ");
  }
  body = body.replace(/<[^>]+aria-hidden=["']true["'][^>]*\/>/gi, " ");

  const text = body
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level: string, inner: string) => `\n\n${"#".repeat(Number(level))} ${inner.replace(/<[^>]+>/g, " ")}\n\n`)
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<\/(td|th)>/gi, " | ")
    .replace(/<(br|hr)\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|section|article|ul|ol|li|tr|table|blockquote|dd|dt|figcaption|caption|h[1-6])>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ");

  return {
    title,
    description: description ? decodeEntities(description) : null,
    canonical,
    noindex: /noindex/i.test(robots),
    links,
    text: tidy(decodeEntities(text)),
  };
}

/** Collapse whitespace while keeping paragraph breaks. */
export function tidy(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\f\v ]+/g, " ")
    .split("\n")
    .map((l) => l.trim().replace(/^\|\s*|\s*\|$/g, "").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^(- )?\n/gm, "")
    .trim();
}
