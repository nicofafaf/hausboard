import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import { normalizeIngredientKey, categoryForIngredient } from "../wochenpack/recipes";
import { classifyStage, STAGE_ORDER, type DrawRecipe, type StageId } from "../wochenpack/stages";
import {
  CHEST_BY_ID,
  chestPrice,
  drawKistenDish,
  isChestId,
  type ChestId,
  type KistenDrawn,
} from "./staffel";

export interface KistenIngredientView {
  name: string;
  quantity: string | null;
}

export interface KistenRecipeView {
  id: string;
  name: string;
  group: string;
  timeMinutes: number | null;
  costCents: number | null;
  tags: string;
  ingredients: KistenIngredientView[];
}

export interface KistenDrawView {
  id: string;
  chestId: ChestId;
  stage: StageId;
  pricePaid: number;
  weekKey: string;
  drawnAt: string;
  recipe: KistenRecipeView;
}

export interface KistenOverview {
  balance: number;
  weekKey: string;
  freeAlltagUsed: boolean;
  latest: KistenDrawView | null;
  history: KistenDrawView[];
}

export class KistenError extends Error {
  constructor(
    public readonly code: "chest" | "taler" | "recipes",
    message: string,
  ) {
    super(message);
    this.name = "KistenError";
  }
}

const RECIPE_SELECT = {
  id: true,
  box: true,
  group: true,
  name: true,
  timeMinutes: true,
  costCents: true,
  tags: true,
  ingredients: {
    orderBy: { sortOrder: "asc" as const },
    select: { name: true, amount: true, unit: true, quantityText: true, raw: true },
  },
};

const DRAW_INCLUDE = {
  recipe: {
    include: {
      ingredients: { orderBy: { sortOrder: "asc" as const } },
    },
  },
};

type DrawRow = {
  id: string;
  chestId: string;
  stage: string;
  pricePaid: number;
  weekKey: string;
  drawnAt: Date;
  recipe: {
    id: string;
    name: string;
    group: string;
    timeMinutes: number | null;
    costCents: number | null;
    tags: string;
    ingredients: { name: string; quantityText?: string | null; amount?: number | null; unit?: string | null }[];
  };
};

function stageOf(value: string): StageId {
  return (STAGE_ORDER as readonly string[]).includes(value) ? (value as StageId) : "alltag";
}

function quantityOf(ingredient: { name: string; quantityText?: string | null; amount?: number | null; unit?: string | null }): string | null {
  if (ingredient.quantityText) return ingredient.quantityText;
  if (ingredient.amount != null) {
    return `${ingredient.amount}${ingredient.unit ? ` ${ingredient.unit}` : ""}`;
  }
  return null;
}

function toView(row: DrawRow): KistenDrawView {
  return {
    id: row.id,
    chestId: isChestId(row.chestId) ? row.chestId : "alltag",
    stage: stageOf(row.stage),
    pricePaid: row.pricePaid,
    weekKey: row.weekKey,
    drawnAt: row.drawnAt.toISOString(),
    recipe: {
      id: row.recipe.id,
      name: row.recipe.name,
      group: row.recipe.group,
      timeMinutes: row.recipe.timeMinutes,
      costCents: row.recipe.costCents,
      tags: row.recipe.tags,
      ingredients: row.recipe.ingredients.map((ingredient) => ({
        name: ingredient.name,
        quantity: quantityOf(ingredient),
      })),
    },
  };
}

export const KISTEN_HISTORY_LIMIT = 20;

export async function loadKistenOverview(weekKey: string = weekKeyOf(todayKey())): Promise<KistenOverview> {
  const [account, freeCount, rows] = await Promise.all([
    prisma.talerAccount.findUnique({ where: { id: "haushalt" } }),
    prisma.kistenDraw.count({ where: { chestId: "alltag", pricePaid: 0, weekKey } }),
    prisma.kistenDraw.findMany({
      orderBy: { drawnAt: "desc" },
      take: KISTEN_HISTORY_LIMIT,
      include: DRAW_INCLUDE,
    }),
  ]);
  const history = rows.map((row) => toView(row as DrawRow));
  return {
    balance: account?.balance ?? 0,
    weekKey,
    freeAlltagUsed: freeCount > 0,
    latest: history[0] ?? null,
    history,
  };
}

export async function getKistenDraw(id: string): Promise<KistenDrawView | null> {
  const row = await prisma.kistenDraw.findUnique({ where: { id }, include: DRAW_INCLUDE });
  return row ? toView(row as DrawRow) : null;
}

/**
 * Zieht genau ein Gericht aus einer Kiste und bucht den Preis ab.
 * Alles, was Taler kostet, wird in derselben Transaktion geprüft und gebucht;
 * die Gratis-Alltagskiste zählt nur einmal pro Kalenderwoche.
 */
export async function drawFromChest(input: {
  chestId: ChestId;
  personId: string | null;
  weekKey?: string;
  random?: () => number;
}): Promise<{ draw: KistenDrawView; balance: number; freeAlltagUsed: boolean }> {
  if (!isChestId(input.chestId)) throw new KistenError("chest", "Unbekannte Kiste.");
  const chest = CHEST_BY_ID[input.chestId];
  const weekKey = input.weekKey ?? weekKeyOf(todayKey());

  const [recipeRows, people, recentRows] = await Promise.all([
    prisma.recipe.findMany({ select: RECIPE_SELECT }),
    prisma.person.findMany({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
      select: { id: true, name: true, allergies: true, dislikes: true },
    }),
    prisma.kistenDraw.findMany({
      orderBy: { drawnAt: "desc" },
      take: 40,
      select: { recipeId: true },
    }),
  ]);

  const recipes: DrawRecipe[] = (recipeRows as {
    id: string;
    box: number;
    group: string;
    name: string;
    timeMinutes: number | null;
    costCents: number | null;
    tags: string;
    ingredients: { name: string }[];
  }[]).map((row) => ({
    id: row.id,
    box: row.box,
    group: row.group,
    name: row.name,
    timeMinutes: row.timeMinutes,
    costCents: row.costCents,
    tags: row.tags,
    ingredients: row.ingredients.map((ingredient) => ({ name: ingredient.name })),
  }));

  let drawn: KistenDrawn;
  try {
    drawn = drawKistenDish(recipes, input.chestId, input.random, {
      people,
      historyIds: recentRows.map((row) => row.recipeId),
    });
  } catch {
    throw new KistenError("recipes", "Kein passendes Gericht in dieser Kiste.");
  }
  const result = await prisma.$transaction(async (tx) => {
    const freeCount = await tx.kistenDraw.count({
      where: { chestId: "alltag", pricePaid: 0, weekKey },
    });
    const price = chestPrice(input.chestId, freeCount > 0);
    const account = await tx.talerAccount.findUnique({ where: { id: "haushalt" } });
    if (price > 0 && (!account || account.balance < price)) {
      throw new KistenError("taler", "Zu wenige Taler für diese Kiste.");
    }
    const created = await tx.kistenDraw.create({
      data: {
        chestId: input.chestId,
        recipeId: drawn.recipe.id,
        stage: drawn.stage,
        pricePaid: price,
        weekKey,
        drawnByPersonId: input.personId,
      },
      include: DRAW_INCLUDE,
    });
    let balance = account?.balance ?? 0;
    if (price > 0) {
      const updated = await tx.talerAccount.update({
        where: { id: "haushalt" },
        data: { balance: { decrement: price } },
      });
      balance = updated.balance;
      await tx.talerEntry.create({
        data: {
          amount: -price,
          reason: `${chest.label} (${weekKey})`,
          source: "kiste",
          ref: `kisten:${created.id}`,
        },
      });
    }
    return {
      draw: toView(created as DrawRow),
      balance,
      freeAlltagUsed: Boolean(freeCount > 0) || (input.chestId === "alltag" && price === 0),
    };
  });
  return result;
}

/** Fehlende Zutaten auf die Einkaufsliste setzen; vorhandene bleiben einmalig. */
export async function addMissingIngredients(input: {
  recipeId: string;
  names: readonly string[];
  personId: string | null;
}): Promise<{ added: number; total: number }> {
  const recipe = await prisma.recipe.findUnique({
    where: { id: input.recipeId },
    select: { ingredients: { orderBy: { sortOrder: "asc" }, select: { name: true, quantityText: true } } },
  });
  if (!recipe) throw new KistenError("recipes", "Gericht nicht gefunden.");
  const wanted = new Set(input.names.map((name) => normalizeIngredientKey(name)));
  const missing = recipe.ingredients.filter((ingredient) => wanted.has(normalizeIngredientKey(ingredient.name)));
  if (missing.length === 0) return { added: 0, total: 0 };

  const existing = await prisma.shoppingItem.findMany({
    where: { deletedAt: null, done: false },
    select: { name: true },
  });
  const known = new Set(existing.map((item) => normalizeIngredientKey(item.name)));
  let added = 0;
  for (const ingredient of missing) {
    const key = normalizeIngredientKey(ingredient.name);
    if (!key || known.has(key)) continue;
    known.add(key);
    await prisma.shoppingItem.create({
      data: {
        name: ingredient.name.slice(0, 80),
        quantity: ingredient.quantityText?.slice(0, 40) ?? null,
        category: categoryForIngredient(ingredient.name),
        createdByPersonId: input.personId,
      },
    });
    added += 1;
  }
  return { added, total: missing.length };
}

export { classifyStage };
