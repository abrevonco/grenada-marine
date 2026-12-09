import { describe, expect, it } from "vitest";
import { chunkEntry } from "../src/knowledge/processing/entry-chunker";

describe("chunkEntry", () => {
  it("keeps short content in one chunk headed by the title", () => {
    expect(chunkEntry("Hours", "Open 8 to 5.")).toEqual([{ ord: 0, heading: "Hours", text: "Open 8 to 5." }]);
  });

  it("packs small markdown sections together, keeping their headings in the text", () => {
    const chunks = chunkEntry("Yard", "Intro text.\n\n## Storage\nCradles.\n\n## Launch\nMon-Fri.");
    expect(chunks).toEqual([{ ord: 0, heading: "Yard", text: "Intro text.\n\nStorage\nCradles.\n\nLaunch\nMon-Fri." }]);
  });

  it("gives an oversized section its own chunks headed by title and section", () => {
    const big = Array.from({ length: 8 }, (_, i) => `Storage paragraph ${i} has some words in it.`).join("\n\n");
    const chunks = chunkEntry("Yard", `Intro text.\n\n## Storage\n${big}\n\n## Launch\nMon-Fri.`, { maxChars: 150 });
    expect(chunks[0]).toMatchObject({ heading: "Yard", text: "Intro text." });
    expect(chunks.slice(1, -1).every((c) => c.heading === "Yard — Storage")).toBe(true);
    expect(chunks.at(-1)).toMatchObject({ heading: "Yard", text: "Launch\nMon-Fri." });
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
