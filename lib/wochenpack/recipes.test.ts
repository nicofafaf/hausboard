import { describe, expect, it } from "vitest";
import {
  aggregateIngredients,
  categoryForIngredient,
  drawWeekPack,
  parseIngredient,
  parseRecipeCsv,
  weekDates,
  weekTheme,
  type RecipeRecord,
} from "./recipes";

const CSV = [
  "id;box;gruppe;name;zeit;kosten_euro;tags;zutaten_3_personen;normal;low_carb;keto;hinweis",
  "1-1;1;Suppen;Kichererbsen-Tomaten-Eintopf;25 Min. – schnell;1,20;2T;Kichererbsen 1 Dose, passierte Tomaten 500 g, Zwiebel;Reis;Ohne Reis;+ Feta.;",
  "1-2;1;Suppen;Linsen-Eintopf;ca. 30 Min. – schnell;0,50;;Linsen 250 g, Tomaten 4, Zwiebeln 2;;;;",
  "1-2;1;Suppen;Doppelt;;; ;;;;;",
  "1-3;1;Salat;Tomaten-Salat;keine Zeit;3,45;LC;Tomaten 4, Gurke 1;;;;",
  "1-4;1;Salat;Ohne Hinweis;10 Min.;1,00;;Salat 1 Kopf;;;;",
].join("\r\n");

function recipe(id: string, ingredients: RecipeRecord["ingredients"]): RecipeRecord {
  return {
    id,
    box: 1,
    group: "Test",
    name: id,
    timeMinutes: 20,
    costCents: 100,
    tags: "",
    normal: "",
    lowCarb: "",
    keto: "",
    hint: "",
    ingredients,
  };
}

describe("Wochenpack-Rezepte", () => {
  it("liest Semikolon-CSV, trimmt und führt doppelte IDs zusammen", () => {
    const parsed = parseRecipeCsv(CSV);
    expect(parsed.recipes).toHaveLength(4);
    expect(parsed.rows).toBe(5);
    expect(parsed.duplicates).toBe(1);
    expect(parsed.recipes[3].hint).toBe("");
    expect(parsed.recipes[0]).toMatchObject({
      id: "1-1",
      name: "Kichererbsen-Tomaten-Eintopf",
      timeMinutes: 25,
      costCents: 120,
    });
    expect(parsed.recipes[2].timeMinutes).toBeNull();
    expect(parsed.recipes[2].costCents).toBe(345);
  });

  it("normalisiert Mengen und Einheiten", () => {
    expect(parseIngredient("Kichererbsen 1 Dose (400 g)")).toMatchObject({
      name: "Kichererbsen",
      amount: 1,
      unit: "Dose",
      quantityText: "1 Dose",
    });
    expect(parseIngredient("Knoblauch 3 Zehen").quantityText).toBe("3 Zehen");
    expect(parseIngredient("Tomaten 500 g")).toMatchObject({ name: "Tomaten", amount: 500, unit: "g" });
    expect(parseIngredient("Zwiebel")).toMatchObject({ name: "Zwiebel", amount: null, unit: null });
    expect(parseIngredient("1 Ei")).toMatchObject({ name: "Ei", amount: 1, unit: null });
    expect(parseIngredient("½ Kopf")).toMatchObject({ amount: 0.5, unit: "Kopf" });
  });

  it("fasst gleiche Zutaten zusammen und ordnet fünf Regale zu", () => {
    const recipes = [
      recipe("a", [
        { name: "Tomaten", amount: 4, unit: null, quantityText: "4", raw: "Tomaten 4" },
        { name: "Zwiebeln", amount: 2, unit: null, quantityText: "2", raw: "Zwiebeln 2" },
        { name: "Hackfleisch", amount: 500, unit: "g", quantityText: "500 g", raw: "Hackfleisch 500 g" },
      ]),
      recipe("b", [
        { name: "Tomaten", amount: 2, unit: null, quantityText: "2", raw: "Tomaten 2" },
        { name: "Zwiebel", amount: 1, unit: null, quantityText: "1", raw: "Zwiebel 1" },
        { name: "Milch", amount: 500, unit: "ml", quantityText: "500 ml", raw: "Milch 500 ml" },
      ]),
    ];
    const result = aggregateIngredients(recipes);
    const tomatoes = result.find((entry) => entry.name === "Tomaten");
    const onions = result.find((entry) => entry.name === "Zwiebeln");
    expect(tomatoes?.quantity).toBe("6");
    expect(onions?.quantity).toBe("3");
    expect(tomatoes?.category).toBe("Gemüse");
    expect(result.find((entry) => entry.name === "Hackfleisch")?.category).toBe("Fleisch");
    expect(result.find((entry) => entry.name === "Milch")?.category).toBe("Milch");
    expect(categoryForIngredient("Reis")).toBe("Vorrat");
  });

  it("zieht sieben verschiedene Gerichte und meidet die letzten acht Wochen", () => {
    const all = Array.from({ length: 20 }, (_, index) => recipe(`r-${index}`, []));
    const history = all.slice(0, 10).map((entry) => entry.id);
    const drawn = drawWeekPack(all, history, () => 0.4);
    expect(drawn).toHaveLength(7);
    expect(new Set(drawn.map((entry) => entry.id)).size).toBe(7);
    expect(drawn.every((entry) => !history.includes(entry.id))).toBe(true);
  });

  it("nimmt bei zu kleinem Vorrat alle Gerichte, aber nie doppelt", () => {
    const all = Array.from({ length: 8 }, (_, index) => recipe(`r-${index}`, []));
    const drawn = drawWeekPack(all, all.slice(0, 5).map((entry) => entry.id), () => 0.2);
    expect(drawn).toHaveLength(7);
    expect(new Set(drawn.map((entry) => entry.id)).size).toBe(7);
  });

  it("gibt jeder Woche eine feste Farbe und sieben Tage", () => {
    expect(weekTheme("2026-W50")).toEqual(weekTheme("2026-W50"));
    expect(weekTheme("2026-W50").base).toMatch(/^#/);
    expect(weekDates("2026-12-07")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
  });
});
