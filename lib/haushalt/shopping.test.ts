import { describe, expect, it } from "vitest";
import {
  SHOPPING_CATEGORIES,
  buildShoppingSuggestions,
  groupShoppingItems,
  mealProgress,
  normalizeShoppingCategory,
  parseShoppingInput,
  shoppingProgressLabel,
  type MealCardView,
  type ShoppingItemView,
} from "./shopping";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function item(
  id: string,
  name: string,
  category: string,
  done = false,
  completedAt: string | null = null,
): ShoppingItemView {
  return { id, name, quantity: null, category, done, completedAt };
}

describe("Einkaufsliste", () => {
  it("hat die sechs Kategorien in der Reihenfolge des Ladens", () => {
    expect(SHOPPING_CATEGORIES).toEqual([
      "Obst",
      "Gemüse",
      "Fleisch",
      "Milch",
      "Vorrat",
      "Obst und Gemüse",
      "Milchprodukte",
      "Getränke",
      "Haushalt",
    ]);
  });

  it("bildet alte Kategorien ab", () => {
    expect(normalizeShoppingCategory("Kühlregal")).toBe("Milchprodukte");
    expect(normalizeShoppingCategory("Obst & Gemüse")).toBe("Obst und Gemüse");
    expect(normalizeShoppingCategory("Deko")).toBe("Sonstiges");
  });

  it("nimmt einen Namen, eine Menge und eine bekannte Kategorie", () => {
    const result = parseShoppingInput(
      form({ name: "  Hafermilch  ", quantity: " 2 l ", category: "Milchprodukte" }),
    );
    expect(result).toEqual({
      ok: true,
      value: { name: "Hafermilch", quantity: "2 l", category: "Milchprodukte" },
    });
  });

  it("fällt bei unbekannter Kategorie auf Vorrat zurück", () => {
    const result = parseShoppingInput(form({ name: "Kerzen", category: "Deko" }));
    expect(result.ok && result.value.category).toBe("Vorrat");
  });

  it("weist leere und zu lange Namen ab", () => {
    expect(parseShoppingInput(form({ name: " " })).ok).toBe(false);
    expect(parseShoppingInput(form({ name: "x".repeat(81) })).ok).toBe(false);
    expect(parseShoppingInput(form({ name: "Brot", quantity: "x".repeat(41) })).ok).toBe(false);
  });

  it("gruppiert offene Artikel in fester Reihenfolge und legt Erledigtes nach unten", () => {
    const groups = groupShoppingItems([
      item("1", "Äpfel", "Obst und Gemüse"),
      item("2", "Milch", "Milchprodukte"),
      item("3", "Brot", "Obst & Gemüse"),
      item("4", "Spülmittel", "Haushalt", true, "2026-12-11T10:00:00Z"),
      item("5", "Kerzen", "Deko"),
      item("6", "Saft", "Getränke", true, "2026-12-11T11:00:00Z"),
    ]);
    expect(groups.openCount).toBe(4);
    expect(groups.doneCount).toBe(2);
    expect(groups.totalCount).toBe(6);
    expect(groups.open.map((group) => group.category)).toEqual([
      "Obst und Gemüse",
      "Milchprodukte",
      "Sonstiges",
    ]);
    expect(groups.open[0].items.map((entry) => entry.name)).toEqual(["Äpfel", "Brot"]);
    expect(groups.done.map((entry) => entry.name)).toEqual(["Saft", "Spülmittel"]);
    expect(shoppingProgressLabel(groups.openCount, groups.totalCount)).toBe("noch 4 von 6");
  });

  it("blendet weich gelöschte Einträge aus", () => {
    const groups = groupShoppingItems([
      { ...item("1", "Milch", "Milchprodukte"), deletedAt: "2026-12-11T10:00:00Z" },
    ]);
    expect(groups.totalCount).toBe(0);
    expect(shoppingProgressLabel(0, 0)).toBe("Liste leer");
  });
});

describe("Essenskarten", () => {
  const card: MealCardView = {
    id: "m1",
    title: "Pasta",
    ingredients: [
      { id: "i1", name: "Nudeln", shoppingItemId: "s1" },
      { id: "i2", name: "Tomaten", shoppingItemId: "s2" },
    ],
  };

  it("ist erst fertig, wenn alle Zutaten gekauft sind", () => {
    const items = [item("s1", "Nudeln", "Vorrat", true), item("s2", "Tomaten", "Obst und Gemüse")];
    const progress = mealProgress(card, items);
    expect(progress).toMatchObject({ total: 2, bought: 1, complete: false });
    expect(progress.missing.map((entry) => entry.name)).toEqual(["Tomaten"]);
  });

  it("springt auf fertig, sobald die letzte Zutat abgehakt ist", () => {
    const items = [
      item("s1", "Nudeln", "Vorrat", true),
      item("s2", "Tomaten", "Obst und Gemüse", true),
    ];
    expect(mealProgress(card, items)).toMatchObject({ bought: 2, complete: true });
  });

  it("behält gekaufte Zutaten auch nach dem Aufräumen", () => {
    const items = [
      item("s1", "Nudeln", "Vorrat", true),
      { ...item("s2", "Tomaten", "Obst und Gemüse", true), deletedAt: "2026-12-11T10:00:00Z" },
    ];
    expect(mealProgress(card, items).complete).toBe(true);
  });

  it("zählt eine gelöschte, offene Zutat als fehlend", () => {
    const items = [
      item("s1", "Nudeln", "Vorrat", true),
      { ...item("s2", "Tomaten", "Obst und Gemüse", false), deletedAt: "2026-12-11T10:00:00Z" },
    ];
    expect(mealProgress(card, items).complete).toBe(false);
  });
});

describe("Einkaufs-Vorschläge", () => {
  it("schlägt oft Gekauftes vor, aber nichts, was schon offen ist", () => {
    const items = [
      item("1", "Milch", "Milchprodukte", true, "2026-12-01T10:00:00Z"),
      item("2", "Milch", "Milchprodukte", true, "2026-12-05T10:00:00Z"),
      item("3", "Brot", "Vorrat", true, "2026-12-06T10:00:00Z"),
      item("4", "Eier", "Milchprodukte", true, "2026-12-06T10:00:00Z"),
      item("5", "Eier", "Milchprodukte", false),
    ];
    const suggestions = buildShoppingSuggestions(items, []);
    expect(suggestions.map((entry) => entry.name)).toEqual(["Milch"]);
  });

  it("nennt fehlende Zutaten der Essenskarten", () => {
    const card: MealCardView = {
      id: "m1",
      title: "Pasta",
      ingredients: [
        { id: "i1", name: "Nudeln", shoppingItemId: "s1" },
        { id: "i2", name: "Basilikum", shoppingItemId: null },
      ],
    };
    const items = [item("s1", "Nudeln", "Vorrat", true, "2026-12-01T10:00:00Z")];
    const suggestions = buildShoppingSuggestions(items, [card]);
    expect(suggestions).toEqual([
      { name: "Basilikum", reason: "ingredient", mealTitle: "Pasta", ingredientId: "i2" },
    ]);
  });

  it("dupliziert keine Zutat, die schon als häufig vorgeschlagen ist", () => {
    const card: MealCardView = {
      id: "m1",
      title: "Pasta",
      ingredients: [{ id: "i1", name: "Milch", shoppingItemId: null }],
    };
    const items = [
      item("1", "Milch", "Milchprodukte", true),
      item("2", "Milch", "Milchprodukte", true),
    ];
    expect(buildShoppingSuggestions(items, [card])).toHaveLength(1);
  });
});
