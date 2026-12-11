import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RecipeRecord } from "./recipes";

const state = vi.hoisted(() => ({
  packs: new Map<string, any>(),
  recipes: [] as any[],
  shopping: [] as any[],
  history: [] as string[],
  created: 0,
}));

function recipe(id: string, ingredients: { name: string; amount: number | null; unit: string | null }[]): any {
  return {
    id,
    box: 1,
    group: "Test",
    name: `Gericht ${id}`,
    timeMinutes: 20,
    costCents: 100,
    tags: "",
    normal: "",
    lowCarb: "",
    keto: "",
    hint: "",
    ingredients: ingredients.map((ingredient, index) => ({
      ...ingredient,
      quantityText: ingredient.amount === null ? null : `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ""}`,
      raw: `${ingredient.name} ${ingredient.amount ?? ""}`,
      sortOrder: index,
    })),
  };
}

function packRow(weekKey: string, recipes: any[]) {
  return {
    id: `pack-${weekKey}`,
    weekKey,
    startsOn: "2026-12-07",
    theme: "#0b0d10",
    accent: "#c9a227",
    openedAt: null,
    lockedAt: null,
    cards: recipes.map((entry, index) => ({ dayIndex: index, recipe: entry })),
  };
}

vi.mock("../db", () => {
  const fake: any = {
  weekPack: {
    findUnique: async ({ where }: any) => state.packs.get(where.weekKey) ?? null,
    create: async ({ data }: any) => {
      state.created += 1;
      const recipes = data.cards.create.map((card: any) => state.recipes.find((entry) => entry.id === card.recipeId));
      const row = packRow(data.weekKey, recipes);
      state.packs.set(data.weekKey, row);
      return row;
    },
    updateMany: async ({ where }: any) => {
      const row = state.packs.get(where.weekKey);
      if (row && !row.openedAt) row.openedAt = new Date();
      return { count: row ? 1 : 0 };
    },
    update: async ({ where, data }: any) => {
      const row = [...state.packs.values()].find((entry) => entry.id === where.id);
      if (row) row.lockedAt = data.lockedAt;
      return row;
    },
  },
  weekPackCard: {
    findMany: async () => state.history.map((recipeId) => ({ recipeId })),
  },
  recipe: {
    findMany: async () => state.recipes,
  },
  shoppingItem: {
    findMany: async () => state.shopping.map((entry) => ({ name: entry.name })),
    create: async ({ data }: any) => {
      state.shopping.push(data);
      return data;
    },
  },
  $transaction: async (callback: (tx: any) => Promise<any>) => callback(fake),
  };
  return { prisma: fake };
});

import { ensureWeekPack, lockWeekPack } from "./store";

beforeEach(() => {
  state.packs.clear();
  state.shopping = [];
  state.history = [];
  state.created = 0;
  state.recipes = [
    recipe("r1", [
      { name: "Tomaten", amount: 4, unit: null },
      { name: "Hackfleisch", amount: 500, unit: "g" },
    ]),
    recipe("r2", [
      { name: "Tomaten", amount: 2, unit: null },
      { name: "Milch", amount: 500, unit: "ml" },
    ]),
    ...Array.from({ length: 8 }, (_, index) => recipe(`x${index}`, [])),
  ];
});

describe("Wochenpack-Speicher", () => {
  it("zieht genau einmal und gibt allen dasselbe Pack", async () => {
    const first = await ensureWeekPack({ weekKey: "2026-W50", startsOn: "2026-12-07", personId: "a" });
    const second = await ensureWeekPack({ weekKey: "2026-W50", startsOn: "2026-12-07", personId: "b" });
    expect(state.created).toBe(1);
    expect(second.id).toBe(first.id);
    expect(second.cards.map((card) => card.recipe.id)).toEqual(first.cards.map((card) => card.recipe.id));
  });

  it("meidet die letzten acht Wochen, wenn genug frische Gerichte da sind", async () => {
    state.recipes = Array.from({ length: 20 }, (_, index) => recipe(`fresh-${index}`, []));
    state.history = state.recipes.slice(0, 10).map((entry) => entry.id);
    const pack = await ensureWeekPack({
      weekKey: "2026-W51",
      startsOn: "2026-12-14",
      personId: "a",
      random: () => 0.4,
    });
    expect(pack.cards).toHaveLength(7);
    expect(pack.cards.every((card) => !state.history.includes(card.recipe.id))).toBe(true);
  });

  it("fasst Zutaten zusammen und legt vorhandene Artikel nicht doppelt an", async () => {
    const pack = await ensureWeekPack({
      weekKey: "2026-W50",
      startsOn: "2026-12-07",
      personId: "a",
      random: () => 0.9,
    });
    state.shopping.push({ name: "Tomaten" });
    const result = await lockWeekPack({ weekKey: pack.weekKey, personId: "a" });
    expect(result.added).toBe(2);
    expect(state.shopping.map((entry) => entry.name)).toEqual(["Tomaten", "Hackfleisch", "Milch"]);
    expect(state.shopping.find((entry) => entry.name === "Hackfleisch")?.quantity).toBe("500 g");
    expect(state.shopping.find((entry) => entry.name === "Milch")?.category).toBe("Milchprodukte");
    const second = await lockWeekPack({ weekKey: pack.weekKey, personId: "b" });
    expect(second.alreadyLocked).toBe(true);
    expect(state.shopping).toHaveLength(3);
  });
});
