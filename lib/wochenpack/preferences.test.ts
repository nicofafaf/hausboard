import { describe, expect, it } from "vitest";
import {
  fitRecipe,
  ingredientMatchesTerm,
  normalizeLeftovers,
  normalizeTimeBudget,
  type FoodPerson,
} from "./preferences";
import { drawPack, type DrawRecipe } from "./stages";

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function person(overrides: Partial<FoodPerson> = {}): FoodPerson {
  return {
    id: "p1",
    name: "Selina",
    allergies: [],
    dislikes: [],
    ...overrides,
  };
}

function recipe(
  id: string,
  ingredients: string[],
  overrides: Partial<DrawRecipe> = {},
): DrawRecipe {
  return {
    id,
    name: `Gericht ${id}`,
    box: 1,
    group: "Suppen",
    timeMinutes: 30,
    costCents: 200,
    tags: "",
    ingredients: ingredients.map((name) => ({ name })),
    ...overrides,
  };
}

function nutName(name: string): boolean {
  const value = name.toLocaleLowerCase("de-DE");
  return ["nuss", "nüsse", "nuesse", "haselnuss", "walnuss", "erdnuss", "mandel", "cashew", "pistaz", "pecan", "macadamia"].some(
    (term) => value.includes(term),
  );
}

function corpus(): DrawRecipe[] {
  const rows: DrawRecipe[] = [];
  for (let index = 0; index < 420; index += 1) {
    rows.push(
      recipe(`a-${index}`, index % 3 === 0 ? ["Tomaten", "Haselnuss"] : ["Tomaten", "Reis"], {
        timeMinutes: 10 + (index % 50),
        group: index % 2 === 0 ? "Suppen" : "Salat",
      }),
    );
  }
  for (let index = 0; index < 120; index += 1) {
    rows.push(
      recipe(`m-${index}`, index % 2 === 0 ? ["Sahne", "Erdnuss"] : ["Sahne", "Kartoffeln"], {
        timeMinutes: 35 + (index % 30),
        costCents: 300,
        box: 4,
        group: "Ofengerichte mit Fleisch & Geflügel",
      }),
    );
  }
  for (let index = 0; index < 24; index += 1) {
    rows.push(
      recipe(`c-${index}`, index % 2 === 0 ? ["Mandel", "Butter"] : ["Butter", "Kartoffeln"], {
        timeMinutes: 80 + index,
        costCents: 500,
        box: 5,
        group: "Gans, Ente & Geflügel",
        tags: "Sonntag",
      }),
    );
  }
  return rows;
}

describe("Allergien und Abneigungen", () => {
  it("erkennt Nüsse und ihre Einzelnamen", () => {
    expect(ingredientMatchesTerm("Haselnuss", "Nüsse")).toBe(true);
    expect(ingredientMatchesTerm("Erdnussbutter", "Nüsse")).toBe(true);
    expect(ingredientMatchesTerm("Mandeln", "Nüsse")).toBe(true);
    expect(ingredientMatchesTerm("Muskatnuss", "Nüsse")).toBe(true);
    expect(ingredientMatchesTerm("Tomaten", "Nüsse")).toBe(false);
  });

  it("schreibt eine Kartenzeile für eine oder mehrere Personen", () => {
    const fit = fitRecipe(
      ["Sahne", "Haselnuss", "Pilze"],
      [
        person({ id: "a", name: "Selina", allergies: ["Nüsse"], dislikes: ["Pilze"] }),
        person({ id: "b", name: "Nico", dislikes: ["Pilze"] }),
      ],
    );
    expect(fit.allergyHits).toHaveLength(1);
    expect(fit.dislikePersons).toEqual(["a", "b"]);
    expect(fit.note).toBe("nicht für Selina (Nüsse)");
    expect(fitRecipe(["Tomaten"], [person()]).note).toBeNull();
  });

  it("filtert eine Allergie in 10.000 Ziehungen vollständig", () => {
    const rows = corpus();
    const people = [person({ allergies: ["Nüsse"] })];
    const random = seeded(20261211);
    let cards = 0;
    for (let run = 0; run < 10_000; run += 1) {
      const drawn = drawPack(rows, "alltag", random, [], 7, { people });
      expect(drawn).toHaveLength(7);
      cards += drawn.length;
      for (const card of drawn) {
        for (const ingredient of card.recipe.ingredients ?? []) {
          expect(nutName(ingredient.name), `${card.recipe.name}: ${ingredient.name}`).toBe(false);
        }
      }
    }
    expect(cards).toBe(70_000);
  }, 40_000);

  it("sperrt eine Abneigung erst ab zwei Personen und lockert sie notfalls", () => {
    const rows = Array.from({ length: 14 }, (_, index) =>
      recipe(`pilz-${index}`, ["Pilze", "Reis"], { group: index % 2 ? "Suppen" : "Salat" }),
    );
    const two = [person({ id: "a", dislikes: ["Pilze"] }), person({ id: "b", dislikes: ["Pilze"] })];
    const drawn = drawPack(rows, "alltag", seeded(4), [], 7, { people: two });
    expect(drawn).toHaveLength(7);
    expect(drawn.every((card) => card.fitNote?.includes("Pilze"))).toBe(true);

    const one = [person({ id: "a", dislikes: ["Pilze"] })];
    const free = drawPack(rows, "alltag", seeded(5), [], 7, { people: one });
    expect(free.every((card) => card.fitNote?.includes("Pilze"))).toBe(true);
  });

  it("hält Allergien auch dann hart, wenn die Stufe sonst leer läuft", () => {
    const rows = Array.from({ length: 10 }, (_, index) =>
      recipe(`nuss-${index}`, ["Haselnuss"], { group: index % 2 ? "Suppen" : "Salat" }),
    );
    expect(() =>
      drawPack(rows, "alltag", seeded(6), [], 7, {
        people: [person({ allergies: ["Nüsse"] })],
      }),
    ).toThrow("Zu wenige passende Gerichte");
  });
});

describe("Zeit und Reste", () => {
  it("filtert auf das Zeitbudget", () => {
    const rows = corpus();
    const drawn = drawPack(rows, "alltag", seeded(8), [], 7, { timeBudget: 20 });
    expect(drawn).toHaveLength(7);
    expect(drawn.every((card) => card.recipe.timeMinutes !== null && card.recipe.timeMinutes <= 20)).toBe(true);
  });

  it("bevorzugt Reste, ohne hart zu filtern", () => {
    const rows = Array.from({ length: 60 }, (_, index) =>
      recipe(`rest-${index}`, index % 2 === 0 ? ["Kartoffeln"] : ["Reis"], {
        group: index % 2 === 0 ? "Suppen" : "Salat",
      }),
    );
    const random = seeded(9);
    let potato = 0;
    let total = 0;
    for (let run = 0; run < 500; run += 1) {
      for (const card of drawPack(rows, "alltag", random, [], 7, { leftovers: ["Kartoffeln"] })) {
        total += 1;
        if (card.recipe.ingredients?.some((entry) => entry.name === "Kartoffeln")) potato += 1;
      }
    }
    expect(potato / total).toBeGreaterThan(0.6);
    expect(total).toBe(3_500);
  });

  it("säubert höchstens fünf Reste und kennt nur echte Zeitstufen", () => {
    expect(normalizeLeftovers([" Kartoffeln ", "kartoffeln", "", "Reis", "Ei", "Milch", "Butter", "Salz"])).toEqual([
      "Kartoffeln",
      "Reis",
      "Ei",
      "Milch",
      "Butter",
    ]);
    expect(normalizeTimeBudget("30")).toBe(30);
    expect(normalizeTimeBudget("25")).toBeNull();
    expect(normalizeTimeBudget("")).toBeNull();
  });
});
