import { describe, expect, it } from "vitest";
import { estimateIngredientCents, estimateWeekCost, priceForIngredient } from "./prices";
import type { RecipeIngredient } from "./recipes";

function ingredient(
  name: string,
  amount: number | null,
  unit: string | null,
): RecipeIngredient {
  return { name, amount, unit, quantityText: null, raw: name };
}

describe("Wochenkosten", () => {
  it("rechnet Gramm und Milliliter in die Preiseinheit um", () => {
    expect(estimateIngredientCents(ingredient("Kartoffeln", 1000, "g"))).toBe(200);
    expect(estimateIngredientCents(ingredient("Milch", 500, "ml"))).toBe(55);
  });

  it("rechnet Stück und Löffel grob", () => {
    expect(estimateIngredientCents(ingredient("Eier", 2, "Stück"))).toBe(70);
    expect(estimateIngredientCents(ingredient("Olivenöl", 3, "EL"))).toBe(41);
  });

  it("behandelt eine Zahl ohne Einheit als Stück, nicht als Kilo", () => {
    expect(estimateIngredientCents(ingredient("Tomaten", 4, null))).toBe(120);
  });

  it("nutzt für unbekannte Zutaten einen Richtwert", () => {
    expect(priceForIngredient("Mondstaub").cents).toBeGreaterThan(0);
    expect(estimateIngredientCents(ingredient("Mondstaub", 100, "g"))).toBe(30);
  });

  it("summiert die Woche und teilt durch die Personen", () => {
    const cost = estimateWeekCost(
      [
        {
          ingredients: [
            ingredient("Kartoffeln", 1000, "g"),
            ingredient("Milch", 500, "ml"),
          ],
        },
        { ingredients: [ingredient("Eier", 2, "Stück")] },
      ],
      3,
    );
    expect(cost.cents).toBe(325);
    expect(cost.perPersonCents).toBe(108);
    expect(cost.estimated).toBe(true);
    expect(cost.totalIngredients).toBe(3);
  });
});
