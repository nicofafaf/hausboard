import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  balance: 500,
  draws: [] as any[],
  keys: [] as any[],
  chronik: [] as any[],
  talerEntries: [] as any[],
  recipes: [] as any[],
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
    ingredients: [{ name: "Tomaten", quantityText: "4", amount: 4, unit: null, raw: "Tomaten 4", sortOrder: 0 }],
    ...overrides,
  };
}

vi.mock("../db", () => {
  const fake: any = {
    recipe: {
      findMany: async () => state.recipes,
      findUnique: async ({ where }: any) => state.recipes.find((entry) => entry.id === where.id) ?? null,
    },
    person: {
      findMany: async () => [],
      findUnique: async ({ where }: any) => {
        const names: Record<string, { name: string }> = {
          nico: { name: "Nico" },
          selina: { name: "Selina" },
          lukas: { name: "Lukas" },
        };
        return names[String(where.id)] ?? null;
      },
    },
    kistenDraw: {
      count: async () => 0,
      findMany: async ({ take }: any = {}) =>
        state.draws
          .slice()
          .sort((a, b) => b.drawnAt.getTime() - a.drawnAt.getTime())
          .slice(0, take ?? undefined)
          .map((row) => ({
            ...row,
            recipe: state.recipes.find((entry) => entry.id === row.recipeId),
            mythicRecipe: row.mythicRecipeId
              ? state.recipes.find((entry) => entry.id === row.mythicRecipeId)
              : null,
            drawnBy: row.drawnByPersonId ? { name: "Nico" } : null,
          })),
      create: async ({ data }: any) => {
        state.seq += 1;
        const row = {
          id: `draw-${state.seq}`,
          variant: null,
          ...data,
          drawnAt: new Date(Date.UTC(2026, 11, 22, 12, 0, state.seq)),
        };
        state.draws.push(row);
        return {
          ...row,
          recipe: state.recipes.find((entry) => entry.id === row.recipeId),
          mythicRecipe: row.mythicRecipeId
            ? state.recipes.find((entry) => entry.id === row.mythicRecipeId)
            : null,
          drawnBy: row.drawnByPersonId ? { name: "Nico" } : null,
        };
      },
    },
    mythicKey: {
      findFirst: async ({ where }: any) =>
        state.keys.find((key) => key.usedAt === null || (where?.id && key.id === where.id)) ?? null,
      update: async ({ where, data }: any) => {
        const key = state.keys.find((entry) => entry.id === where.id);
        Object.assign(key, data);
        return key;
      },
      findMany: async () => state.keys,
      findUnique: async () => null,
      create: async ({ data }: any) => {
        const key = { id: `key-${state.keys.length + 1}`, usedAt: null, grantedAt: new Date(), ...data };
        state.keys.push(key);
        return key;
      },
    },
    chronikEntry: {
      create: async ({ data }: any) => {
        const entry = { id: `chronik-${state.chronik.length + 1}`, ...data };
        state.chronik.push(entry);
        return entry;
      },
      findMany: async ({ take }: any = {}) =>
        state.chronik.slice().sort((a, b) => b.drawnAt.getTime() - a.drawnAt.getTime()).slice(0, take ?? 60),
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
    $transaction: async (input: any) => (typeof input === "function" ? input(fake) : Promise.all(input)),
  };
  return { prisma: fake };
});

import { drawFromChest } from "../kisten/store";
import { MYTHIC_KEY_REASON } from "./schluss";

beforeEach(() => {
  state.balance = 500;
  state.draws = [];
  state.keys = [];
  state.chronik = [];
  state.talerEntries = [];
  state.seq = 0;
  state.recipes = [];
  for (let index = 0; index < 25; index += 1) {
    state.recipes.push(recipe(`a-${index}`, { timeMinutes: 10, costCents: 60 }));
  }
  for (let index = 0; index < 15; index += 1) {
    state.recipes.push(
      recipe(`f-${index}`, { timeMinutes: 50, costCents: 300, box: 4, group: "Ofengerichte mit Fleisch & Geflügel" }),
    );
  }
  for (let index = 0; index < 15; index += 1) {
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

describe("Mythic-Kiste, Schlüsselverbrauch und Hauschronik", () => {
  it("sperrt die Mythic-Kiste ohne Schlüssel und bucht keine Taler", async () => {
    await expect(
      drawFromChest({ chestId: "mythic", personId: "nico", weekKey: "2026-W52", random: () => 0.2 }),
    ).rejects.toMatchObject({ code: "key" });
    expect(state.draws).toHaveLength(0);
    expect(state.balance).toBe(500);
    expect(state.talerEntries).toHaveLength(0);
    expect(state.chronik).toHaveLength(0);
  });

  it("verbraucht einen Schlüssel, zieht Festessen/Goldstück plus mythisches Gericht und schreibt die Chronik", async () => {
    state.keys.push({
      id: "key-1",
      reason: MYTHIC_KEY_REASON.weekShare,
      weekKey: "2026-W51",
      note: null,
      grantedAt: new Date(Date.UTC(2026, 11, 21, 8, 0)),
      usedAt: null,
      usedOnDrawId: null,
    });
    const result = await drawFromChest({
      chestId: "mythic",
      personId: "nico",
      weekKey: "2026-W52",
      random: () => 0.2,
    });
    expect(result.draw.chestId).toBe("mythic");
    expect(["festessen", "gold"]).toContain(result.draw.stage);
    expect(result.draw.pricePaid).toBe(0);
    expect(result.draw.mythic).not.toBeNull();
    expect(result.draw.mythic?.id).not.toBe(result.draw.recipe.id);
    expect(result.draw.personName).toBe("Nico");
    expect(result.balance).toBe(500);
    expect(state.talerEntries).toHaveLength(0);
    // Schlüssel ist verbraucht.
    expect(state.keys[0].usedAt).not.toBeNull();
    expect(state.keys[0].usedOnDrawId).toBe(result.draw.id);
    // Genau ein Chronik-Eintrag mit Datum, Person, Gericht und Kiste.
    expect(state.chronik).toHaveLength(1);
    expect(state.chronik[0]).toMatchObject({
      drawId: result.draw.id,
      chestId: "mythic",
      recipeId: result.draw.mythic?.id,
      recipeName: result.draw.mythic?.name,
      personId: "nico",
      personName: "Nico",
    });
    expect(state.chronik[0].drawnAt instanceof Date).toBe(true);

    // Zweiter Zug ohne neuen Schlüssel scheitert.
    await expect(
      drawFromChest({ chestId: "mythic", personId: "nico", weekKey: "2026-W52", random: () => 0.2 }),
    ).rejects.toMatchObject({ code: "key" });
  });

  it("gibt der Regenbogen-Kiste ihre Farbvariante, speichert sie und bucht 250 Taler", async () => {
    const result = await drawFromChest({
      chestId: "regenbogen",
      personId: "selina",
      weekKey: "2026-W52",
      random: () => 0.1,
    });
    expect(result.draw.chestId).toBe("regenbogen");
    expect(result.draw.pricePaid).toBe(250);
    expect(result.balance).toBe(250);
    expect(result.draw.variant).toBe("morgenrot");
    expect(result.draw.mythic).toBeNull();
    expect(state.talerEntries[0]).toMatchObject({ amount: -250, source: "kiste" });
    expect(state.chronik).toHaveLength(0);
    // Neuladen zeigt denselben Zug mit derselben Variante.
    const { loadKistenOverview } = await import("../kisten/store");
    const overview = await loadKistenOverview("2026-W52");
    expect(overview.latest?.id).toBe(result.draw.id);
    expect(overview.latest?.variant).toBe("morgenrot");
  });
});
