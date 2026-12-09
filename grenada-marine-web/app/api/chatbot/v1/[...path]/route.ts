import { handleRequest } from "@abrevon/chatbot-core";
import { getChatbotEngine } from "@/lib/chatbot";

/*
 * Knowledge assistant API, version 1 — a thin adapter. Routing, auth,
 * validation and tenant scoping all happen in @abrevon/chatbot-core's
 * handleRequest; moving the API to a standalone server means hosting that
 * same function elsewhere. Contract: packages/chatbot-contracts.
 */

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: Request, { params }: Context) {
  const engine = getChatbotEngine();
  if (!engine) {
    return Response.json(
      { error: { code: "internal", message: "The assistant is not configured" } },
      { status: 503 },
    );
  }

  let body: unknown;
  if (request.method !== "GET" && request.method !== "DELETE") {
    const text = await request.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        return Response.json(
          { error: { code: "invalid_request", message: "Body must be JSON" } },
          { status: 400 },
        );
      }
    }
  }

  const { path } = await params;
  const url = new URL(request.url);
  const result = await handleRequest(engine, {
    method: request.method,
    path: "/" + path.map(encodeURIComponent).join("/"),
    query: url.searchParams,
    authorization: request.headers.get("authorization"),
    origin: request.headers.get("origin"),
    body,
  });
  return Response.json(result.body, {
    status: result.status,
    headers: { "cache-control": "no-store" },
  });
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
