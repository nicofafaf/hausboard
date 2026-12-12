import { describe, expect, it } from "vitest";
import {
  CATEGORY_INGREDIENTS,
  DISH_ACCENTS,
  DISH_CATEGORIES,
  categoryForDish,
  dishLook,
  hashDishId,
} from "./teller";

describe("Teller-Kategorien", () => {
  it("hat genau 60 Kategorien mit eindeutigen IDs", () => {
    expect(DISH_CATEGORIES).toHaveLength(60);
    expect(new Set(DISH_CATEGORIES.map((category) => category.id)).size).toBe(60);
  });

  it("nutzt nur die erlaubten Farbtöne", () => {
    for (const category of DISH_CATEGORIES) {
      expect(DISH_ACCENTS).toContain(category.sauce);
    }
  });

  it("gibt jedem Gericht dieselbe Kategorie, Farbe und Garnitur", () => {
    const input = { id: "q-beliebt-bolognese", name: "Bolognese", group: "Pasta" };
    const first = dishLook(input);
    const second = dishLook(input);
    expect(second.category.id).toBe(first.category.id);
    expect(second.accent).toBe(first.accent);
    expect(second.garnishPosition).toEqual(first.garnishPosition);
    expect(second.hash).toBe(first.hash);
  });

  it("streut zwölf Gerichte über mehrere Kategorien und Farben", () => {
    const looks = Array.from({ length: 12 }, (_, index) =>
      dishLook({ id: `q-test-gericht-${index}` }),
    );
    const variety = new Set(looks.map((look) => `${look.category.id}:${look.accent}`));
    expect(variety.size).toBeGreaterThanOrEqual(6);
  });

  it("erkennt bekannte Gerichte am Namen", () => {
    expect(categoryForDish({ id: "x1", name: "Bohnensuppe" }).id).toBe("suppe");
    expect(categoryForDish({ id: "x2", name: "Lasagne" }).id).toBe("lasagne");
    expect(categoryForDish({ id: "x3", name: "Schnitzel" }).id).toBe("schnitzel");
    expect(categoryForDish({ id: "x4", name: "Pizza Margherita" }).id).toBe("pizza");
    expect(categoryForDish({ id: "x5", name: "Gulasch" }).id).toBe("gulasch");
    expect(["obst", "dessert"]).toContain(categoryForDish({ id: "x6", name: "Apfelmus" }).id);
    expect(categoryForDish({ id: "x7", name: "Reis" }).id).toBe("reis");
    expect(categoryForDish({ id: "x8", name: "Brot" }).id).toBe("brot");
  });

  it("nimmt den Namen vor der Gruppe", () => {
    expect(
      categoryForDish({ id: "y1", name: "Lasagne", group: "Pasta" }).id,
    ).toBe("lasagne");
    expect(
      categoryForDish({ id: "y2", name: "Kartoffelgratin", group: "Pasta" }).id,
    ).toBe("gratin");
    expect(
      categoryForDish({ id: "y3", name: "Currysuppe", group: "Pasta" }).id,
    ).toBe("suppe");
  });

  it("erkennt zusammengesetzte Namen", () => {
    expect(
      categoryForDish({ id: "z1", name: "Entenbrust", group: "Vegan" }).id,
    ).toBe("braten");
    expect(categoryForDish({ id: "z2", name: "Pilzrahmschnitzel" }).id).toBe("schnitzel");
    expect(categoryForDish({ id: "z3", name: "Milchreis" }).id).toBe("pudding");
    expect(categoryForDish({ id: "z4", name: "Preiselbeeren" }).id).not.toBe("eis");
  });

  it("gibt jeder Kategorie drei Zutaten", () => {
    for (const category of DISH_CATEGORIES) {
      expect(CATEGORY_INGREDIENTS[category.id]).toHaveLength(3);
    }
  });

  it("hält den Hash stabil", () => {
    expect(hashDishId("q-alltag-bohnensuppe")).toBe(hashDishId("q-alltag-bohnensuppe"));
    expect(hashDishId("q-alltag-bohnensuppe")).not.toBe(hashDishId("q-alltag-kartoffelsuppe"));
  });
});
