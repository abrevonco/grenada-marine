import { Headers as H, type ErrorCode, type ErrorResponse, type PlaygroundResponse, type SendMessageResponse } from "@abrevon/chatbot-contracts";
import type { SendResult } from "../chat/chat-service";
import { ChatbotError } from "../domain/errors";
import type { TenantContext } from "../domain/types";
import type { ChatbotEngine } from "../engine";
import { serializeDocument, serializeEntry, serializeMessage, serializeUnanswered } from "./serializers";

/**
 * Framework-independent HTTP adapter: a standard `(Request) => Response`
 * function implementing API v1. Mount it in a Next.js catch-all route, a Node
 * server, Hono, Bun or Deno without changing the engine.
 */
export type HttpHandlerOptions = {
  /** Path prefix in front of /v1, e.g. "/api/chatbot". */
  basePath: string;
  /** Name of the admin session cookie. */
  sessionCookie?: string;
  /** Client IP for per-visitor rate limits. Defaults to X-Forwarded-For / X-Real-IP. */
  clientIp?: (req: Request) => string | null;
  /** Called with unexpected errors (not ChatbotErrors). */
  onError?: (err: unknown, req: Request) => void;
};

type Auth = "public" | "admin" | "any" | "none";
type Ctx = { req: Request; url: URL; params: Record<string, string>; tenant: TenantContext | null; cookieAuth: boolean };
type Route = { method: string; pattern: RegExp; keys: string[]; auth: Auth; run: (c: Ctx) => Promise<Response> };

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  payload_too_large: 413,
  unsupported_media_type: 415,
  rate_limited: 429,
  quota_exceeded: 429,
  unavailable: 503,
  internal: 500,
};

const MAX_JSON_BYTES = 1024 * 1024;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });

const errorBody = (code: ErrorCode, message: string, details?: unknown): ErrorResponse => ({
  error: { code, message, ...(details === undefined ? {} : { details }) },
});

async function readJson(req: Request): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_JSON_BYTES) throw new ChatbotError("payload_too_large", "Request body is too large.");
  if (!(req.headers.get("content-type") ?? "").includes("application/json")) {
    throw new ChatbotError("unsupported_media_type", "Send JSON with Content-Type: application/json.");
  }
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) throw new ChatbotError("payload_too_large", "Request body is too large.");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw new ChatbotError("bad_request", "Malformed JSON.");
  }
}

function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function bearerOrHeaderKey(req: Request): string | null {
  const header = req.headers.get(H.apiKey);
  if (header) return header.trim();
  const auth = req.headers.get("authorization");
  return auth?.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
}

const defaultClientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null;

const toSendResponse = (r: SendResult): SendMessageResponse => ({
  conversation: r.conversation,
  message: serializeMessage(r.message),
  suggestions: r.suggestions,
});

export function createChatbotHttpHandler(engine: ChatbotEngine, opts: HttpHandlerOptions) {
  const base = opts.basePath.replace(/\/$/, "");
  const cookieName = opts.sessionCookie ?? "abv_admin_session";
  const clientIp = opts.clientIp ?? defaultClientIp;
  const routes: Route[] = [];

  const route = (method: string, path: string, auth: Auth, run: Route["run"]) => {
    const keys: string[] = [];
    const pattern = new RegExp(
      `^${base}/v1${path.replace(/:(\w+)/g, (_, k: string) => (keys.push(k), "([^/]+)"))}/?$`,
    );
    routes.push({ method, pattern, keys, auth, run });
  };

  const admin = (c: Ctx) => {
    if (!c.tenant) throw new ChatbotError("unauthorized", "Not signed in.");
    return c.tenant;
  };

  /* ---------------- public (publishable key) ---------------- */

  route("GET", "/widget/config", "public", async (c) => json(engine.settings.widget(c.tenant!)));

  route("POST", "/messages", "public", async (c) => {
    const result = await engine.chat.sendVisitorMessage(c.tenant!, await readJson(c.req), {
      conversationToken: c.req.headers.get(H.conversationToken) ?? undefined,
      visitorKey: clientIp(c.req),
      channel: "widget",
    });
    return json(toSendResponse(result));
  });

  route("GET", "/conversations/:id/messages", "any", async (c) => {
    const messages = await engine.chat.history(c.tenant!, c.params.id, c.req.headers.get(H.conversationToken) ?? undefined);
    return json({ conversationId: c.params.id, messages: messages.map(serializeMessage) });
  });

  /* ---------------- admin session (browser admin UI) ---------------- */

  route("POST", "/admin/session", "none", async (c) => {
    const body = (await readJson(c.req)) as { apiKey?: unknown };
    if (typeof body.apiKey !== "string") throw new ChatbotError("bad_request", "apiKey is required.");
    const { token, expiresAt, ctx } = await engine.tenants.createAdminSession(body.apiKey);
    const secure = c.url.protocol === "https:" ? "; Secure" : "";
    return json(
      { tenant: tenantSummary(ctx), expiresAt: expiresAt.toISOString() },
      200,
      { "set-cookie": `${cookieName}=${token}; Path=${base}/; HttpOnly; SameSite=Strict; Max-Age=${12 * 3600}${secure}` },
    );
  });

  route("GET", "/admin/session", "admin", async (c) => json({ tenant: tenantSummary(admin(c)), expiresAt: null }));

  route("DELETE", "/admin/session", "none", async (c) => {
    const token = readCookie(c.req, cookieName);
    if (token) await engine.tenants.endAdminSession(token);
    return json({ ok: true }, 200, { "set-cookie": `${cookieName}=; Path=${base}/; HttpOnly; SameSite=Strict; Max-Age=0` });
  });

  /* ---------------- knowledge ---------------- */

  route("GET", "/knowledge", "admin", async (c) => {
    const r = await engine.knowledge.list(admin(c), Object.fromEntries(c.url.searchParams));
    return json({ items: r.items.map(serializeEntry), total: r.total, categories: r.categories });
  });
  route("POST", "/knowledge", "admin", async (c) => json(serializeEntry(await engine.knowledge.create(admin(c), await readJson(c.req))), 201));
  route("POST", "/knowledge/reindex", "admin", async (c) => json({ results: await engine.knowledge.reindexPending(admin(c)) }));
  route("GET", "/knowledge/:id", "admin", async (c) => json(serializeEntry(await engine.knowledge.get(admin(c), c.params.id))));
  route("PATCH", "/knowledge/:id", "admin", async (c) =>
    json(serializeEntry(await engine.knowledge.update(admin(c), c.params.id, await readJson(c.req)))),
  );
  route("DELETE", "/knowledge/:id", "admin", async (c) => {
    await engine.knowledge.delete(admin(c), c.params.id);
    return new Response(null, { status: 204 });
  });
  route("POST", "/knowledge/:id/reindex", "admin", async (c) => json(await engine.knowledge.reindex(admin(c), c.params.id)));

  /* ---------------- documents & website ---------------- */

  route("GET", "/documents", "admin", async (c) => json({ items: (await engine.documents.list(admin(c))).map(serializeDocument) }));
  route("POST", "/documents", "admin", async (c) => {
    if (!(c.req.headers.get("content-type") ?? "").includes("multipart/form-data")) {
      throw new ChatbotError("unsupported_media_type", "Upload files as multipart/form-data with a `file` field.");
    }
    const form = await c.req.formData();
    const file = form.get("file");
    if (!file || typeof file === "string") throw new ChatbotError("bad_request", "A `file` field is required.");
    const fields: Record<string, string> = {};
    for (const k of ["title", "category", "publish"]) {
      const v = form.get(k);
      if (typeof v === "string" && v !== "") fields[k] = v;
    }
    const result = await engine.documents.upload(admin(c), {
      filename: file.name,
      mimeType: file.type,
      bytes: new Uint8Array(await file.arrayBuffer()),
      fields,
    });
    return json({ document: serializeDocument(result.document), entry: result.entry ? serializeEntry(result.entry) : null }, 201);
  });
  route("GET", "/documents/:id/file", "admin", async (c) => {
    const { document, bytes } = await engine.documents.download(admin(c), c.params.id);
    return new Response(bytes as unknown as BodyInit, {
      headers: {
        "content-type": document.mimeType,
        "content-disposition": `attachment; filename="${document.filename.replace(/["\\\r\n]/g, "_")}"`,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      },
    });
  });
  route("DELETE", "/documents/:id", "admin", async (c) => {
    await engine.documents.delete(admin(c), c.params.id);
    return new Response(null, { status: 204 });
  });
  route("POST", "/sources/website", "admin", async (c) => json(await engine.website.ingest(admin(c), await readJson(c.req))));

  /* ---------------- unanswered questions ---------------- */

  route("GET", "/unanswered", "admin", async (c) =>
    json({ items: (await engine.unanswered.list(admin(c), c.url.searchParams.get("status") ?? undefined)).map(serializeUnanswered) }),
  );
  route("PATCH", "/unanswered/:id", "admin", async (c) =>
    json(serializeUnanswered(await engine.unanswered.update(admin(c), c.params.id, await readJson(c.req)))),
  );
  route("POST", "/unanswered/:id/resolve", "admin", async (c) => {
    const r = await engine.unanswered.resolve(admin(c), c.params.id, await readJson(c.req));
    return json({ question: serializeUnanswered(r.question), entry: serializeEntry(r.entry) });
  });

  /* ---------------- configuration & usage ---------------- */

  route("GET", "/config", "admin", async (c) => json(await engine.settings.get(admin(c))));
  route("PATCH", "/config", "admin", async (c) => json(await engine.settings.update(admin(c), await readJson(c.req))));
  route("GET", "/usage", "admin", async (c) => json(await engine.usage.summary(admin(c), Object.fromEntries(c.url.searchParams))));

  /* ---------------- playground ---------------- */

  route("POST", "/playground/messages", "admin", async (c) => {
    const r = await engine.chat.playground(admin(c), await readJson(c.req));
    const body: PlaygroundResponse = {
      ...toSendResponse(r),
      debug: {
        requestedMode: r.debug.decision.requested,
        effectiveMode: r.debug.decision.mode,
        modeReason: r.debug.decision.reason,
        retrievalQuery: r.debug.retrieval.query,
        thresholds: r.debug.retrieval.thresholds,
        passages: r.debug.retrieval.candidates.map((p) => ({
          chunkId: p.chunkId,
          entryId: p.entryId,
          title: p.title,
          kind: p.kind,
          url: p.url,
          heading: p.heading,
          content: p.content,
          similarity: p.similarity,
          keywordScore: p.keywordScore,
          score: p.score,
        })),
        usage: r.debug.usage,
        fallbackReason: r.debug.fallbackReason,
        timings: r.debug.timings,
      },
    };
    return json(body);
  });

  /* ---------------- dispatch ---------------- */

  async function authenticate(req: Request, url: URL, auth: Auth): Promise<{ tenant: TenantContext | null; cookieAuth: boolean; corsOrigin: string | null }> {
    if (auth === "none") return { tenant: null, cookieAuth: false, corsOrigin: null };
    const key = bearerOrHeaderKey(req);
    const origin = req.headers.get("origin");

    if (key && key.startsWith("abv_sk_") && auth !== "public") {
      const { ctx } = await engine.tenants.authenticateKey(key, "secret");
      return { tenant: ctx, cookieAuth: false, corsOrigin: null };
    }
    if (!key && auth !== "public") {
      const token = readCookie(req, cookieName);
      if (token) {
        // Cookie-authenticated writes must come from our own pages (CSRF).
        if (req.method !== "GET" && req.method !== "HEAD") {
          const site = req.headers.get("sec-fetch-site");
          if ((origin && origin !== url.origin) || (site && site !== "same-origin")) {
            throw new ChatbotError("forbidden", "Cross-site request refused.");
          }
        }
        const { ctx } = await engine.tenants.authenticateSession(token);
        return { tenant: ctx, cookieAuth: true, corsOrigin: null };
      }
      if (auth === "admin") throw new ChatbotError("unauthorized", "Sign in or send a secret API key.");
    }
    if (!key) throw new ChatbotError("unauthorized", "An API key is required.");
    if (auth === "admin") throw new ChatbotError("forbidden", "This endpoint requires a secret (admin) key.");
    const { ctx } = await engine.tenants.authenticateKey(key, "publishable");
    if (origin && origin !== url.origin && !ctx.tenant.config.allowedOrigins.some((o) => new URL(o).origin === origin)) {
      throw new ChatbotError("forbidden", "This website is not allowed to use this assistant.");
    }
    return { tenant: ctx, cookieAuth: false, corsOrigin: origin && origin !== url.origin ? origin : null };
  }

  const corsHeaders = (origin: string) => ({
    "access-control-allow-origin": origin,
    "access-control-allow-headers": `content-type, authorization, ${H.apiKey}, ${H.conversationToken}`,
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-max-age": "600",
    vary: "Origin",
  });

  return async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const matches = routes
      .map((r) => ({ r, m: url.pathname.match(r.pattern) }))
      .filter((x): x is { r: Route; m: RegExpMatchArray } => x.m !== null);

    if (req.method === "OPTIONS") {
      const origin = req.headers.get("origin");
      const isPublic = matches.some(({ r }) => r.auth === "public" || r.auth === "any");
      // Preflight only allows the browser to send the real request; the key and
      // origin are checked on that request.
      return new Response(null, { status: 204, headers: origin && isPublic ? corsHeaders(origin) : {} });
    }

    const hit = matches.find(({ r }) => r.method === req.method);
    if (!hit) {
      return json(errorBody(matches.length ? "bad_request" : "not_found", matches.length ? "Method not allowed." : "Unknown endpoint."), matches.length ? 405 : 404);
    }

    let corsOrigin: string | null = null;
    try {
      const auth = await authenticate(req, url, hit.r.auth);
      corsOrigin = auth.corsOrigin;
      const params = Object.fromEntries(hit.r.keys.map((k, i) => [k, decodeURIComponent(hit.m[i + 1])]));
      if (Object.values(params).some((v) => !/^[0-9a-f-]{36}$/i.test(v))) throw new ChatbotError("not_found", "Not found.");
      const res = await hit.r.run({ req, url, params, tenant: auth.tenant, cookieAuth: auth.cookieAuth });
      if (corsOrigin) for (const [k, v] of Object.entries(corsHeaders(corsOrigin))) res.headers.set(k, v);
      return res;
    } catch (err) {
      const extra = corsOrigin ? corsHeaders(corsOrigin) : {};
      if (err instanceof ChatbotError) {
        const headers: Record<string, string> = { ...extra, ...(err.code === "rate_limited" ? { "retry-after": "60" } : {}) };
        return json(errorBody(err.code, err.message, err.details), STATUS[err.code], headers);
      }
      opts.onError?.(err, req);
      return json(errorBody("internal", "Something went wrong. Please try again."), 500, extra);
    }
  };
}

function tenantSummary(ctx: TenantContext) {
  return { id: ctx.tenant.id, slug: ctx.tenant.slug, name: ctx.tenant.name, plan: ctx.tenant.plan };
}
