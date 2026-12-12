import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RecipeRecord } from "./recipes";

const state = vi.hoisted(() => ({
  packs: new Map<string, any>(),
  recipes: [] as any[],
  shopping: [] as any[],
  history: [] as string[],
  created: 0,
  balance: 100,
  talerRefs: [] as string[],
  swaps: [] as any[],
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

const packKey = (weekKey: string, boxId = "alltag") => `${weekKey}:${boxId}`;
function whereKey(where: any): string {
  const weekKey = where?.weekKey ?? where?.weekKey_boxId?.weekKey;
  const boxId = where?.boxId ?? where?.weekKey_boxId?.boxId ?? "alltag";
  return packKey(weekKey, boxId);
}

function packRow(weekKey: string, recipes: any[], boxId = "alltag") {
  const id = `pack-${weekKey}-${boxId}`;
  return {
    id,
    weekKey,
    startsOn: "2026-12-07",
    theme: "#0b0d10",
    accent: "#c9a227",
    boxId,
    active: true,
    pricePaid: 0,
    revealedCount: 0,
    openedAt: null,
    lockedAt: null,
    timeBudget: null,
    leftovers: [],
    freeSwapUsed: false,
    paidSwapUsed: false,
    cards: recipes.map((entry, index) => ({
      id: `card-${weekKey}-${boxId}-${index}`,
      packId: id,
      drawIndex: index,
      dayIndex: index,
      stage: null,
      fitNote: null,
      isNewStage: false,
      recipe: entry,
    })),
  };
}

vi.mock("../db", () => {
  const fake: any = {
  weekPack: {
    findUnique: async ({ where }: any) => state.packs.get(whereKey(where)) ?? null,
    findFirst: async ({ where }: any) => state.packs.get(whereKey(where)) ?? null,
    findMany: async ({ where }: any = {}) =>
      [...state.packs.values()].filter((row: any) => !where?.weekKey || row.weekKey === where.weekKey),
    count: async ({ where }: any = {}) =>
      [...state.packs.values()].filter((row: any) =>
        where?.active ? row.active : !where?.weekKey || row.weekKey === where.weekKey,
      ).length,
    create: async ({ data }: any) => {
      state.created += 1;
      const recipes = data.cards.create.map((card: any) => state.recipes.find((entry) => entry.id === card.recipeId));
      const row = packRow(data.weekKey, recipes, data.boxId);
      row.cards = row.cards.map((card: any, index: number) => ({
        ...card,
        dayIndex: data.cards.create[index]?.dayIndex ?? card.dayIndex,
      }));
      row.active = data.active ?? true;
      row.pricePaid = data.pricePaid ?? 0;
      state.packs.set(packKey(data.weekKey, data.boxId), row);
      return row;
    },
    updateMany: async ({ where, data }: any) => {
      const row = where?.id
        ? [...state.packs.values()].find((entry: any) => entry.id === where.id)
        : state.packs.get(whereKey(where));
      if (!row) return { count: 0 };
      if (where.revealedCount?.lte !== undefined && row.revealedCount > where.revealedCount.lte) {
        return { count: 0 };
      }
      if (where.freeSwapUsed === false && row.freeSwapUsed) return { count: 0 };
      if (where.freeSwapUsed === true && !row.freeSwapUsed) return { count: 0 };
      if (where.paidSwapUsed === false && row.paidSwapUsed) return { count: 0 };
      if (data.revealedCount !== undefined) row.revealedCount = data.revealedCount;
      if (data.openedAt !== undefined) row.openedAt = row.openedAt ?? data.openedAt;
      if (data.lockedAt !== undefined) row.lockedAt = data.lockedAt;
      if (data.active !== undefined) row.active = data.active;
      if (data.freeSwapUsed !== undefined) row.freeSwapUsed = data.freeSwapUsed;
      if (data.paidSwapUsed !== undefined) row.paidSwapUsed = data.paidSwapUsed;
      return { count: 1 };
    },
    update: async ({ where, data }: any) => {
      const row = [...state.packs.values()].find((entry) => entry.id === where.id);
      if (row) Object.assign(row, data);
      return row;
    },
  },
  weekPackCard: {
    findMany: async () => state.history.map((recipeId) => ({ recipeId })),
    findFirst: async ({ where }: any) => {
      const rows = [...state.packs.values()].flatMap((pack: any) =>
        pack.cards.map((card: any) => ({ ...card, pack })),
      );
      const excluded = typeof where.packId === "string" ? where.packId : where.packId?.not;
      return (
        rows.find(
          (card) =>
            card.dayIndex === where.dayIndex &&
            card.pack.weekKey === where.pack.weekKey &&
            card.packId !== excluded,
        ) ?? null
      );
    },
    findUnique: async ({ where }: any) => {
      const rows = [...state.packs.values()].flatMap((pack: any) =>
        pack.cards.map((card: any) => ({ ...card, pack })),
      );
      if (where.id) return rows.find((card) => card.id === where.id) ?? null;
      const key = where.packId_dayIndex;
      return (
        rows.find((card) => card.pack.id === key?.packId && card.dayIndex === key?.dayIndex) ?? null
      );
    },
    update: async ({ where, data }: any) => {
      const pack = [...state.packs.values()].find((entry: any) =>
        entry.cards.some((card: any) => card.id === where.id),
      ) as any;
      const card = pack?.cards.find((entry: any) => entry.id === where.id);
      if (card) Object.assign(card, data);
      return card ?? null;
    },
  },
  person: {
    findMany: async () => [],
  },
  recipe: {
    findMany: async () => state.recipes,
  },
  recipeCollection: {
    findMany: async () => [],
    upsert: async () => null,
    count: async () => 0,
  },
  weekPackSwap: {
    count: async () => state.swaps.length,
    create: async ({ data }: any) => {
      state.swaps.push(data);
      return data;
    },
  },
  shoppingItem: {
    findMany: async () => state.shopping.map((entry) => ({ name: entry.name })),
    create: async ({ data }: any) => {
      state.shopping.push(data);
      return data;
    },
  },
  talerAccount: {
    findUnique: async () => ({ id: "haushalt", balance: state.balance }),
    upsert: async ({ create, update }: any) => {
      state.balance = update?.balance?.increment
        ? state.balance + update.balance.increment
        : (create?.balance ?? state.balance);
      return { id: "haushalt", balance: state.balance };
    },
    update: async ({ data }: any) => {
      state.balance -= data.balance?.decrement ?? 0;
      return { id: "haushalt", balance: state.balance };
    },
  },
  talerEntry: {
    findUnique: async ({ where }: any) =>
      state.talerRefs.includes(where.ref) ? { ref: where.ref } : null,
    create: async ({ data }: any) => {
      state.talerRefs.push(data.ref);
      return data;
    },
  },
  $transaction: async (input: ((tx: any) => Promise<any>) | Promise<any>[]) =>
    typeof input === "function" ? input(fake) : Promise.all(input),
  };
  return { prisma: fake };
});

import {
  ensureWeekPack,
  lockWeekPack,
  revealWeekPackCard,
  setWeekPackDay,
  swapWeekPackCard,
} from "./store";
import { aggregateIngredients } from "./recipes";

beforeEach(() => {
  state.packs.clear();
  state.shopping = [];
  state.history = [];
  state.created = 0;
  state.balance = 100;
  state.talerRefs = [];
  state.swaps = [];
  state.recipes = [
    recipe("r1", [
      { name: "Tomaten", amount: 4, unit: null },
      { name: "Hackfleisch", amount: 500, unit: "g" },
    ]),
    recipe("r2", [
      { name: "Tomaten", amount: 2, unit: null },
      { name: "Milch", amount: 500, unit: "ml" },
    ]),
    ...Array.from({ length: 8 }, (_, index) =>
      recipe(`x${index}`, [{ name: `Zutat ${index}`, amount: 1, unit: null }]),
    ),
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
    const ingredients = aggregateIngredients(pack.cards.map((card) => card.recipe));
    expect(ingredients.length).toBeGreaterThan(1);
    const existing = ingredients[0];
    state.shopping.push({ name: existing.name });
    state.packs.get(packKey(pack.weekKey, pack.boxId))!.revealedCount = 7;
    const result = await lockWeekPack({ weekKey: pack.weekKey, personId: "a" });
    expect(result.added).toBe(ingredients.length - 1);
    expect(state.shopping.map((entry) => entry.name)).toEqual(ingredients.map((entry) => entry.name));
    const added = ingredients[1];
    expect(state.shopping.find((entry) => entry.name === added.name)?.category).toBeTruthy();
    const second = await lockWeekPack({ weekKey: pack.weekKey, personId: "b" });
    expect(second.alreadyLocked).toBe(true);
    expect(state.shopping).toHaveLength(ingredients.length);
  });

  it("zeigt Züge nur vorwärts und speichert den Fortschritt", async () => {
    const pack = await ensureWeekPack({ weekKey: "2026-W50", startsOn: "2026-12-07", personId: "a" });
    const first = await revealWeekPackCard({ weekKey: pack.weekKey, expectedIndex: 0 });
    expect(first.pack.revealedCount).toBe(1);
    expect(first.revealedIndex).toBe(0);
    const again = await revealWeekPackCard({ weekKey: pack.weekKey, expectedIndex: 0 });
    expect(again.pack.revealedCount).toBe(1);
    const jumped = await revealWeekPackCard({ weekKey: pack.weekKey, expectedIndex: 4 });
    expect(jumped.pack.revealedCount).toBe(5);
  });

  it("zieht eine bezahlte Kiste nur in die freien Plätze der Woche", async () => {
    const free = await ensureWeekPack({
      weekKey: "2026-W52",
      startsOn: "2026-12-21",
      personId: "a",
    });
    state.packs.get(packKey(free.weekKey, free.boxId))!.revealedCount = 3;
    const paid = await ensureWeekPack({
      weekKey: "2026-W52",
      startsOn: "2026-12-21",
      personId: "a",
      random: () => 0.4,
      boxId: "feierabend",
    });
    expect(paid.cards).toHaveLength(4);
    expect(paid.pricePaid).toBe(25);
    expect(paid.cards.map((card) => card.dayIndex)).toEqual([3, 4, 5, 6]);
    expect(state.balance).toBe(75);
  });

  it("bucht eine bezahlte Kiste einmal pro Woche ab", async () => {
    const first = await ensureWeekPack({
      weekKey: "2026-W52",
      startsOn: "2026-12-21",
      personId: "a",
      random: () => 0.4,
      boxId: "feierabend",
    });
    expect(first.pricePaid).toBe(25);
    expect(state.balance).toBe(75);
    const second = await ensureWeekPack({
      weekKey: "2026-W52",
      startsOn: "2026-12-21",
      personId: "b",
      boxId: "feierabend",
    });
    expect(second.id).toBe(first.id);
    expect(state.balance).toBe(75);
    expect(state.talerRefs).toHaveLength(1);
    expect(state.created).toBe(1);
  });

  it("tauscht erst gratis, dann für zehn Taler und sperrt danach", async () => {
    state.recipes = Array.from({ length: 30 }, (_, index) => recipe(`swap-${index}`, []));
    const pack = await ensureWeekPack({ weekKey: "2026-W50", startsOn: "2026-12-07", personId: "a" });
    state.packs.get(packKey(pack.weekKey, pack.boxId))!.revealedCount = 7;
    const cardId = pack.cards[0].id;
    const first = await swapWeekPackCard({
      weekKey: pack.weekKey,
      boxId: "alltag",
      cardId,
      random: () => 0.4,
    });
    expect(first.cost).toBe(0);
    expect(first.pack.freeSwapUsed).toBe(true);
    expect(first.pack.paidSwapUsed).toBe(false);

    const second = await swapWeekPackCard({
      weekKey: pack.weekKey,
      boxId: "alltag",
      cardId,
      random: () => 0.4,
    });
    expect(second.cost).toBe(10);
    expect(second.pack.paidSwapUsed).toBe(true);
    expect(state.balance).toBe(90);

    await expect(
      swapWeekPackCard({ weekKey: pack.weekKey, boxId: "alltag", cardId }),
    ).rejects.toMatchObject({ code: "no_swap" });
  });

  it("tauscht zwei Tage ohne doppelten Tag", async () => {
    const pack = await ensureWeekPack({ weekKey: "2026-W51", startsOn: "2026-12-14", personId: "a" });
    state.packs.get(packKey(pack.weekKey, pack.boxId))!.revealedCount = 7;
    const [first, second] = pack.cards;
    const moved = await setWeekPackDay({ cardId: first.id, dayIndex: second.dayIndex });
    expect(moved.cards.find((card) => card.id === first.id)?.dayIndex).toBe(second.dayIndex);
    expect(moved.cards.find((card) => card.id === second.id)?.dayIndex).toBe(first.dayIndex);
    expect(new Set(moved.cards.map((card) => card.dayIndex)).size).toBe(7);
  });

  it("tauscht nicht in eine andere Kiste", async () => {
    const alltag = packRow("2026-W51", [recipe("a", []), recipe("b", [])], "alltag");
    const feierabend = packRow("2026-W51", [recipe("c", []), recipe("d", [])], "feierabend");
    alltag.revealedCount = 2;
    feierabend.revealedCount = 2;
    alltag.cards[0].dayIndex = 0;
    feierabend.cards[0].dayIndex = 1;
    state.packs.set(packKey("2026-W51", "alltag"), alltag);
    state.packs.set(packKey("2026-W51", "feierabend"), feierabend);

    await expect(
      setWeekPackDay({ cardId: alltag.cards[0].id, dayIndex: 1 }),
    ).rejects.toThrow("Tauschen gilt innerhalb der Kiste.");
    expect(alltag.cards[0].dayIndex).toBe(0);
    expect(feierabend.cards[0].dayIndex).toBe(1);
  });
});
