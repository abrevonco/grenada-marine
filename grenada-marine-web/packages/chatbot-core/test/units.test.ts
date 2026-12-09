import { describe, expect, it } from "vitest";
import { excerpt, inStatedRange, qaMatches } from "../src/chat/strategies/excerpt";
import { findUnsupportedFacts } from "../src/chat/strategies/llm-strategy";
import { decideAnswerMode, effectiveLimits } from "../src/billing/entitlements";
import type { RetrievedPassage } from "../src/domain/types";
import { parseHtml } from "../src/infrastructure/documents/html";
import { isPrivateAddress } from "../src/infrastructure/documents/page-fetcher";
import { chunkText, splitSentences } from "../src/knowledge/processing/chunking";
import { isFollowUp } from "../src/retrieval/retrieval-service";
import { DEFAULT_TENANT_CONFIG, normalizeConfig } from "../src/tenants/config";

describe("chunking", () => {
  it("keeps headings with their paragraphs", () => {
    const chunks = chunkText("# Storage\n\nBoats are strapped down.\n\n# Rates\n\nStorage is charged per foot per day.");
    expect(chunks).toEqual([
      { heading: "Storage", content: "Boats are strapped down." },
      { heading: "Rates", content: "Storage is charged per foot per day." },
    ]);
  });

  it("splits long text near the target size without losing content", () => {
    const para = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} talks about boat storage in the yard.`).join(" ");
    const chunks = chunkText(para, { targetChars: 300, maxChars: 500 });
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(480);
    expect(chunks.map((c) => c.content).join(" ").replace(/\s+/g, " ")).toBe(para);
  });

  it("does not split sentences on abbreviations", () => {
    expect(splitSentences("Bring papers, e.g. Registration documents. The lift is 70 tons. Max beam is 31 ft.")).toEqual([
      "Bring papers, e.g. Registration documents.",
      "The lift is 70 tons.",
      "Max beam is 31 ft.",
    ]);
  });
});

describe("extractive excerpt", () => {
  it("returns the sentences that match the question", () => {
    const passage =
      "The yard covers ten acres. The Marine Travelift lifts up to 70 tons. Maximum beam is 31 feet. The restaurant opens at 8 am. " +
      "Wi-Fi is available across the yard. Showers and laundry are near the office. There is a chandlery on site. Security patrols at night.";
    const ex = excerpt("What is the maximum beam the travelift can lift?", passage);
    expect(ex).toContain("Maximum beam is 31 feet");
    expect(ex).not.toContain("Security patrols");
  });
});

describe("excerpt (verbatim windows)", () => {
  const text =
    "The yard opens Monday to Friday. Hauls need 30 days' notice. A deposit of US$500 secures a monohull haul date. Multihulls pay US$700.";

  it("returns the verbatim sentences that best cover the question", () => {
    const out = excerpt("What deposit is needed for a monohull haul?", text);
    expect(out).toContain("A deposit of US$500 secures a monohull haul date.");
    expect(text).toContain(out.split(" Multihulls")[0]);
  });

  it("falls back to the passage opening when nothing overlaps", () => {
    expect(excerpt("zzz", text).startsWith("The yard opens Monday to Friday.")).toBe(true);
  });
});

describe("numeric ranges", () => {
  it("recognises stated ranges", () => {
    expect(inStatedRange(52, "Haul & launch, 50 – 54 ft: $8.00 / ft.")).toBe(true);
    expect(inStatedRange(49, "Haul & launch, 50 – 54 ft: $8.00 / ft.")).toBe(false);
    expect(inStatedRange(30, "Up to 35 ft: $0.50 / ft / day.")).toBe(true);
    expect(inStatedRange(60, "56 ft and above: $0.75 / ft / day.")).toBe(true);
    expect(inStatedRange(50, "56 ft and above: $0.75 / ft / day.")).toBe(false);
  });

  it("picks the rate row whose range contains the boat length", () => {
    const rates = [
      "Haul & launch (combined), 0 – 49 ft: $7.50 / ft.",
      "Haul & launch (combined), 50 – 54 ft: $8.00 / ft.",
      "On haul-out, Chocking: Monohull $1.50 / ft, Multihull $1.50 / ft.",
    ].join("\n");
    expect(excerpt("What does it cost to haul a 52 ft monohull?", rates)).toBe(
      "Haul & launch (combined), 50 – 54 ft: $8.00 / ft.",
    );
  });
});

describe("qaMatches", () => {
  const faq = (title: string, aliases: string[] = []) =>
    ({ kind: "faq", title, aliases, similarity: 0.7 }) as never;

  it("rejects a Q&A that only shares broad words with the question", () => {
    expect(qaMatches("Can you service my Beneteau?", faq("Can boat owners do their own DIY work on their boat in the yard?"))).toBe(false);
  });

  it("accepts the question or any listed wording", () => {
    expect(qaMatches("What are your office hours?", faq("Office hours?", ["When are you open?"]))).toBe(true);
    expect(qaMatches("when are you open", faq("Office hours?", ["When are you open?"]))).toBe(true);
  });
});

describe("grounding guard", () => {
  const passages = [
    { title: "Deposit", url: null, content: "Deposit: US$500 for monohulls, US$1,700 for large multihulls. Call +1 473 443 1667 or email office@example.com." },
  ] as RetrievedPassage[];

  it("accepts figures that appear in the passages", () => {
    expect(findUnsupportedFacts("The deposit is US$500 [1], or $1,700 for big cats. Call +1 473 443 1667.", passages)).toEqual([]);
  });

  it("flags invented prices, emails and phone numbers", () => {
    expect(findUnsupportedFacts("It costs $650. Email sales@example.com or call 555 123 4567.", passages)).toEqual([
      "$650",
      "sales@example.com",
      "555 123 4567",
    ]);
  });
});

describe("entitlements", () => {
  const providers = [{ id: "ollama", defaultModel: "llama3.2" }];
  const llmConfig = { ...DEFAULT_TENANT_CONFIG, answering: { ...DEFAULT_TENANT_CONFIG.answering, mode: "llm" as const } };

  it("never gives free tenants the LLM", () => {
    const d = decideAnswerMode({ plan: "free", config: llmConfig, availableProviders: providers, tokensUsedThisMonth: 0 });
    expect(d.mode).toBe("extractive");
    expect(d.reason).toMatch(/paid plan/);
  });

  it("gives paid tenants the LLM until the token budget is used", () => {
    expect(decideAnswerMode({ plan: "paid", config: llmConfig, availableProviders: providers, tokensUsedThisMonth: 0 })).toMatchObject({
      mode: "llm",
      provider: "ollama",
      model: "llama3.2",
    });
    const capped = { ...llmConfig, limits: { monthlyMessageLimit: null, monthlyTokenLimit: 1000 } };
    expect(decideAnswerMode({ plan: "paid", config: capped, availableProviders: providers, tokensUsedThisMonth: 1000 }).mode).toBe("extractive");
    expect(effectiveLimits("paid", capped).monthlyTokenLimit).toBe(1000);
  });

  it("falls back when no provider is configured", () => {
    expect(decideAnswerMode({ plan: "paid", config: llmConfig, availableProviders: [], tokensUsedThisMonth: 0 }).reason).toMatch(/No LLM provider/);
  });
});

describe("follow-up detection", () => {
  it.each([
    ["how much is it?", true],
    ["and for catamarans?", true],
    ["What is the haul reservation deposit for a catamaran?", false],
    ["how much is a haul out", false],
  ])("%s → %s", (q, expected) => expect(isFollowUp(q)).toBe(expected));
});

describe("config normalisation", () => {
  it("repairs partial or invalid stored config", () => {
    const c = normalizeConfig({ assistant: { name: "Harbour Help" }, retrieval: { topK: 999 }, unknown: 1 });
    expect(c.assistant.name).toBe("Harbour Help");
    expect(c.assistant.greeting).toBe(DEFAULT_TENANT_CONFIG.assistant.greeting);
    expect(c.retrieval).toEqual(DEFAULT_TENANT_CONFIG.retrieval);
  });
});

describe("html extraction", () => {
  it("keeps main content and drops chrome", () => {
    const page = parseHtml(
      `<html><head><title>Rates | Yard</title><meta name="description" content="Yard prices"></head><body>
       <nav><a href="/a">Nav link</a></nav><main><h1>Yard rates</h1><p>Storage is US$0.95 per foot&nbsp;per day.</p>
       <ul><li>Haul</li><li>Launch</li></ul><script>alert(1)</script></main><footer>Footer</footer></body></html>`,
      "https://example.com/rates",
    );
    expect(page.title).toBe("Rates | Yard");
    expect(page.text).toContain("# Yard rates");
    expect(page.text).toContain("Storage is US$0.95 per foot per day.");
    expect(page.text).toContain("- Haul");
    expect(page.text).not.toMatch(/Nav link|alert|Footer/);
    expect(page.links).toEqual(["https://example.com/a"]);
  });
});

describe("SSRF guard", () => {
  it.each([
    ["127.0.0.1", true],
    ["10.1.2.3", true],
    ["169.254.169.254", true],
    ["192.168.0.10", true],
    ["::1", true],
    ["::ffff:127.0.0.1", true],
    ["fd00::1", true],
    ["8.8.8.8", false],
    ["2606:4700::1111", false],
  ])("%s private=%s", (ip, expected) => expect(isPrivateAddress(ip)).toBe(expected));
});
