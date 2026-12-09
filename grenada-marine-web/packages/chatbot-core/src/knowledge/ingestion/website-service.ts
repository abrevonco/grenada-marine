import { IngestWebsiteRequest, type IngestWebsiteResponse } from "@abrevon/chatbot-contracts";
import { ChatbotError } from "../../domain/errors";
import type { PageFetcher } from "../../domain/ports";
import type { TenantContext } from "../../domain/types";
import type { Database } from "../../infrastructure/database/database";
import * as repo from "../../infrastructure/database/knowledge-repository";
import { parseHtml } from "../../infrastructure/documents/html";
import { requireAdmin } from "../../tenants/tenant-service";
import type { IndexingService } from "../processing/indexing-service";

const SKIP_EXTENSIONS = /\.(pdf|jpe?g|png|gif|webp|avif|svg|ico|zip|mp4|mp3|mov|docx?|xlsx?|pptx?|css|js|json|xml|txt)$/i;
const MIN_TEXT_LENGTH = 200;

function normalizeUrl(raw: string): string {
  const u = new URL(raw);
  u.hash = "";
  for (const p of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(p)) u.searchParams.delete(p);
  if (u.pathname !== "/" && u.pathname.endsWith("/")) u.pathname = u.pathname.slice(0, -1);
  return u.toString();
}

/** Minimal robots.txt support: Disallow rules for "*". */
async function loadRobots(fetcher: PageFetcher, origin: string): Promise<(path: string) => boolean> {
  try {
    const res = await fetcher.fetch(`${origin}/robots.txt`);
    if (res.status !== 200) return () => true;
    const disallow: string[] = [];
    let applies = false;
    for (const line of res.body.split("\n")) {
      const [k, ...rest] = line.split(":");
      const key = k.trim().toLowerCase();
      const value = rest.join(":").split("#")[0].trim();
      if (key === "user-agent") applies = value === "*";
      else if (applies && key === "disallow" && value) disallow.push(value);
    }
    return (path) => !disallow.some((d) => path.startsWith(d));
  } catch {
    return () => true;
  }
}

/**
 * Crawls same-origin pages from a starting URL and stores each page as a
 * "webpage" knowledge entry keyed by URL, so re-running the ingestion updates
 * pages in place and re-indexes only what changed.
 */
export class WebsiteIngestionService {
  constructor(
    private readonly db: Database,
    private readonly fetcher: PageFetcher,
    private readonly indexing: IndexingService,
  ) {}

  async ingest(ctx: TenantContext, input: unknown): Promise<IngestWebsiteResponse> {
    requireAdmin(ctx);
    const parsed = IngestWebsiteRequest.safeParse(input);
    if (!parsed.success) throw new ChatbotError("bad_request", "Invalid request.", parsed.error.issues);
    const { url, maxPages, category, publish } = parsed.data;

    const start = normalizeUrl(url);
    const origin = new URL(start).origin;
    const allowed = await loadRobots(this.fetcher, origin);
    const queue = [start];
    const visited = new Set<string>();
    const pages: IngestWebsiteResponse["pages"] = [];

    while (queue.length && visited.size < maxPages) {
      const pageUrl = queue.shift()!;
      if (visited.has(pageUrl)) continue;
      visited.add(pageUrl);
      const path = new URL(pageUrl).pathname;
      if (!allowed(path)) {
        pages.push({ url: pageUrl, outcome: "skipped", entryId: null, detail: "Disallowed by robots.txt" });
        continue;
      }
      try {
        const res = await this.fetcher.fetch(pageUrl);
        if (res.status !== 200) {
          pages.push({ url: pageUrl, outcome: "failed", entryId: null, detail: `HTTP ${res.status}` });
          continue;
        }
        if (!/html|text\/plain/i.test(res.contentType)) {
          pages.push({ url: pageUrl, outcome: "skipped", entryId: null, detail: `Not a web page (${res.contentType || "unknown type"})` });
          continue;
        }
        const finalUrl = normalizeUrl(res.url);
        const page = parseHtml(res.body, finalUrl);
        for (const link of page.links) {
          try {
            const next = normalizeUrl(link);
            if (new URL(next).origin === origin && !SKIP_EXTENSIONS.test(new URL(next).pathname) && !visited.has(next)) queue.push(next);
          } catch {
            /* ignore */
          }
        }
        if (page.noindex) {
          pages.push({ url: finalUrl, outcome: "skipped", entryId: null, detail: "Page is marked noindex" });
          continue;
        }
        if (page.text.length < MIN_TEXT_LENGTH) {
          pages.push({ url: finalUrl, outcome: "skipped", entryId: null, detail: "Too little text on the page" });
          continue;
        }
        const title = (page.title ?? finalUrl).replace(/\s+[|–—-]\s+[^|–—]+$/, "").trim() || finalUrl;
        const content = page.description && !page.text.includes(page.description) ? `${page.description}\n\n${page.text}` : page.text;
        const sitePath = new URL(finalUrl).pathname;
        const { entry, outcome } = await this.db.withTenant(ctx.tenant.id, async (sql) => {
          const existing = await repo.findWebsiteEntry(sql, ctx.tenant.id, finalUrl);
          if (!existing) {
            const e = await repo.insertEntry(sql, ctx.tenant.id, {
              kind: "webpage",
              title,
              content,
              category: category ?? null,
              source: "website",
              url: finalUrl,
              status: publish ? "published" : "draft",
              documentId: null,
              metadata: { path: sitePath, fetchedAt: new Date().toISOString() },
            });
            return { entry: e, outcome: "created" as const };
          }
          if (existing.content === content && existing.title === title) {
            return { entry: existing, outcome: "unchanged" as const };
          }
          const e = await repo.updateEntry(sql, ctx.tenant.id, existing.id, {
            title,
            content,
            metadata: { ...existing.metadata, path: sitePath, fetchedAt: new Date().toISOString() },
          });
          return { entry: e!, outcome: "updated" as const };
        });
        const indexed = await this.indexing.indexEntry(ctx.tenant.id, entry);
        pages.push({
          url: finalUrl,
          outcome,
          entryId: entry.id,
          detail: indexed.status === "failed" ? `Saved, but indexing failed: ${indexed.error}` : null,
        });
        visited.add(finalUrl);
      } catch (err) {
        pages.push({ url: pageUrl, outcome: "failed", entryId: null, detail: (err as Error).message });
      }
    }
    return { pages };
  }
}
