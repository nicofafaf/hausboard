import { describe, expect, it } from "vitest";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_TERMS,
  activityDeck,
  normalizeTerm,
  type ActivityCategory,
} from "./pool";

const BY_CATEGORY = (category: ActivityCategory) =>
  ACTIVITY_TERMS.filter((entry) => entry.category === category);

describe("Activity-Begriffspool", () => {
  it("hat je Kategorie mindestens 150 Begriffe", () => {
    for (const category of ACTIVITY_CATEGORIES) {
      expect(BY_CATEGORY(category).length).toBeGreaterThanOrEqual(150);
    }
  });

  it("teilt jede Kategorie in leicht und schwer", () => {
    for (const category of ACTIVITY_CATEGORIES) {
      const leicht = BY_CATEGORY(category).filter((entry) => entry.difficulty === "leicht");
      const schwer = BY_CATEGORY(category).filter((entry) => entry.difficulty === "schwer");
      expect(leicht.length).toBeGreaterThanOrEqual(60);
      expect(schwer.length).toBeGreaterThanOrEqual(60);
    }
  });

  it("hat keine doppelten Kennungen und keine doppelten Begriffe", () => {
    const ids = ACTIVITY_TERMS.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    const terms = ACTIVITY_TERMS.map((entry) => normalizeTerm(entry.term));
    expect(new Set(terms).size).toBe(terms.length);
  });

  it("enthält saubere, kurze Begriffe ohne Emojis, Ziffern oder Marken", () => {
    const brands = ["coca", "pepsi", "nike", "adidas", "lego", "playmobil", "barbie", "monopoly", "nutella", "milka", "haribo", "宝马"];
    for (const entry of ACTIVITY_TERMS) {
      expect(entry.term).toBe(entry.term.trim());
      expect(entry.term.length).toBeLessThanOrEqual(26);
      expect(entry.term.length).toBeGreaterThanOrEqual(2);
      expect(/\p{Extended_Pictographic}/u.test(entry.term)).toBe(false);
      expect(/\d/.test(entry.term)).toBe(false);
      for (const brand of brands) {
        expect(entry.term.toLowerCase()).not.toContain(brand);
      }
    }
  });

  it("mischt ein Deck ohne Wiederholungen", () => {
    const deck = activityDeck(ACTIVITY_TERMS);
    const terms = deck.map((entry) => normalizeTerm(entry.term));
    expect(terms.length).toBe(new Set(terms).size);
    expect(terms.length).toBeGreaterThanOrEqual(420);
    // Jede Kategorie ist im Deck vertreten.
    for (const category of ACTIVITY_CATEGORIES) {
      expect(deck.some((entry) => entry.category === category)).toBe(true);
    }
  });
});
