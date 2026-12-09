import { describe, expect, it } from "vitest";
import {
  SHOPPING_CATEGORIES,
  groupShoppingItems,
  parseShoppingInput,
  type ShoppingItemView,
} from "./shopping";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("Einkaufsliste", () => {
  it("nimmt einen Namen, eine Menge und eine bekannte Kategorie", () => {
    const result = parseShoppingInput(
      form({ name: "  Hafermilch  ", quantity: " 2 l ", category: "Kühlregal" }),
    );
    expect(result).toEqual({
      ok: true,
      value: { name: "Hafermilch", quantity: "2 l", category: "Kühlregal" },
    });
  });

  it("fällt bei unbekannter Kategorie auf Sonstiges zurück", () => {
    const result = parseShoppingInput(form({ name: "Kerzen", category: "Deko" }));
    expect(result.ok && result.value.category).toBe("Sonstiges");
  });

  it("weist leere und zu lange Namen ab", () => {
    expect(parseShoppingInput(form({ name: " " })).ok).toBe(false);
    expect(parseShoppingInput(form({ name: "x".repeat(81) })).ok).toBe(false);
    expect(parseShoppingInput(form({ name: "Brot", quantity: "x".repeat(41) })).ok).toBe(false);
  });

  it("gruppiert offene Artikel in fester Kategorie-Reihenfolge", () => {
    const items: ShoppingItemView[] = [
      { id: "1", name: "Äpfel", quantity: "1 kg", category: "Obst & Gemüse", done: false },
      { id: "2", name: "Milch", quantity: null, category: "Kühlregal", done: false },
      { id: "3", name: "Brot", quantity: null, category: "Obst & Gemüse", done: false },
      { id: "4", name: "Spülmittel", quantity: null, category: "Haushalt", done: true },
    ];
    const groups = groupShoppingItems(items);
    expect(groups.openCount).toBe(3);
    expect(groups.open.map((group) => group.category)).toEqual([
      "Obst & Gemüse",
      "Kühlregal",
    ]);
    expect(groups.open[0].items.map((item) => item.name)).toEqual(["Äpfel", "Brot"]);
    expect(groups.done.map((item) => item.name)).toEqual(["Spülmittel"]);
    expect(SHOPPING_CATEGORIES).toContain("Sonstiges");
  });
});
