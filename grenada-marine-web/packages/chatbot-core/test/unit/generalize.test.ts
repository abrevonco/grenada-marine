import { describe, expect, it } from "vitest";
import { generalizeUnknownNames, vocabularyCandidates } from "../../src/application/generalize";

const known = new Set(["service", "haul", "store", "hurricane", "season", "engine", "fix", "volvo", "penta", "repair", "catamarans", "sailboats"]);

describe("generalizeUnknownNames", () => {
  it("replaces an unknown make with a generic noun", () => {
    expect(generalizeUnknownNames("Can you service my Beneteau?", known)).toBe("Can you service my boat?");
  });

  it("takes model numbers and multi-word names with it", () => {
    expect(generalizeUnknownNames("Can you haul a Leopard 45?", known)).toBe("Can you haul a boat?");
    expect(generalizeUnknownNames("Can you store a Fountaine Pajot for hurricane season?", known)).toBe(
      "Can you store a boat for hurricane season?",
    );
  });

  it("keeps names the knowledge mentions", () => {
    expect(generalizeUnknownNames("Can you fix the Volvo Penta engine on my Hallberg-Rassy?", known)).toBe(
      "Can you fix the Volvo Penta engine on my boat?",
    );
  });

  it("leaves questions without unknown names alone", () => {
    expect(generalizeUnknownNames("Can you service my boat?", known)).toBeNull();
    expect(generalizeUnknownNames("Beneteau owners welcome?", known)).toBeNull(); // first word is not treated as a name
  });

  it("does not turn unrelated questions into boat questions", () => {
    expect(generalizeUnknownNames("Who won the World Cup?", known)).toBeNull();
    expect(generalizeUnknownNames("How much is Bitcoin worth?", known)).toBeNull();
    // A known name alone ("World", e.g. from a chandlery's name) does not count.
    expect(generalizeUnknownNames("Who won the World Cup?", new Set([...known, "world"]))).toBeNull();
  });
});

describe("vocabularyCandidates", () => {
  it("collects names and key words", () => {
    expect(vocabularyCandidates("Can you service my Leopard 45?")).toEqual(["leopard", "service", "45"]);
  });
});
