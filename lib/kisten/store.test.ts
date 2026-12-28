import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  balance: 200,
  draws: [] as any[],
  recipes: [] as any[],
  shopping: [] as any[],
  talerEntries: [] as any[],
  seq: 0,
}));

function recipe(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    box: 1,
    group: "Test",
    name: `Gericht ${id}`,
    timeMinutes: 20,
    costCents: 120,
    tags: "",
    ingredients: [
      { name: "Tomaten", quantityText: "4", amount: 4, unit: null, raw: "Tomaten 4", sortOrder: 0 },
      { name: "Hackfleisch", quantityText: "500 g", amount: 500, unit: "g", raw: "Hackfleisch 500 g", sortOrder: 1 },
    ],
    ...overrides,
  };
}

function matches(row: any, where: any): boolean {
  if (!where) return true;
  for (const key of ["chestId", "pricePaid", "weekKey", "recipeId", "id"]) {
    if (where[key] !== undefined && row[key] !== where[key]) return false;
  }
  return true;
}

vi.mock("../db", () => {
  const fake: any = {
    recipe: {
      findMany: async () => state.recipes,
      findUnique: async ({ where }: any) => state.recipes.find((entry) => entry.id === where.id) ?? null,
    },
    person: {
      findMany: async () => [],
    },
    kistenDraw: {
      count: async ({ where }: any) => state.draws.filter((row) => matches(row, where)).length,
      findMany: async ({ where, take }: any = {}) => {
        const rows = state.draws
          .filter((row) => matches(row, where))
          .sort((a, b) => b.drawnAt.getTime() - a.drawnAt.getTime());
        const withRecipe = rows.map((row) => ({
          ...row,
          recipe: state.recipes.find((entry) => entry.id === row.recipeId),
        }));
        return take ? withRecipe.slice(0, take) : withRecipe;
      },
      findUnique: async ({ where }: any) => {
        const row = state.draws.find((entry) => entry.id === where.id);
        return row
          ? { ...row, recipe: state.recipes.find((entry) => entry.id === row.recipeId) }
          : null;
      },
      create: async ({ data }: any) => {
        state.seq += 1;
        const row = {
          id: `draw-${state.seq}`,
          ...data,
          drawnAt: new Date(Date.UTC(2026, 11, 22, 12, 0, state.seq)),
        };
        state.draws.push(row);
        return {
          ...row,
          recipe: state.recipes.find((entry) => entry.id === row.recipeId),
        };
      },
    },
    talerAccount: {
      findUnique: async () => ({ id: "haushalt", balance: state.balance }),
      update: async ({ data }: any) => {
        state.balance -= data.balance?.decrement ?? 0;
        return { id: "haushalt", balance: state.balance };
      },
    },
    talerEntry: {
      create: async ({ data }: any) => {
        state.talerEntries.push(data);
        return data;
      },
    },
    shoppingItem: {
      findMany: async () => state.shopping.map((entry) => ({ name: entry.name })),
      create: async ({ data }: any) => {
        state.shopping.push(data);
        return data;
      },
      createMany: async ({ data }: any) => {
        state.shopping.push(...data);
        return { count: data.length };
      },
    },
    $transaction: async (input: ((tx: any) => Promise<any>) | Promise<any>[]) =>
      typeof input === "function" ? input(fake) : Promise.all(input),
  };
  return { prisma: fake };
});

import { KistenError, addMissingIngredients, drawFromChest, loadKistenOverview } from "./store";

beforeEach(() => {
  state.balance = 200;
  state.draws = [];
  state.shopping = [];
  state.talerEntries = [];
  state.seq = 0;
  state.recipes = [];
  for (let index = 0; index < 30; index += 1) {
    state.recipes.push(recipe(`a-${index}`, { timeMinutes: 10, costCents: 60 }));
  }
  for (let index = 0; index < 20; index += 1) {
    state.recipes.push(
      recipe(`f-${index}`, {
        timeMinutes: 60,
        costCents: 420,
        box: 4,
        group: "Gans, Ente & Geflügel",
        tags: "Sonntag",
      }),
    );
  }
  for (let index = 0; index < 20; index += 1) {
    state.recipes.push(
      recipe(`g-${index}`, {
        timeMinutes: 120,
        costCents: 900,
        box: 5,
        group: "Gans, Ente & Geflügel",
        tags: "Sonntag",
      }),
    );
  }
});

describe("Kisten-Speicher", () => {
  it("lässt die Alltagskiste einmal pro Woche gratis und nimmt danach 15 Taler", async () => {
    const first = await drawFromChest({ chestId: "alltag", personId: "p1", weekKey: "2026-W52", random: () => 0.2 });
    expect(first.draw.pricePaid).toBe(0);
    expect(first.draw.chestId).toBe("alltag");
    expect(state.balance).toBe(200);
    expect(first.balance).toBe(200);
    expect(first.freeAlltagUsed).toBe(true);
    expect(state.talerEntries).toHaveLength(0);

    const second = await drawFromChest({ chestId: "alltag", personId: "p1", weekKey: "2026-W52", random: () => 0.2 });
    expect(second.draw.pricePaid).toBe(15);
    expect(state.balance).toBe(185);
    expect(second.balance).toBe(185);
    expect(state.talerEntries).toHaveLength(1);
    expect(state.talerEntries[0]).toMatchObject({ amount: -15, source: "kiste" });
  });

  it("sperrt eine bezahlte Kiste ohne genug Taler, ohne etwas zu buchen", async () => {
    state.balance = 40;
    await expect(
      drawFromChest({ chestId: "gold", personId: "p1", weekKey: "2026-W52", random: () => 0.2 }),
    ).rejects.toMatchObject({ code: "taler" });
    expect(state.draws).toHaveLength(0);
    expect(state.balance).toBe(40);
    expect(state.talerEntries).toHaveLength(0);
  });

  it("bucht den Preis der Goldkiste ab und speichert Gericht, Stufe und Herkunft", async () => {
    state.balance = 300;
    const result = await drawFromChest({ chestId: "gold", personId: "p9", weekKey: "2026-W52", random: () => 0.05 });
    expect(result.draw.pricePaid).toBe(150);
    expect(state.balance).toBe(150);
    expect(["festessen", "gold", "besonders", "beliebt"]).toContain(result.draw.stage);
    expect(state.talerEntries[0]).toMatchObject({ amount: -150, source: "kiste" });
    expect(state.talerEntries[0].ref).toBe(`kisten:${result.draw.id}`);
  });

  it("zeigt nach dem Neuladen denselben letzten Zug und die Historie", async () => {
    state.balance = 300;
    const first = await drawFromChest({ chestId: "nachttisch", personId: "p1", weekKey: "2026-W52", random: () => 0.3 });
    const second = await drawFromChest({ chestId: "feierabend", personId: "p1", weekKey: "2026-W52", random: () => 0.4 });
    const overview = await loadKistenOverview("2026-W52");
    expect(overview.latest?.id).toBe(second.draw.id);
    expect(overview.history.map((entry) => entry.id)).toEqual([second.draw.id, first.draw.id]);
    expect(overview.balance).toBe(state.balance);
    expect(overview.freeAlltagUsed).toBe(false);
    expect(overview.latest?.recipe.ingredients[0].name).toBe("Tomaten");
  });

  it("setzt fehlende Zutaten einmalig auf die Einkaufsliste", async () => {
    state.shopping.push({ name: "Tomaten" });
    const result = await addMissingIngredients({
      recipeId: "a-0",
      names: ["Tomaten", "Hackfleisch"],
      personId: "p1",
    });
    expect(result).toEqual({ added: 1, total: 2 });
    expect(state.shopping.map((entry) => entry.name)).toEqual(["Tomaten", "Hackfleisch"]);
    expect(state.shopping[1].category).toBe("Fleisch");

    const again = await addMissingIngredients({
      recipeId: "a-0",
      names: ["Hackfleisch"],
      personId: "p1",
    });
    expect(again).toEqual({ added: 0, total: 1 });
    expect(state.shopping).toHaveLength(2);
  });

  it("wirft für ein unbekanntes Gericht einen klaren Fehler", async () => {
    await expect(
      addMissingIngredients({ recipeId: "fehlt", names: ["Tomaten"], personId: "p1" }),
    ).rejects.toBeInstanceOf(KistenError);
  });
});
