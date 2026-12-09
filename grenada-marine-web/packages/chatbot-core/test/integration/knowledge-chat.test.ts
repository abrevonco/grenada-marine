import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ChatbotError, handleRequest, type ChatbotSession, type Embedder } from "../../src";
import { FAKE_EMBEDDER_CONFIG, testEngine, uniqueSlug } from "../helpers";

describe("knowledge lifecycle, chat and unanswered questions", () => {
  const { engine, embedder } = testEngine();
  let admin: ChatbotSession;
  let keys: { adminKey: string; chatKey: string };

  beforeAll(async () => {
    keys = await engine.provisionTenant({
      slug: uniqueSlug("yard"),
      name: "Test Yard",
      config: {
        ...FAKE_EMBEDDER_CONFIG,
        suggestedQuestions: ["What are your office hours?"],
        fallbackMessage: "I don't have that information.",
        contactEmail: "office@yard.example",
      },
    });
    admin = await engine.connect(keys.adminKey);
  });

  afterAll(() => engine.close());

  it("indexes only published entries", async () => {
    const draft = await admin.createKnowledge({
      kind: "policy",
      title: "Pets policy",
      content: "Dogs are welcome in the yard on a lead.",
    });
    expect(draft.status).toBe("draft");
    expect(draft.chunkCount).toBe(0);

    let reply = await admin.sendMessage({ message: "Are dogs welcome in the yard on a lead?" });
    expect(reply.message.confident).toBe(false);

    const published = await admin.publishKnowledge(draft.id);
    expect(published.chunkCount).toBe(1);
    reply = await admin.sendMessage({ message: "Are dogs welcome in the yard on a lead?" });
    expect(reply.message.confident).toBe(true);
    expect(reply.message.text).toContain("Dogs are welcome in the yard on a lead.");
    expect(reply.message.citations[0]).toMatchObject({ entryId: draft.id, title: "Pets policy" });

    const archived = await admin.archiveKnowledge(draft.id);
    expect(archived.chunkCount).toBe(0);
    reply = await admin.sendMessage({ message: "Are dogs welcome in the yard on a lead?" });
    expect(reply.message.confident).toBe(false);
  });

  it("re-embeds on edit only when the text changed", async () => {
    const entry = await admin.createKnowledge({
      kind: "manual",
      title: "Fuel dock",
      content: "Diesel is available at the fuel dock.",
      status: "published",
    });
    const before = embedder.calls;
    await admin.updateKnowledge(entry.id, { category: "Facilities" });
    expect(embedder.calls).toBe(before);
    await admin.updateKnowledge(entry.id, { content: "Diesel and petrol are available at the fuel dock." });
    expect(embedder.calls).toBe(before + 1);

    const reply = await admin.sendMessage({ message: "Is petrol available at the fuel dock?" });
    expect(reply.message.text).toContain("petrol");
  });

  it("answers Q&A entries with the stored answer verbatim", async () => {
    await admin.createKnowledge({
      kind: "qa",
      title: "Liveaboard",
      question: "Can I live aboard my boat in the yard?",
      content: "Yes, living aboard on the hard is allowed with a daily liveaboard fee.",
      status: "published",
    });
    const reply = await admin.sendMessage({ message: "Can I live aboard my boat in the yard?" });
    expect(reply.message.text).toBe("Yes, living aboard on the hard is allowed with a daily liveaboard fee.");
    expect(reply.message.answerMode).toBe("extractive");
  });

  it("falls back honestly and records unanswered questions, grouping repeats", async () => {
    const first = await admin.sendMessage({ message: "Do you rent jet skis to visitors?" });
    expect(first.message.confident).toBe(false);
    expect(first.message.text).toBe("I don't have that information. You can reach the team at office@yard.example.");
    expect(first.message.citations).toEqual([]);
    expect(first.message.suggestions).toContain("What are your office hours?");

    await admin.sendMessage({ message: "Do you rent jet skis to visitors?" });
    const open = await admin.listUnanswered();
    const jetSki = open.find((q) => q.sampleText.includes("jet skis"));
    expect(jetSki?.occurrences).toBe(2);

    const entry = await admin.createKnowledge({
      kind: "qa",
      title: "Jet skis",
      question: "Do you rent jet skis to visitors?",
      content: "No, we do not rent jet skis.",
      status: "published",
    });
    const resolved = await admin.resolveUnanswered(jetSki!.id, { entryId: entry.id });
    expect(resolved).toMatchObject({ status: "resolved", resolvedEntryId: entry.id });
    expect((await admin.listUnanswered()).find((q) => q.id === jetSki!.id)).toBeUndefined();

    const now = await admin.sendMessage({ message: "Do you rent jet skis to visitors?" });
    expect(now.message.text).toBe("No, we do not rent jet skis.");
  });

  it("answers off-topic questions with the scope message and does not log them", async () => {
    await admin.updateConfig({
      offTopicExamples: ["What is the weather forecast for tomorrow?"],
      outOfScopeMessage: "I only answer questions about the yard.",
    });
    const reply = await admin.sendMessage({ message: "What is the weather forecast for tomorrow?" });
    expect(reply.message).toMatchObject({
      outcome: "out_of_scope",
      confident: false,
      text: "I only answer questions about the yard.",
      citations: [],
    });
    expect((await admin.listUnanswered()).some((q) => q.sampleText.includes("weather"))).toBe(false);

    // A confident business answer always wins over the off-topic check.
    await admin.createKnowledge({
      kind: "qa",
      title: "Hurricane forecast",
      question: "What is the weather forecast policy for hurricanes?",
      content: "We follow the national hurricane forecast and secure every boat before a storm.",
      status: "published",
    });
    const business = await admin.sendMessage({ message: "What is the weather forecast policy for hurricanes?" });
    expect(business.message.outcome).toBe("answered");
  });

  it("keeps conversation history and uses it for follow-ups", async () => {
    await admin.createKnowledge({
      kind: "manual",
      title: "Haul-out rates",
      content: "Monohull haul and launch costs US$20 per foot. Catamaran haul and launch costs US$30 per foot.",
      status: "published",
    });
    const first = await admin.sendMessage({ message: "What does a haul and launch cost per foot?" });
    const follow = await admin.sendMessage({ message: "and for a catamaran?", conversationId: first.conversationId });
    expect(follow.conversationId).toBe(first.conversationId);
    expect(follow.message.searchQuery).toContain("haul and launch");
    expect(follow.message.text).toContain("Catamaran haul and launch costs US$30 per foot.");

    const conversation = await admin.getConversation(first.conversationId);
    expect(conversation.messages.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
  });

  it("validates input and reports typed errors", async () => {
    await expect(admin.createKnowledge({ kind: "qa", title: "x", content: "y" })).rejects.toMatchObject({
      code: "invalid_request",
    });
    await expect(admin.sendMessage({ message: "" })).rejects.toBeInstanceOf(ChatbotError);
    await expect(admin.getKnowledge("not-a-uuid")).rejects.toMatchObject({ code: "not_found" });
  });

  it("leaves entries unchanged when the embedding service is down", async () => {
    const entry = await admin.createKnowledge({ kind: "manual", title: "Wi-Fi", content: "Free Wi-Fi in the yard." });
    const broken: Embedder = {
      model: embedder.model,
      dimensions: embedder.dimensions,
      embed: async () => {
        throw new ChatbotError("embedding_unavailable", "down");
      },
    };
    const { createChatbotEngine } = await import("../../src");
    const { TEST_APP_URL } = await import("../env");
    const offline = createChatbotEngine({ databaseUrl: TEST_APP_URL, embedder: broken, maxConnections: 1 });
    try {
      const session = await offline.connect(keys.adminKey);
      await expect(session.publishKnowledge(entry.id)).rejects.toMatchObject({ code: "embedding_unavailable" });
      expect((await admin.getKnowledge(entry.id)).status).toBe("draft");
    } finally {
      await offline.close();
    }
  });

  it("serves the API through the transport-agnostic router", async () => {
    const call = (method: string, path: string, body?: unknown, key = keys.adminKey) =>
      handleRequest(
        engine,
        { method, path, query: new URLSearchParams(), authorization: `Bearer ${key}`, origin: null, body },
        () => {},
      );

    const created = await call("POST", "/knowledge", { kind: "manual", title: "Laundry", content: "Laundry is on site." });
    expect(created.status).toBe(201);
    const id = (created.body as { id: string }).id;
    expect((await call("POST", `/knowledge/${id}/publish`)).status).toBe(200);
    expect((await call("GET", "/config/public", undefined, keys.chatKey)).body).toMatchObject({ name: "Test Yard" });
    expect((await call("GET", "/knowledge", undefined, keys.chatKey)).status).toBe(403);
    expect((await call("GET", "/knowledge", undefined, "nope")).status).toBe(401);
    expect((await call("DELETE", "/config")).status).toBe(405);
    expect((await call("GET", "/nothing")).status).toBe(404);
    const msg = await call("POST", "/messages", { message: "Is laundry on site?" }, keys.chatKey);
    expect(msg.status).toBe(200);
    expect((msg.body as { message: { text: string } }).message.text).toContain("Laundry is on site.");
    expect((await call("POST", "/messages", { nope: 1 }, keys.chatKey)).status).toBe(400);
  });
});
