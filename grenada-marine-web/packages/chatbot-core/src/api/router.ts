import type { ErrorBody } from "@abrevon/chatbot-contracts";
import { ChatbotError, HTTP_STATUS } from "../domain/errors";
import type { ChatbotEngine, ChatbotSession } from "../engine";

export type ApiRequest = {
  method: string;
  /** Path below the version prefix, e.g. "/knowledge/123/publish". */
  path: string;
  query: URLSearchParams;
  authorization: string | null;
  origin: string | null;
  /** Parsed JSON body, or undefined when there is none. */
  body: unknown;
};

export type ApiResponse = { status: number; body: unknown };

type Handler = (session: ChatbotSession, params: string[], request: ApiRequest) => Promise<unknown>;
type Route = { method: string; pattern: RegExp; handler: Handler; status?: number };

const ID = "([^/]+)";
const route = (method: string, path: string, handler: Handler, status?: number): Route => ({
  method,
  pattern: new RegExp(`^${path.replace(/:id/g, ID)}/?$`),
  handler,
  status,
});
const queryObject = (q: URLSearchParams) => Object.fromEntries(q.entries());

/** The /v1 API. Every route resolves the tenant from the bearer key; none trusts a tenant id from the client. */
const routes: Route[] = [
  route("POST", "/messages", (s, _, r) => s.sendMessage(r.body)),
  route("GET", "/conversations/:id", (s, [id]) => s.getConversation(id)),
  route("GET", "/config/public", (s) => s.publicConfig()),

  route("GET", "/knowledge", (s, _, r) => s.listKnowledge(queryObject(r.query))),
  route("POST", "/knowledge", (s, _, r) => s.createKnowledge(r.body), 201),
  route("POST", "/knowledge/reindex", (s) => s.reindexKnowledge()),
  route("GET", "/knowledge/:id", (s, [id]) => s.getKnowledge(id)),
  route("PATCH", "/knowledge/:id", (s, [id], r) => s.updateKnowledge(id, r.body)),
  route("DELETE", "/knowledge/:id", async (s, [id]) => {
    await s.deleteKnowledge(id);
    return { deleted: true };
  }),
  route("POST", "/knowledge/:id/publish", (s, [id]) => s.publishKnowledge(id)),
  route("POST", "/knowledge/:id/unpublish", (s, [id]) => s.unpublishKnowledge(id)),
  route("POST", "/knowledge/:id/archive", (s, [id]) => s.archiveKnowledge(id)),

  route("GET", "/unanswered", (s, _, r) => s.listUnanswered(queryObject(r.query))),
  route("POST", "/unanswered/:id/resolve", (s, [id], r) => s.resolveUnanswered(id, r.body)),
  route("POST", "/unanswered/:id/dismiss", (s, [id]) => s.dismissUnanswered(id)),

  route("GET", "/config", (s) => s.getConfig()),
  route("PATCH", "/config", (s, _, r) => s.updateConfig(r.body)),
];

/**
 * Handles one API request against the engine. Pure function of the request:
 * any HTTP framework can host it by translating its request/response types.
 */
export async function handleRequest(
  engine: ChatbotEngine,
  request: ApiRequest,
  log: (error: unknown) => void = console.error,
): Promise<ApiResponse> {
  try {
    const matches = routes
      .map((r) => ({ r, m: r.pattern.exec(request.path) }))
      .filter((x): x is { r: Route; m: RegExpExecArray } => x.m !== null);
    if (matches.length === 0) throw new ChatbotError("not_found", "No such endpoint");
    const match = matches.find((x) => x.r.method === request.method);
    if (!match) return error(405, "invalid_request", `Method ${request.method} not allowed`);

    const key = /^Bearer\s+(.+)$/i.exec(request.authorization ?? "")?.[1]?.trim();
    const session = await engine.connect(key, request.origin);
    const params = match.m.slice(1).map(decodeURIComponent);
    const body = await match.r.handler(session, params, request);
    return { status: match.r.status ?? 200, body };
  } catch (err) {
    if (err instanceof ChatbotError) {
      if (err.code === "internal" || err.code === "embedding_unavailable") log(err);
      return error(HTTP_STATUS[err.code], err.code, err.message);
    }
    log(err);
    return error(500, "internal", "Something went wrong");
  }
}

function error(status: number, code: ErrorBody["error"]["code"], message: string): ApiResponse {
  return { status, body: { error: { code, message } } satisfies ErrorBody };
}
