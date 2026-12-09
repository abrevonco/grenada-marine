import { describe, expect, it } from "vitest";
import { chunkEntry } from "../../src/application/chunker";
import { searchQueryCandidates } from "../../src/application/follow-up";
import { keyTerms, sentenceUnits, joinUnits, stem } from "../../src/application/text";
import { excerpt, fallbackText } from "../../src/application/strategies/extractive";
import { resolveStrategy } from "../../src/application/strategies/resolve";
import type { AnswerStrategy } from "../../src/domain/types";

describe("stem / keyTerms", () => {
  it("conflates common inflections", () => {
    expect(new Set(["haul", "hauls", "hauled", "hauling"].map(stem))).toEqual(new Set(["haul"]));
    expect(stem("catamarans")).toBe("catamaran");
    expect(stem("batteries")).toBe("battery");
  });

  it("drops stopwords and keeps numbers", () => {
    expect(keyTerms("How much is it for a 45 ft boat?")).toEqual(["45", "ft", "boat"]);
  });
});

describe("sentence units", () => {
  it("splits on sentences and lines and joins back", () => {
    const text = "First one. Second one.\nLine item: $5\nAnother. Last";
    const units = sentenceUnits(text);
    expect(units.map((u) => u.text)).toEqual(["First one.", "Second one.", "Line item: $5", "Another.", "Last"]);
    expect(joinUnits(units)).toBe("First one. Second one.\nLine item: $5\nAnother. Last");
  });
});

describe("chunkEntry", () => {
  it("keeps short content in one chunk headed by the title", () => {
    expect(chunkEntry("Hours", "Open 8 to 5.")).toEqual([{ ord: 0, heading: "Hours", text: "Open 8 to 5." }]);
  });

  it("starts a new chunk per markdown section and prefixes the heading", () => {
    const chunks = chunkEntry("Yard", "Intro text.\n\n## Storage\nCradles.\n\n## Launch\nMon-Fri.");
    expect(chunks.map((c) => c.heading)).toEqual(["Yard", "Yard — Storage", "Yard — Launch"]);
  });

  it("packs paragraphs up to the limit with sentence overlap", () => {
    const para = (n: number) => `Paragraph ${n} sentence one. Paragraph ${n} ends here.`;
    const content = [1, 2, 3, 4, 5, 6].map(para).join("\n\n");
    const chunks = chunkEntry("T", content, { maxChars: 120, overlapChars: 40 });
    expect(chunks.length).toBeGreaterThan(2);
    for (const c of chunks) expect(c.text.length).toBeLessThanOrEqual(120 + 40);
    expect(chunks[1].text.startsWith("Paragraph 2 ends here.") || chunks[1].text.includes("Paragraph 3")).toBe(true);
    expect(chunks.map((c) => c.ord)).toEqual(chunks.map((_, i) => i));
  });

  it("splits oversized paragraphs on sentences", () => {
    const long = Array.from({ length: 30 }, (_, i) => `Sentence number ${i} is here.`).join(" ");
    const chunks = chunkEntry("T", long, { maxChars: 200, overlapChars: 0 });
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((c) => c.text.length <= 200)).toBe(true);
  });
});

describe("searchQueryCandidates", () => {
  const history = [
    { role: "user" as const, content: "What does a haul-out cost?" },
    { role: "assistant" as const, content: "..." },
  ];

  it("uses the question alone without history", () => {
    expect(searchQueryCandidates("Office hours?", [])).toEqual(["Office hours?"]);
  });

  it("combines referential follow-ups with the previous question", () => {
    expect(searchQueryCandidates("and for a catamaran is it more expensive than that?", history)).toEqual([
      "What does a haul-out cost? and for a catamaran is it more expensive than that?",
    ]);
  });

  it("tries short questions both ways", () => {
    expect(searchQueryCandidates("Office hours?", history)).toEqual([
      "Office hours?",
      "What does a haul-out cost? Office hours?",
    ]);
  });

  it("leaves long standalone questions alone", () => {
    const q = "Do you have customs and immigration clearance on site at the yard?";
    expect(searchQueryCandidates(q, history)).toEqual([q]);
  });
});

describe("excerpt", () => {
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

describe("fallbackText", () => {
  it("adds contacts when configured", () => {
    expect(fallbackText({ fallbackMessage: "Not sure.", contactEmail: "a@b.c", contactPhone: null })).toBe(
      "Not sure. You can reach the team at a@b.c.",
    );
  });
});

describe("resolveStrategy", () => {
  const extractive = { mode: "extractive" } as AnswerStrategy;
  const llm = { mode: "llm" } as AnswerStrategy;

  it("never gives a free tenant the LLM strategy", () => {
    expect(resolveStrategy("free", "llm", { extractive, llm })).toBe(extractive);
  });

  it("gives a paid tenant its configured strategy when registered", () => {
    expect(resolveStrategy("paid", "llm", { extractive, llm })).toBe(llm);
  });

  it("falls back to extractive when no LLM provider is registered", () => {
    expect(resolveStrategy("paid", "llm", { extractive })).toBe(extractive);
  });
});
