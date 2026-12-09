import { describe, expect, it } from "vitest";
import { searchQueryCandidates } from "../src/retrieval/follow-up";
import { keyTerms, sentenceUnits, joinUnits, stem } from "../src/retrieval/text";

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

  it("does not split after abbreviations", () => {
    expect(sentenceUnits("We run transport to St. George's daily. Call Dr. Smith.").map((u) => u.text)).toEqual([
      "We run transport to St. George's daily.",
      "Call Dr. Smith.",
    ]);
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

  it("searches short standalone questions on their own", () => {
    expect(searchQueryCandidates("Office hours?", history)).toEqual(["Office hours?"]);
    const dog = [{ role: "user" as const, content: "can I bring my dog" }];
    expect(searchQueryCandidates("Where is the marina", dog)).toEqual(["Where is the marina"]);
    expect(searchQueryCandidates("whats my name", history)).toEqual(["whats my name"]);
    expect(searchQueryCandidates("For how long can I store my boat?", history)).toEqual([
      "For how long can I store my boat?",
    ]);
  });

  it("keeps the whole topic across a chain of follow-ups", () => {
    const chain = [
      { role: "user" as const, content: "What does a haul-out cost for a 40 ft boat?" },
      { role: "assistant" as const, content: "...", searchQuery: "What does a haul-out cost for a 40 ft boat?" },
      { role: "user" as const, content: "and for a catamaran?" },
      {
        role: "assistant" as const,
        content: "...",
        searchQuery: "What does a haul-out cost for a 40 ft boat? and for a catamaran?",
      },
    ];
    expect(searchQueryCandidates("what about storage?", chain)).toEqual([
      "What does a haul-out cost for a 40 ft boat? and for a catamaran? what about storage?",
    ]);
  });

  it("combines elliptical and pronoun follow-ups", () => {
    expect(searchQueryCandidates("for a catamaran?", history)).toEqual([
      "What does a haul-out cost? for a catamaran?",
    ]);
    expect(searchQueryCandidates("what about storage?", history)).toEqual([
      "What does a haul-out cost? what about storage?",
    ]);
    expect(searchQueryCandidates("how much is it?", history)).toEqual([
      "What does a haul-out cost? how much is it?",
    ]);
  });

  it("leaves long standalone questions alone", () => {
    const q = "Do you have customs and immigration clearance on site at the yard?";
    expect(searchQueryCandidates(q, history)).toEqual([q]);
  });
});
