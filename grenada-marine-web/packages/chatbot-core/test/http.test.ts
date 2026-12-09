import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ErrorResponse, ListKnowledgeResponse, PlaygroundResponse, SendMessageResponse, WidgetConfigResponse } from "@abrevon/chatbot-contracts";
import { createChatbotHttpHandler } from "../src/http";
import { createTestEngine } from "../src/testing";
import { makeTenant, seedKnowledge } from "./helpers";

type Engine = Awaited<ReturnType<typeof createTestEngine>>;
let engine: Engine;
let handle: (req: Request) => Promise<Response>;
let t: Awaited<ReturnType<typeof makeTenant>>;

const ORIGIN = "https://yard.example";
const api = (path: string, init: RequestInit & { headers?: Record<string, string> } = {}) =>
  handle(new Request(`${ORIGIN}/api/chatbot/v1${path}`, init));

beforeAll(async () => {
  engine = await createTestEngine();
  handle = createChatbotHttpHandler(engine, { basePath: "/api/chatbot" });
  t = await makeTenant(engine, "free", { allowedOrigins: ["https://partner.example"] });
  await seedKnowledge(engine, t.admin);
});

afterAll(async () => {
  await engine?.close();
});

describe("public API (publishable key)", () => {
  it("serves widget config and answers questions per the contract", async () => {
    const cfg = await api("/widget/config", { headers: { "x-chatbot-key": t.pk } });
    expect(cfg.status).toBe(200);
    WidgetConfigResponse.parse(await cfg.json());

    const res = await api("/messages", {
      method: "POST",
      headers: { "x-chatbot-key": t.pk, "content-type": "application/json" },
      body: JSON.stringify({ message: "How much is the haul reservation deposit?" }),
    });
    expect(res.status).toBe(200);
    const body = SendMessageResponse.parse(await res.json());
    expect(body.message.answered).toBe(true);
    expect(body.conversation.token).toBeTruthy();

    const history = await api(`/conversations/${body.conversation.id}/messages`, {
      headers: { authorization: `Bearer ${t.pk}`, "x-conversation-token": body.conversation.token! },
    });
    expect((await history.json()).messages).toHaveLength(2);
  });

  it("rejects missing, invalid and secret keys on visitor endpoints", async () => {
    expect((await api("/widget/config")).status).toBe(401);
    expect((await api("/widget/config", { headers: { "x-chatbot-key": "abv_pk_nope" } })).status).toBe(401);
    expect((await api("/widget/config", { headers: { "x-chatbot-key": t.sk } })).status).toBe(403);
  });

  it("enforces allowed origins and returns CORS headers for them", async () => {
    const denied = await api("/widget/config", { headers: { "x-chatbot-key": t.pk, origin: "https://evil.example" } });
    expect(denied.status).toBe(403);
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();

    const allowed = await api("/widget/config", { headers: { "x-chatbot-key": t.pk, origin: "https://partner.example" } });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://partner.example");

    const preflight = await api("/messages", { method: "OPTIONS", headers: { origin: "https://partner.example" } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-headers")).toContain("x-chatbot-key");
  });

  it("validates input against the contract", async () => {
    const res = await api("/messages", {
      method: "POST",
      headers: { "x-chatbot-key": t.pk, "content-type": "application/json" },
      body: JSON.stringify({ message: "" }),
    });
    expect(res.status).toBe(400);
    expect(ErrorResponse.parse(await res.json()).error.code).toBe("bad_request");
  });
});

describe("admin API", () => {
  it("requires a secret key or session", async () => {
    expect((await api("/knowledge")).status).toBe(401);
    expect((await api("/knowledge", { headers: { "x-chatbot-key": t.pk } })).status).toBe(403);
    const ok = await api("/knowledge?status=published", { headers: { authorization: `Bearer ${t.sk}` } });
    expect(ok.status).toBe(200);
    expect(ListKnowledgeResponse.parse(await ok.json()).total).toBe(3);
  });

  it("supports cookie sessions with CSRF protection", async () => {
    const login = await api("/admin/session", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({ apiKey: t.sk }),
    });
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")!;
    expect(cookie).toMatch(/HttpOnly; SameSite=Strict/);
    const session = cookie.split(";")[0];

    const me = await api("/admin/session", { headers: { cookie: session } });
    expect((await me.json()).tenant.slug).toBe(t.tenant.slug);

    const create = (origin: string) =>
      api("/knowledge", {
        method: "POST",
        headers: { cookie: session, origin, "content-type": "application/json" },
        body: JSON.stringify({ title: "Wi-Fi", content: "Free wireless internet is available in the yard.", status: "published" }),
      });
    expect((await create("https://evil.example")).status).toBe(403);
    expect((await create(ORIGIN)).status).toBe(201);

    const playground = await api("/playground/messages", {
      method: "POST",
      headers: { cookie: session, origin: ORIGIN, "content-type": "application/json" },
      body: JSON.stringify({ message: "Is there wifi in the yard?" }),
    });
    const pg = PlaygroundResponse.parse(await playground.json());
    expect(pg.debug.effectiveMode).toBe("extractive");
    expect(pg.debug.passages[0].title).toBe("Wi-Fi");

    await api("/admin/session", { method: "DELETE", headers: { cookie: session, origin: ORIGIN } });
    expect((await api("/admin/session", { headers: { cookie: session } })).status).toBe(401);
  });

  it("uploads documents as multipart form data", async () => {
    const form = new FormData();
    form.set("file", new File(["Dogs are welcome on a lead."], "pets.txt", { type: "text/plain" }));
    form.set("publish", "true");
    const res = await api("/documents", { method: "POST", headers: { authorization: `Bearer ${t.sk}` }, body: form });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.document.status).toBe("ready");
    expect(body.entry.status).toBe("published");
  });

  it("updates configuration and reports usage", async () => {
    const res = await api("/config", {
      method: "PATCH",
      headers: { authorization: `Bearer ${t.sk}`, "content-type": "application/json" },
      body: JSON.stringify({ assistant: { name: "Yard Assistant", suggestedQuestions: ["When is the office open?"] } }),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).config.assistant.name).toBe("Yard Assistant");
    expect((await (await api("/widget/config", { headers: { "x-chatbot-key": t.pk } })).json()).assistantName).toBe("Yard Assistant");

    const usage = await (await api("/usage", { headers: { authorization: `Bearer ${t.sk}` } })).json();
    expect(usage.messages.total).toBeGreaterThan(0);
  });

  it("returns 404 for unknown routes and ids", async () => {
    expect((await api("/nope", { headers: { authorization: `Bearer ${t.sk}` } })).status).toBe(404);
    expect((await api("/knowledge/not-a-uuid", { headers: { authorization: `Bearer ${t.sk}` } })).status).toBe(404);
    expect((await api("/knowledge/00000000-0000-0000-0000-000000000000", { headers: { authorization: `Bearer ${t.sk}` } })).status).toBe(404);
  });

  it("never exposes another tenant's data to a secret key", async () => {
    const other = await makeTenant(engine);
    const list = await (await api("/knowledge", { headers: { authorization: `Bearer ${other.sk}` } })).json();
    expect(list.total).toBe(0);
    const theirs = (await engine.knowledge.list(t.admin)).items[0];
    expect((await api(`/knowledge/${theirs.id}`, { headers: { authorization: `Bearer ${other.sk}` } })).status).toBe(404);
  });
});
