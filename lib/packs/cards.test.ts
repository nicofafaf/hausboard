import { describe, expect, it } from "vitest";
import { cardIngredients, type PackCardView } from "./cards";

function card(overrides: Partial<PackCardView> = {}): PackCardView {
  return {
    recipeId: "q-test",
    name: "Lasagne",
    stage: "alltag",
    tier: "gold",
    isNew: true,
    duplicate: false,
    timeMinutes: 40,
    category: "Lasagne",
    categoryId: "lasagne",
    accent: "#c9a227",
    garnishIndex: 0,
    hash: 1,
    ingredients: [],
    portions: 4,
    serial: "GLD-2026-KW50-01",
    ...overrides,
  };
}

describe("Karten-Zutaten", () => {
  it("nimmt die eigenen Zutaten, wenn das Gericht welche hat", () => {
    const own = [{ name: "Hackfleisch", quantity: "500 g" }];
    expect(cardIngredients(card({ ingredients: own }))).toEqual(own);
  });

  it("fällt auf die drei Kategorie-Zutaten zurück", () => {
    const fallback = cardIngredients(card({ ingredients: [] }));
    expect(fallback).toHaveLength(3);
    expect(fallback[0].name).toBe("Lasagneplatten");
    expect(fallback.every((entry) => entry.quantity === null)).toBe(true);
  });

  it("liefert nie eine leere Liste", () => {
    for (const categoryId of ["suppe", "pizza", "eis", "brotzeit"]) {
      expect(cardIngredients(card({ categoryId, ingredients: [] })).length).toBeGreaterThan(0);
    }
  });
});
