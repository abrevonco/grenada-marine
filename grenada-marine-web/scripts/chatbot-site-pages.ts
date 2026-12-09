/**
 * Indexes the published copy of the site's pages, so everything a visitor
 * can read on the site the assistant can quote — including copy that lives
 * in page components rather than content/*.ts.
 *
 * Pages are fetched from a running copy of the site (CHATBOT_SITE_URL,
 * default http://localhost:3000) and only the <main> text is kept. Rates,
 * terms and service detail pages are left out: they are already indexed
 * from their structured sources with more precise headings.
 */
import type { SeedEntry } from "./chatbot-knowledge";

const PAGES: { path: string; title: string; category: string }[] = [
  { path: "/", title: "Grenada Marine — home page", category: "About" },
  { path: "/about", title: "About Grenada Marine — our story and how we work", category: "About" },
  { path: "/facilities", title: "Facilities — the yard, dock and on-site services", category: "Facilities" },
  { path: "/plan-your-visit", title: "Plan your visit — contact, arrival and clearing in", category: "Contact" },
  { path: "/services", title: "Marine services — all trades", category: "Services" },
  { path: "/boats-for-sale", title: "Boats for sale", category: "Boats for sale" },
  { path: "/book", title: "Booking a haul-out online", category: "Booking" },
];

/** Lines shorter than this are headings, labels or figures: indexed text must stand on its own. */
const MIN_WORDS = 7;

/** A line worth indexing: a full sentence, not a heading, button label or lone figure. */
const isProse = (line: string) => line.split(" ").length >= MIN_WORDS;

export async function sitePageEntries(siteUrl: string): Promise<SeedEntry[]> {
  const entries: SeedEntry[] = [];
  for (const page of PAGES) {
    const html = await fetch(new URL(page.path, siteUrl)).then((r) => {
      if (!r.ok) throw new Error(`${page.path}: HTTP ${r.status}`);
      return r.text();
    });
    const main = /<main[\s\S]*?<\/main>/.exec(html)?.[0] ?? "";
    const lines = main
      .replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, "")
      .replace(/<\/(p|h[1-6]|li|dt|dd|div|section|tr|figcaption|blockquote)>/g, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&#x27;|&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, "&")
      .replace(/&nbsp;/g, " ")
      .split("\n")
      .map((l) => l.replace(/\s+/g, " ").replace(/\s+([,.;:!?])/g, "$1").trim())
      .filter((l) => isProse(l) && !/photo ©|credit to be confirmed/i.test(l));
    const content = [...new Set(lines)].join("\n\n");
    if (!content) continue;
    entries.push({
      externalKey: `page:${page.path}`,
      kind: "manual",
      title: page.title,
      category: page.category,
      source: `grenadamarine.com${page.path}`,
      url: page.path,
      content,
    });
  }
  return entries;
}
