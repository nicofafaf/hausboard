import { prisma } from "../db";
import { addDays, weekKeyOf } from "../date";
import {
  aggregateIngredients,
  normalizeIngredientKey,
  weekTheme,
  type RecipeRecord,
} from "./recipes";
import { classifyStage, drawPack, type BoxId, type StageId } from "./stages";

export interface WeekPackCardView {
  id: string;
  drawIndex: number;
  dayIndex: number;
  stage: StageId;
  recipe: RecipeRecord;
}

export interface WeekPackView {
  id: string;
  weekKey: string;
  startsOn: string;
  theme: string;
  accent: string;
  boxId: BoxId;
  revealedCount: number;
  openedAt: string | null;
  lockedAt: string | null;
  cards: WeekPackCardView[];
}

type RecipeRow = {
  id: string;
  box: number;
  group: string;
  name: string;
  timeMinutes: number | null;
  costCents: number | null;
  tags: string;
  normal: string;
  lowCarb: string;
  keto: string;
  hint: string;
  ingredients: {
    name: string;
    amount: number | null;
    unit: string | null;
    quantityText: string | null;
    raw: string;
  }[];
};

function toRecipe(row: RecipeRow): RecipeRecord {
  return {
    id: row.id,
    box: row.box,
    group: row.group,
    name: row.name,
    timeMinutes: row.timeMinutes,
    costCents: row.costCents,
    tags: row.tags,
    normal: row.normal,
    lowCarb: row.lowCarb,
    keto: row.keto,
    hint: row.hint,
    ingredients: row.ingredients.map((ingredient) => ({
      name: ingredient.name,
      amount: ingredient.amount,
      unit: ingredient.unit,
      quantityText: ingredient.quantityText,
      raw: ingredient.raw,
    })),
  };
}

const PACK_INCLUDE = {
  cards: {
    orderBy: { drawIndex: "asc" as const },
    include: {
      recipe: {
        include: { ingredients: { orderBy: { sortOrder: "asc" as const } } },
      },
    },
  },
};

function toView(row: {
  id: string;
  weekKey: string;
  startsOn: string;
  theme: string;
  accent: string;
  boxId: string;
  revealedCount: number;
  openedAt: Date | null;
  lockedAt: Date | null;
  cards: { id: string; drawIndex: number; dayIndex: number; stage: string | null; recipe: RecipeRow }[];
}): WeekPackView {
  return {
    id: row.id,
    weekKey: row.weekKey,
    startsOn: row.startsOn,
    theme: row.theme,
    accent: row.accent,
    boxId: row.boxId as BoxId,
    revealedCount: Math.max(0, Math.min(7, row.revealedCount)),
    openedAt: row.openedAt?.toISOString() ?? null,
    lockedAt: row.lockedAt?.toISOString() ?? null,
    cards: row.cards.map((card) => {
      const recipe = toRecipe(card.recipe);
      return {
        id: card.id,
        drawIndex: card.drawIndex,
        dayIndex: card.dayIndex,
        stage: (card.stage as StageId | null) ?? classifyStage(recipe),
        recipe,
      };
    }),
  };
}

export async function getWeekPack(weekKey: string): Promise<WeekPackView | null> {
  const row = await prisma.weekPack.findUnique({ where: { weekKey }, include: PACK_INCLUDE });
  return row ? toView(row) : null;
}

/**
 * Zieht das Pack genau einmal. Jede Person darf den ersten Aufruf auslösen;
 * die unique weekKey-Spalte entscheidet bei gleichzeitigen Aufrufen.
 */
export async function ensureWeekPack(input: {
  weekKey: string;
  startsOn: string;
  personId: string;
  random?: () => number;
}): Promise<WeekPackView> {
  const existing = await getWeekPack(input.weekKey);
  if (existing) return existing;

  const historyKeys = Array.from({ length: 8 }, (_, index) =>
    weekKeyOf(addDays(input.startsOn, -7 * (index + 1))),
  );
  const [historyRows, recipeRows] = await Promise.all([
    prisma.weekPackCard.findMany({
      where: { pack: { weekKey: { in: historyKeys } } },
      select: { recipeId: true },
    }),
    prisma.recipe.findMany({
      select: {
        id: true,
        box: true,
        group: true,
        name: true,
        timeMinutes: true,
        costCents: true,
        tags: true,
      },
    }),
  ]);

  const chosen = drawPack(
    recipeRows,
    "alltag",
    input.random,
    historyRows.map((row) => row.recipeId),
  );
  const theme = weekTheme(input.weekKey);

  try {
    const created = await prisma.weekPack.create({
      data: {
        weekKey: input.weekKey,
        startsOn: input.startsOn,
        theme: theme.base,
        accent: theme.accent,
        boxId: "alltag",
        revealedCount: 0,
        drawnByPersonId: input.personId,
        cards: {
          create: chosen.map((card, index) => ({
            recipeId: card.recipe.id,
            drawIndex: index,
            dayIndex: index,
            stage: card.stage,
            sortOrder: index,
          })),
        },
      },
      include: PACK_INCLUDE,
    });
    return toView(created);
  } catch {
    // Zwei Geräte gleichzeitig: das zuerst gespeicherte Pack gilt für alle.
    const raced = await getWeekPack(input.weekKey);
    if (raced) return raced;
    throw new Error("Wochenpack konnte nicht gespeichert werden.");
  }
}

/**
 * Zeigt den nächsten Zug. Der erwartete Index kommt vom Client, gespeichert
 * wird aber nur vorwärts. Zwei Geräte können so nie einen Zug zurückdrehen.
 */
export async function revealWeekPackCard(input: {
  weekKey: string;
  expectedIndex: number;
}): Promise<{ pack: WeekPackView; revealedIndex: number }> {
  const index = Math.max(0, Math.min(6, Math.trunc(input.expectedIndex)));
  const current = await prisma.weekPack.findUnique({
    where: { weekKey: input.weekKey },
    select: { openedAt: true },
  });
  await prisma.weekPack.updateMany({
    where: { weekKey: input.weekKey, revealedCount: { lte: index } },
    data: {
      revealedCount: index + 1,
      ...(current?.openedAt ? {} : { openedAt: new Date() }),
    },
  });
  const pack = await getWeekPack(input.weekKey);
  if (!pack) throw new Error("Wochenpack fehlt.");
  return { pack, revealedIndex: Math.min(index, pack.revealedCount - 1) };
}

/** Setzt ein Gericht auf einen Tag; das bisherige Gericht tauscht mit. */
export async function setWeekPackDay(input: {
  cardId: string;
  dayIndex: number;
}): Promise<WeekPackView> {
  const dayIndex = Math.max(0, Math.min(6, Math.trunc(input.dayIndex)));
  const card = await prisma.weekPackCard.findUnique({
    where: { id: input.cardId },
    include: { pack: true },
  });
  if (!card) throw new Error("Gericht fehlt.");
  if (card.drawIndex >= card.pack.revealedCount) throw new Error("Dieser Zug ist noch verdeckt.");
  if (card.dayIndex === dayIndex) return (await getWeekPack(card.pack.weekKey))!;

  await prisma.$transaction(async (tx) => {
    const other = await tx.weekPackCard.findUnique({
      where: { packId_dayIndex: { packId: card.packId, dayIndex } },
    });
    await tx.weekPackCard.update({ where: { id: card.id }, data: { dayIndex: -1 } });
    if (other) {
      await tx.weekPackCard.update({ where: { id: other.id }, data: { dayIndex: card.dayIndex } });
    }
    await tx.weekPackCard.update({ where: { id: card.id }, data: { dayIndex } });
  });

  const pack = await getWeekPack(card.pack.weekKey);
  if (!pack) throw new Error("Wochenpack fehlt.");
  return pack;
}

const SHOPPING_CATEGORY: Record<string, string> = {
  Obst: "Obst und Gemüse",
  Gemüse: "Obst und Gemüse",
  Fleisch: "Fleisch",
  Milch: "Milchprodukte",
  Vorrat: "Vorrat",
};

/**
 * Schreibt die sieben Gerichte in die Woche und legt die zusammengefassten
 * Zutaten in die Einkaufsliste. Vorhandene offene Artikel bleiben einmalig.
 */
export async function lockWeekPack(input: {
  weekKey: string;
  personId: string;
}): Promise<{ added: number; total: number; alreadyLocked: boolean }> {
  return prisma.$transaction(async (tx) => {
    const pack = await tx.weekPack.findUnique({
      where: { weekKey: input.weekKey },
      include: PACK_INCLUDE,
    });
    if (!pack) throw new Error("Wochenpack fehlt.");
    if (pack.lockedAt) return { added: 0, total: 0, alreadyLocked: true };
    if (pack.revealedCount < 7) throw new Error("Erst alle sieben Züge zeigen.");

    const recipes = pack.cards.map((card) => toRecipe(card.recipe));
    const ingredients = aggregateIngredients(recipes);
    const existing = await tx.shoppingItem.findMany({
      where: { deletedAt: null, done: false },
      select: { name: true },
    });
    const known = new Set(existing.map((item) => normalizeIngredientKey(item.name)));
    let added = 0;

    for (const ingredient of ingredients) {
      const key = normalizeIngredientKey(ingredient.name);
      if (!key || known.has(key)) continue;
      known.add(key);
      await tx.shoppingItem.create({
        data: {
          name: ingredient.name.slice(0, 80),
          quantity: ingredient.quantity?.slice(0, 40) ?? null,
          category: SHOPPING_CATEGORY[ingredient.category] ?? "Vorrat",
          createdByPersonId: input.personId,
        },
      });
      added += 1;
    }

    await tx.weekPack.update({
      where: { id: pack.id },
      data: { lockedAt: new Date() },
    });
    return { added, total: ingredients.length, alreadyLocked: false };
  });
}

export async function listWeekPackCards(weekKey: string): Promise<WeekPackCardView[]> {
  const pack = await getWeekPack(weekKey);
  return pack?.cards ?? [];
}
