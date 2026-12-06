import { describe, expect, it } from "vitest";
import { EVENING_PROMPTS, shufflePrompts } from "./deck";

describe("Abendspiel-Karten", () => {
  it("hat genug Karten für einen Abend und keine doppelten IDs", () => {
    expect(EVENING_PROMPTS.length).toBeGreaterThanOrEqual(40);
    const ids = EVENING_PROMPTS.map((prompt) => prompt.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("jede Karte ist lesbar und hat einen Tag", () => {
    for (const prompt of EVENING_PROMPTS) {
      expect(prompt.text.trim().length).toBeGreaterThan(10);
      expect(prompt.tag.trim().length).toBeGreaterThan(1);
    }
  });

  it("mischt ohne Karten zu verlieren oder zu verdoppeln", () => {
    const shuffled = shufflePrompts(EVENING_PROMPTS, () => 0.42);
    expect(shuffled).toHaveLength(EVENING_PROMPTS.length);
    expect(new Set(shuffled.map((prompt) => prompt.id)).size).toBe(EVENING_PROMPTS.length);
  });

  it("bleibt auch bei randvollem Zufall im gültigen Bereich", () => {
    const shuffled = shufflePrompts(EVENING_PROMPTS, () => 1);
    expect(shuffled).toHaveLength(EVENING_PROMPTS.length);
    expect(shuffled.every((prompt) => prompt !== undefined)).toBe(true);
  });
});
