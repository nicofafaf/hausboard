import { describe, expect, it } from "vitest";
import { EVENT_CARDS, INTERNAL_EVENT_IDS, drawEvent } from "./events";

describe("Ereigniskarten", () => {
  it("hat 30 Karten mit eindeutigen Kennungen", () => {
    expect(EVENT_CARDS).toHaveLength(30);
    expect(new Set(EVENT_CARDS.map((card) => card.id)).size).toBe(30);
  });

  it("markiert genau zehn familieninterne Karten", () => {
    expect(INTERNAL_EVENT_IDS).toHaveLength(10);
    for (const card of EVENT_CARDS.filter((entry) => entry.internal)) {
      expect(card.text).toContain("Platzhalter");
    }
  });

  it("zieht bei gleicher Zahl dieselbe Karte", () => {
    const first = drawEvent("seed", 1, 0, 0.42);
    const second = drawEvent("seed", 1, 0, 0.42);
    expect(first.id).toBe(second.id);
  });

  it("deckt über viele Züge alle Karten ab", () => {
    const seen = new Set<string>();
    for (let round = 1; round <= 4; round += 1) {
      for (let turn = 0; turn < 8; turn += 1) {
        for (const random of [0, 0.2, 0.4, 0.6, 0.8]) {
          seen.add(drawEvent("abend", round, turn, random).id);
        }
      }
    }
    expect(seen.size).toBe(30);
  });
});
