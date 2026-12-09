import { readFileSync } from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ProviderError } from "../src/domain/errors";
import { createFakeLLM, createStaticPageFetcher, createTestEngine } from "../src/testing";
import { makeTenant, seedKnowledge } from "./helpers";

type Engine = Awaited<ReturnType<typeof createTestEngine>>;

let llmReply: (system: string, user: string) => string | Error = () => "";
const fakeLLM = createFakeLLM((req) => {
  const r = llmReply(req.system, req.messages.at(-1)!.content);
  if (r instanceof Error) throw r;
  return r;
});

let engine: Engine;

beforeAll(async () => {
  engine = await createTestEngine({
    llmProviders: [fakeLLM],
    pageFetcher: createStaticPageFetcher({
      "https://marina.example/robots.txt": "User-agent: *\nDisallow: /private",
      "https://marina.example/": `<html><head><title>Marina | Example</title></head><body><main><h1>Welcome</h1>
        <p>${"Our yard offers storage ashore for around 250 yachts, with tie-downs to ground anchors for hurricane season. ".repeat(3)}</p>
        <a href="/fuel">Fuel</a> <a href="/private/admin">Admin</a> <a href="https://other.example/x">Other</a></main></body></html>`,
      "https://marina.example/fuel": `<html><head><title>Fuel dock</title></head><body><main><h1>Fuel dock</h1>
        <p>${"Diesel and gasoline are available at the fuel dock from 8 am to 4 pm on weekdays, cash or card. ".repeat(3)}</p></main></body></html>`,
    }),
  });
});

afterAll(async () => {
  await engine?.close();
});

describe("knowledge management and indexing", () => {
  it("indexes entries on create and update, and only serves published knowledge", async () => {
    const { admin, visitor } = await makeTenant(engine);
    const [faq, , , draft] = await seedKnowledge(engine, admin);
    expect(faq.indexStatus).toBe("indexed");
    expect(faq.chunkCount).toBe(1);

    const ask = (message: string) => engine.chat.sendVisitorMessage(visitor, { message }, {});
    expect((await ask("Is there a waterfront restaurant serving breakfast?")).message.answered).toBe(false);

    await engine.knowledge.setStatus(admin, draft.id, "published");
    const r = await ask("Is there a waterfront restaurant serving breakfast?");
    expect(r.message.answered).toBe(true);
    expect(r.message.sources[0]).toMatchObject({ entryId: draft.id, title: "Restaurant", url: "/facilities" });

    const updated = await engine.knowledge.update(admin, draft.id, { content: "The restaurant is closed for renovation until further notice." });
    expect(updated.indexStatus).toBe("indexed");
    expect((await ask("Is the restaurant closed for renovation?")).message.content).toContain("renovation");

    await engine.knowledge.setStatus(admin, draft.id, "archived");
    expect((await ask("Is the restaurant closed for renovation?")).message.sources.map((s) => s.entryId)).not.toContain(draft.id);

    await engine.knowledge.delete(admin, draft.id);
    await expect(engine.knowledge.get(admin, draft.id)).rejects.toMatchObject({ code: "not_found" });
  });

  it("refuses knowledge management to visitors", async () => {
    const { visitor } = await makeTenant(engine);
    await expect(engine.knowledge.list(visitor)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("imports structured entries idempotently", async () => {
    const { admin } = await makeTenant(engine);
    const items = [{ importKey: "hours", kind: "policy" as const, title: "Hours", content: "Open weekdays 8 to 5." }];
    expect((await engine.knowledge.importEntries(admin, items, { publish: true }))[0].outcome).toBe("created");
    expect((await engine.knowledge.importEntries(admin, items, { publish: true }))[0].outcome).toBe("unchanged");
    const changed = [{ ...items[0], content: "Open weekdays 8 to 4." }];
    expect((await engine.knowledge.importEntries(admin, changed, { publish: true }))[0].outcome).toBe("updated");
    expect((await engine.knowledge.list(admin)).total).toBe(1);
  });
});

describe("tenant isolation", () => {
  it("never retrieves another tenant's knowledge", async () => {
    const a = await makeTenant(engine);
    const b = await makeTenant(engine);
    await seedKnowledge(engine, a.admin);
    const r = await engine.chat.sendVisitorMessage(b.visitor, { message: "How much is the haul reservation deposit?" }, {});
    expect(r.message.answered).toBe(false);
    expect(r.message.sources).toEqual([]);
    expect((await engine.knowledge.list(b.admin)).total).toBe(0);
  });

  it("is enforced by row-level security even for unfiltered SQL", async () => {
    const a = await makeTenant(engine);
    const b = await makeTenant(engine);
    await seedKnowledge(engine, a.admin);
    const rows = await engine.database.withTenant(b.tenant.id, (sql) =>
      sql.query<{ n: number }>(`select (select count(*) from chatbot.knowledge_entries)::int + (select count(*) from chatbot.knowledge_chunks)::int as n`),
    );
    expect(rows[0].n).toBe(0);
    const own = await engine.database.withTenant(a.tenant.id, (sql) => sql.query<{ n: number }>(`select count(*)::int as n from chatbot.knowledge_entries`));
    expect(own[0].n).toBe(4);

    // Writing a row for another tenant is rejected by the policy's WITH CHECK.
    await expect(
      engine.database.withTenant(b.tenant.id, (sql) =>
        sql.query(`insert into chatbot.knowledge_entries (tenant_id, kind, title, content, source) values ($1, 'article', 'x', 'y', 'manual')`, [a.tenant.id]),
      ),
    ).rejects.toThrow(/row-level security/);

    // Tenants cannot change their own plan.
    await expect(
      engine.database.withTenant(b.tenant.id, (sql) => sql.query(`update chatbot.tenants set plan = 'paid' where id = $1`, [b.tenant.id])),
    ).rejects.toThrow(/permission denied/);
  });

  it("does not let one visitor read another's conversation", async () => {
    const t = await makeTenant(engine);
    await seedKnowledge(engine, t.admin);
    const first = await engine.chat.sendVisitorMessage(t.visitor, { message: "When are hauls scheduled?" }, {});
    expect(first.conversation.token).toBeTruthy();
    await expect(engine.chat.history(t.visitor, first.conversation.id, "wrong-token")).rejects.toMatchObject({ code: "not_found" });
    await expect(engine.chat.sendVisitorMessage(t.visitor, { message: "hi", conversationId: first.conversation.id }, {})).rejects.toMatchObject({
      code: "not_found",
    });
    const history = await engine.chat.history(t.visitor, first.conversation.id, first.conversation.token);
    expect(history.map((m) => m.role)).toEqual(["user", "assistant"]);

    const other = await makeTenant(engine);
    await expect(engine.chat.history(other.admin, first.conversation.id)).rejects.toMatchObject({ code: "not_found" });
  });
});

describe("free tier (extractive)", () => {
  it("answers from the knowledge base with sources and never invents", async () => {
    const t = await makeTenant(engine);
    await seedKnowledge(engine, t.admin);
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "How much is the haul reservation deposit?" }, {});
    expect(r.message).toMatchObject({ answered: true, mode: "extractive", confidence: "high" });
    expect(r.message.content).toBe("A non-refundable haul reservation deposit secures your date: US$500 for monohulls, US$700 for multihulls.");
    expect(r.message.sources[0].title).toBe("How much is the haul reservation deposit?");
    expect(fakeLLM.calls.length).toBe(0);
  });

  it("uses the previous question for short follow-ups", async () => {
    const t = await makeTenant(engine);
    await seedKnowledge(engine, t.admin);
    const first = await engine.chat.sendVisitorMessage(t.visitor, { message: "What are the office hours?" }, {});
    const follow = await engine.chat.send(t.visitor, {
      message: "and customs?",
      conversationId: first.conversation.id,
      conversationToken: first.conversation.token,
      channel: "widget",
    });
    expect(follow.debug.retrieval.query).toBe("What are the office hours? and customs?");
    expect(follow.message.content).toMatch(/Customs clearance/);
  });

  it("records unanswered questions, groups repeats and closes the loop", async () => {
    const t = await makeTenant(engine);
    await seedKnowledge(engine, t.admin);
    const q = "Do you rent kayaks to visitors?";
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: q }, {});
    expect(r.message.answered).toBe(false);
    expect(r.message.content).toBe(t.tenant.config.assistant.fallbackMessage);
    await engine.chat.sendVisitorMessage(t.visitor, { message: "do you rent kayaks to visitors" }, {});

    const open = await engine.unanswered.list(t.admin, "open");
    expect(open).toHaveLength(1);
    expect(open[0]).toMatchObject({ question: q, occurrences: 2 });

    const { entry } = await engine.unanswered.resolve(t.admin, open[0].id, { answer: "Yes. Kayaks can be rented from the beach bar for US$20 per hour." });
    expect(entry).toMatchObject({ kind: "faq", status: "published", title: q });
    expect((await engine.unanswered.list(t.admin, "open"))).toHaveLength(0);

    const again = await engine.chat.sendVisitorMessage(t.visitor, { message: q }, {});
    expect(again.message.answered).toBe(true);
    expect(again.message.content).toContain("US$20 per hour");
  });

  it("does not let a free tenant enable AI answers", async () => {
    const t = await makeTenant(engine, "free");
    await expect(engine.settings.update(t.admin, { answering: { mode: "llm" } })).rejects.toMatchObject({ code: "forbidden" });
    await seedKnowledge(engine, t.admin);
    const r = await engine.chat.playground(t.admin, { message: "How much is the haul reservation deposit?", mode: "llm" });
    expect(r.debug.decision).toMatchObject({ requested: "llm", mode: "extractive" });
    expect(r.debug.decision.reason).toMatch(/paid plan/);
  });
});

describe("paid tier (LLM)", () => {
  const paid = async () => {
    const t = await makeTenant(engine, "paid");
    await engine.settings.update(t.admin, { answering: { mode: "llm", llmProvider: "fake" } });
    const ctx = { ...t.visitor, tenant: await engine.tenants.refresh(t.admin) };
    await seedKnowledge(engine, t.admin);
    return { ...t, visitor: ctx, admin: { ...t.admin, tenant: ctx.tenant } };
  };

  it("generates a grounded answer from retrieved passages with mapped citations", async () => {
    const t = await paid();
    llmReply = (system, user) => {
      expect(system).toContain("Use only facts stated in the passages");
      expect(user).toContain("US$500 for monohulls");
      const n = user.split("\n").find((l) => l.includes("FAQ: How much is the haul reservation deposit?"))!.match(/^\[(\d+)\]/)![1];
      return `The deposit is US$500 for a monohull and US$700 for a multihull [${n}].`;
    };
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "How much is the deposit to reserve a haul for a catamaran?" }, {});
    expect(r.message).toMatchObject({ mode: "llm", answered: true });
    expect(r.message.content).toBe("The deposit is US$500 for a monohull and US$700 for a multihull [1].");
    expect(r.message.sources[0].title).toBe("How much is the haul reservation deposit?");

    const usage = await engine.usage.summary(t.admin);
    expect(usage.messages).toMatchObject({ total: 1, llm: 1 });
    expect(usage.tokens).toEqual({ input: 100, output: 20 });
    expect(usage.byModel[0]).toMatchObject({ provider: "fake", requests: 1 });
  });

  it("passes conversation history to the model", async () => {
    const t = await paid();
    llmReply = () => "Hauls run Monday to Friday [1].";
    const first = await engine.chat.sendVisitorMessage(t.visitor, { message: "Which days do you haul boats?" }, {});
    const before = fakeLLM.calls.length;
    await engine.chat.sendVisitorMessage(
      t.visitor,
      { message: "How much notice do I need to give for my haul and launch dates?", conversationId: first.conversation.id },
      { conversationToken: first.conversation.token },
    );
    const call = fakeLLM.calls[before];
    expect(call.messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
    expect(call.messages[0].content).toBe("Which days do you haul boats?");
  });

  it("acknowledges missing information instead of inventing, and records it", async () => {
    const t = await paid();
    llmReply = () => "[[NO_ANSWER]] I don't have information about mooring buoys.";
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "Do you have haul out mooring buoys for rent at the dock?" }, {});
    expect(r.message).toMatchObject({ answered: false, confidence: "none" });
    expect((await engine.unanswered.list(t.admin, "open"))[0]).toMatchObject({ reason: "llm_declined" });
  });

  it("does not call the model when nothing relevant was retrieved", async () => {
    const t = await paid();
    const before = fakeLLM.calls.length;
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "What is the capital of Peru?" }, {});
    expect(fakeLLM.calls.length).toBe(before);
    expect(r.message.answered).toBe(false);
  });

  it("rejects ungrounded figures and falls back to the extractive answer", async () => {
    const t = await paid();
    llmReply = () => "The deposit is US$450 [1].";
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "How much is the haul reservation deposit?" }, {});
    expect(r.message.mode).toBe("extractive");
    expect(r.message.content).toContain("US$500");
    expect(r.debug.fallbackReason).toMatch(/ungrounded_answer/);
    const usage = await engine.usage.summary(t.admin);
    expect(usage.recentErrors[0]).toMatchObject({ code: "ungrounded_answer", provider: "fake" });
  });

  it("degrades to extractive answers when the provider fails", async () => {
    const t = await paid();
    llmReply = () => new ProviderError({ provider: "fake", model: "fake-model", code: "timeout", message: "no response" });
    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "How much is the haul reservation deposit?" }, {});
    expect(r.message).toMatchObject({ mode: "extractive", answered: true });
    expect((await engine.usage.summary(t.admin)).errors).toBe(1);
  });

  it("stops using the model once the monthly token limit is reached", async () => {
    const t = await paid();
    await engine.settings.update(t.admin, { limits: { monthlyTokenLimit: 100 } });
    const visitor = { ...t.visitor, tenant: await engine.tenants.refresh(t.admin) };
    llmReply = () => "Deposit: US$500 [1].";
    expect((await engine.chat.sendVisitorMessage(visitor, { message: "How much is the haul reservation deposit?" }, {})).message.mode).toBe("llm");
    const second = await engine.chat.send(visitor, { message: "How much is the haul reservation deposit?", channel: "widget" });
    expect(second.message.mode).toBe("extractive");
    expect(second.debug.decision.reason).toMatch(/token limit/);
  });
});

describe("limits", () => {
  it("enforces the monthly message limit", async () => {
    const t = await makeTenant(engine);
    await engine.settings.update(t.admin, { limits: { monthlyMessageLimit: 1 } });
    const visitor = { ...t.visitor, tenant: await engine.tenants.refresh(t.admin) };
    await engine.chat.sendVisitorMessage(visitor, { message: "hello" }, {});
    await expect(engine.chat.sendVisitorMessage(visitor, { message: "hello again" }, {})).rejects.toMatchObject({ code: "quota_exceeded" });
    expect((await engine.usage.summary(t.admin)).blocked).toBe(1);
  });

  it("rate-limits a single visitor", async () => {
    const t = await makeTenant(engine);
    for (let i = 0; i < 12; i++) await engine.chat.sendVisitorMessage(t.visitor, { message: `question ${i}` }, { visitorKey: "203.0.113.9" });
    await expect(engine.chat.sendVisitorMessage(t.visitor, { message: "one more" }, { visitorKey: "203.0.113.9" })).rejects.toMatchObject({
      code: "rate_limited",
    });
    await engine.chat.sendVisitorMessage(t.visitor, { message: "different visitor" }, { visitorKey: "198.51.100.7" });
  });
});

describe("document ingestion", () => {
  it("turns an uploaded PDF into reviewable, searchable knowledge", async () => {
    const t = await makeTenant(engine);
    const pdf = readFileSync(path.resolve(__dirname, "../../../public/documents/grenada-marine-rate-sheet-2025.pdf"));
    const { document, entry } = await engine.documents.upload(t.admin, {
      filename: "grenada-marine-rate-sheet-2025.pdf",
      mimeType: "application/pdf",
      bytes: new Uint8Array(pdf),
      fields: { category: "Rates", publish: "true" },
    });
    expect(document).toMatchObject({ status: "ready", mimeType: "application/pdf" });
    expect(document.pageCount).toBeGreaterThan(0);
    expect(entry).toMatchObject({ kind: "document", source: "document", status: "published", indexStatus: "indexed" });
    expect(entry!.content).toMatch(/Haul & Launch Services - Max Lift 70 tons/);
    expect(entry!.chunkCount).toBeGreaterThan(1);

    const r = await engine.chat.sendVisitorMessage(t.visitor, { message: "What does storage cost per foot per day for a monohull?" }, {});
    expect(r.message.sources.map((s) => s.entryId)).toContain(entry!.id);

    await engine.documents.delete(t.admin, document.id);
    expect((await engine.knowledge.list(t.admin)).total).toBe(0);
  });

  it("accepts text files and rejects unsupported types", async () => {
    const t = await makeTenant(engine);
    const ok = await engine.documents.upload(t.admin, {
      filename: "policies.md",
      bytes: new TextEncoder().encode("# Pets\n\nDogs are welcome in the yard on a lead."),
    });
    expect(ok.entry).toMatchObject({ title: "Policies", status: "draft" });
    const bad = await engine.documents.upload(t.admin, { filename: "photo.png", mimeType: "image/png", bytes: new Uint8Array([1, 2, 3]) });
    expect(bad.document.status).toBe("failed");
    expect(bad.entry).toBeNull();
  });
});

describe("website ingestion", () => {
  it("crawls same-origin pages, respects robots.txt and updates in place", async () => {
    const t = await makeTenant(engine);
    const r = await engine.website.ingest(t.admin, { url: "https://marina.example/", maxPages: 5, publish: true });
    const byUrl = Object.fromEntries(r.pages.map((p) => [p.url, p.outcome]));
    expect(byUrl).toMatchObject({
      "https://marina.example/": "created",
      "https://marina.example/fuel": "created",
      "https://marina.example/private/admin": "skipped",
    });
    expect(Object.keys(byUrl)).not.toContain("https://other.example/x");

    const again = await engine.website.ingest(t.admin, { url: "https://marina.example/", maxPages: 5, publish: true });
    expect(again.pages.find((p) => p.url === "https://marina.example/fuel")?.outcome).toBe("unchanged");

    const answer = await engine.chat.sendVisitorMessage(t.visitor, { message: "When is the fuel dock open for diesel?" }, {});
    expect(answer.message.sources[0]).toMatchObject({ title: "Fuel dock", url: "https://marina.example/fuel" });
  });
});
