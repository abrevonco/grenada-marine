import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ChatbotSession } from "../../src";
import { TEST_APP_URL } from "../env";
import { FAKE_EMBEDDER_CONFIG, testEngine, uniqueSlug } from "../helpers";

/**
 * Two tenants with overlapping content. Nothing one tenant does may read,
 * change or reveal the other's data — through the engine or through raw
 * SQL as the runtime role.
 */
describe("tenant isolation", () => {
  const { engine } = testEngine();
  const raw = postgres(TEST_APP_URL, { max: 1, onnotice: () => {} });
  let a: ChatbotSession;
  let b: ChatbotSession;
  let aKeys: { adminKey: string; chatKey: string; tenantId: string };
  let bEntryId: string;
  let bConversationId: string;

  beforeAll(async () => {
    aKeys = await engine.provisionTenant({ slug: uniqueSlug("a"), name: "Yard A", config: FAKE_EMBEDDER_CONFIG });
    const bKeys = await engine.provisionTenant({ slug: uniqueSlug("b"), name: "Yard B", config: FAKE_EMBEDDER_CONFIG });
    a = await engine.connect(aKeys.adminKey);
    b = await engine.connect(bKeys.adminKey);

    await a.createKnowledge({ kind: "manual", title: "Haul-out price", content: "Yard A hauls boats for US$10 per foot.", status: "published" });
    const bEntry = await b.createKnowledge({ kind: "manual", title: "Haul-out price", content: "Yard B secret rate: hauls cost US$99 per foot.", status: "published" });
    bEntryId = bEntry.id;
    bConversationId = (await b.sendMessage({ message: "What is the haul-out price per foot?" })).conversationId;
  });

  afterAll(async () => {
    await raw.end();
    await engine.close();
  });

  it("retrieves only the caller's knowledge", async () => {
    const reply = await a.sendMessage({ message: "What is the haul-out price per foot?" });
    expect(reply.message.confident).toBe(true);
    expect(reply.message.text).toContain("US$10");
    expect(JSON.stringify(reply)).not.toContain("US$99");
    expect(reply.message.citations.every((c) => c.entryId !== bEntryId)).toBe(true);
  });

  it("lists only the caller's entries", async () => {
    const entries = await a.listKnowledge();
    expect(entries).toHaveLength(1);
    expect(entries[0].content).toContain("Yard A");
  });

  it("treats another tenant's ids as not found", async () => {
    await expect(a.getKnowledge(bEntryId)).rejects.toMatchObject({ code: "not_found" });
    await expect(a.updateKnowledge(bEntryId, { title: "pwned" })).rejects.toMatchObject({ code: "not_found" });
    await expect(a.archiveKnowledge(bEntryId)).rejects.toMatchObject({ code: "not_found" });
    await expect(a.deleteKnowledge(bEntryId)).rejects.toMatchObject({ code: "not_found" });
    await expect(a.getConversation(bConversationId)).rejects.toMatchObject({ code: "not_found" });
    expect((await b.getKnowledge(bEntryId)).title).toBe("Haul-out price");
  });

  it("does not continue another tenant's conversation", async () => {
    const reply = await a.sendMessage({ message: "Hello there, what is the price?", conversationId: bConversationId });
    expect(reply.conversationId).not.toBe(bConversationId);
    expect((await b.getConversation(bConversationId)).messages).toHaveLength(2);
  });

  it("returns no rows to the runtime role without a tenant context", async () => {
    for (const table of ["tenants", "tenant_config", "knowledge_entries", "knowledge_chunks", "conversations", "messages", "unanswered_questions"]) {
      const rows = await raw.unsafe(`select count(*)::int as n from chatbot.${table}`);
      expect(rows[0].n, table).toBe(0);
    }
  });

  it("returns only the current tenant's rows to raw SQL in a tenant context", async () => {
    const rows = await raw.begin(async (tx) => {
      await tx`select set_config('app.tenant_id', ${aKeys.tenantId}, true)`;
      return tx`select distinct tenant_id from chatbot.knowledge_chunks`;
    });
    expect(rows.map((r) => r.tenant_id)).toEqual([aKeys.tenantId]);
  });

  it("refuses writes that name another tenant", async () => {
    await expect(
      raw.begin(async (tx) => {
        await tx`select set_config('app.tenant_id', ${aKeys.tenantId}, true)`;
        const [{ tenant_id }] = await tx`select tenant_id from chatbot.conversations limit 1`;
        const other = (await b.publicConfig()) && bConversationId;
        await tx`insert into chatbot.messages (tenant_id, conversation_id, role, content) values (${tenant_id}, ${other}, 'user', 'x')`;
      }),
    ).rejects.toThrow();
  });

  it("does not let the runtime role read API key hashes", async () => {
    await expect(raw`select key_hash from chatbot.api_keys`).rejects.toThrow(/permission denied/);
  });

  it("rejects chat keys for admin operations and unknown keys entirely", async () => {
    const chat = await engine.connect(aKeys.chatKey);
    await expect(chat.listKnowledge()).rejects.toMatchObject({ code: "forbidden" });
    await expect(engine.connect("abv_sk_" + "x".repeat(32))).rejects.toMatchObject({ code: "unauthorized" });
    await expect(engine.connect(undefined)).rejects.toMatchObject({ code: "unauthorized" });
  });

  it("enforces chat key origin allowlists", async () => {
    const restricted = await a.createApiKey("chat", ["https://yard-a.example"]);
    await expect(engine.connect(restricted, "https://evil.example")).rejects.toMatchObject({ code: "forbidden" });
    await expect(engine.connect(restricted, null)).rejects.toMatchObject({ code: "forbidden" });
    const ok = await engine.connect(restricted, "https://yard-a.example");
    expect(ok.auth.tenantId).toBe(aKeys.tenantId);
  });
});
