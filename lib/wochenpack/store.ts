import { prisma } from "../db";
import { addDays, weekKeyOf } from "../date";
import {
  aggregateIngredients,
  normalizeIngredientKey,
  weekTheme,
  type RecipeRecord,
} from "./recipes";
import {
  BOXES,
  STAGE_BY_ID,
  classifyStage,
  drawPack,
  type BoxId,
  type StageId,
} from "./stages";
import { normalizeLeftovers, normalizeTimeBudget } from "./preferences";
import { recordDrawnRecipes } from "./collection";

export interface WeekPackCardView {
  id: string;
  drawIndex: number;
  dayIndex: number;
  stage: StageId;
  fitNote: string | null;
  isNewStage: boolean;
  recipe: RecipeRecord;
}

export interface WeekPackView {
  id: string;
  weekKey: string;
  startsOn: string;
  theme: string;
  accent: string;
  boxId: BoxId;
  active: boolean;
  pricePaid: number;
  revealedCount: number;
  timeBudget: number | null;
  leftovers: string[];
  freeSwapUsed: boolean;
  paidSwapUsed: boolean;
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
  active: boolean;
  pricePaid: number;
  revealedCount: number;
  timeBudget: number | null;
  leftovers: string[];
  freeSwapUsed: boolean;
  paidSwapUsed: boolean;
  openedAt: Date | null;
  lockedAt: Date | null;
  cards: {
    id: string;
    drawIndex: number;
    dayIndex: number;
    stage: string | null;
    fitNote: string | null;
    isNewStage: boolean;
    recipe: RecipeRow;
  }[];
}): WeekPackView {
  return {
    id: row.id,
    weekKey: row.weekKey,
    startsOn: row.startsOn,
    theme: row.theme,
    accent: row.accent,
    boxId: row.boxId as BoxId,
    active: row.active,
    pricePaid: row.pricePaid,
    revealedCount: Math.max(0, Math.min(row.cards.length, row.revealedCount)),
    timeBudget: row.timeBudget,
    leftovers: row.leftovers,
    freeSwapUsed: row.freeSwapUsed,
    paidSwapUsed: row.paidSwapUsed,
    openedAt: row.openedAt?.toISOString() ?? null,
    lockedAt: row.lockedAt?.toISOString() ?? null,
    cards: row.cards.map((card) => {
      const recipe = toRecipe(card.recipe);
      return {
        id: card.id,
        drawIndex: card.drawIndex,
        dayIndex: card.dayIndex,
        stage: (card.stage as StageId | null) ?? classifyStage(recipe),
        fitNote: card.fitNote,
        isNewStage: card.isNewStage,
        recipe,
      };
    }),
  };
}

export async function getWeekPack(weekKey: string, boxId: BoxId = "alltag"): Promise<WeekPackView | null> {
  const row = await prisma.weekPack.findUnique({
    where: { weekKey_boxId: { weekKey, boxId } },
    include: PACK_INCLUDE,
  });
  return row ? toView(row) : null;
}

export async function getActiveWeekPack(weekKey: string): Promise<WeekPackView | null> {
  const row = await prisma.weekPack.findFirst({
    where: { weekKey, active: true },
    include: PACK_INCLUDE,
  });
  if (row) return toView(row);
  return getWeekPack(weekKey, "alltag");
}

export async function listWeekPacks(weekKey: string): Promise<WeekPackView[]> {
  const rows = await prisma.weekPack.findMany({
    where: { weekKey },
    include: PACK_INCLUDE,
  });
  const order: BoxId[] = ["alltag", "feierabend", "festtag"];
  return rows
    .map(toView)
    .sort((left, right) => order.indexOf(left.boxId) - order.indexOf(right.boxId));
}

export async function getTalerBalance(): Promise<number> {
  const account = await prisma.talerAccount.findUnique({ where: { id: "haushalt" } });
  return account?.balance ?? 0;
}

export async function creditTaler(
  amount: number,
  reason: string,
  ref: string,
  source = "allgemein",
): Promise<number> {
  const value = Math.max(1, Math.trunc(amount));
  return prisma.$transaction(async (tx) => {
    const exists = await tx.talerEntry.findUnique({ where: { ref } });
    if (exists) return (await tx.talerAccount.findUnique({ where: { id: "haushalt" } }))?.balance ?? 0;
    const account = await tx.talerAccount.upsert({
      where: { id: "haushalt" },
      create: { id: "haushalt", balance: value },
      update: { balance: { increment: value } },
    });
    await tx.talerEntry.create({ data: { amount: value, reason, source, ref } });
    return account.balance;
  });
}

export async function debitTaler(
  amount: number,
  reason: string,
  ref: string,
  source = "allgemein",
): Promise<number> {
  const value = Math.max(1, Math.trunc(amount));
  return prisma.$transaction(async (tx) => {
    const account = await tx.talerAccount.findUnique({ where: { id: "haushalt" } });
    if (!account || account.balance < value) throw new Error("Zu wenige Taler.");
    const updated = await tx.talerAccount.update({
      where: { id: "haushalt" },
      data: { balance: { decrement: value } },
    });
    await tx.talerEntry.create({ data: { amount: -value, reason, source, ref } });
    return updated.balance;
  });
}

export class WeekPackFullError extends Error {
  constructor() {
    super("Die Woche ist voll.");
    this.name = "WeekPackFullError";
  }
}

/**
 * Zieht das Pack genau einmal. Jede Person darf den ersten Aufruf auslösen;
 * die unique weekKey-Spalte entscheidet bei gleichzeitigen Aufrufen.
 * Die Alltagskiste zieht immer sieben; bezahlte Kisten nur so viele Gerichte,
 * wie in der Woche noch Plätze frei sind.
 */
export async function ensureWeekPack(input: {
  weekKey: string;
  startsOn: string;
  personId: string;
  random?: () => number;
  boxId?: BoxId;
  timeBudget?: number | null;
  leftovers?: readonly string[];
}): Promise<WeekPackView> {
  const boxId = input.boxId ?? "alltag";
  const existing = await getWeekPack(input.weekKey, boxId);
  if (existing) return existing;
  const box = BOXES.find((entry) => entry.id === boxId);
  if (!box) throw new Error("Unbekannte Kiste.");

  const historyKeys = Array.from({ length: 8 }, (_, index) =>
    weekKeyOf(addDays(input.startsOn, -7 * (index + 1))),
  );
  const [historyRows, recipeRows, people, weekSwaps, weekPacks] = await Promise.all([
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
        ingredients: { select: { name: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
    prisma.person.findMany({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
      select: { id: true, name: true, allergies: true, dislikes: true },
    }),
    prisma.weekPackSwap.count({ where: { pack: { weekKey: input.weekKey } } }),
    prisma.weekPack.findMany({
      where: { weekKey: input.weekKey },
      select: {
        revealedCount: true,
        cards: { select: { drawIndex: true, dayIndex: true } },
      },
    }),
  ]);

  const timeBudget = normalizeTimeBudget(input.timeBudget);
  const leftovers = normalizeLeftovers(input.leftovers ?? []);
  const usedSlots = weekPacks.reduce((sum, pack) => sum + Math.max(0, pack.revealedCount), 0);
  const freeSlots = Math.max(0, 7 - usedSlots);
  const drawCount = freeSlots;
  if (drawCount <= 0) throw new WeekPackFullError();
  const usedDays = new Set(
    weekPacks.flatMap((pack) =>
      pack.cards
        .filter((card) => card.drawIndex < pack.revealedCount)
        .map((card) => card.dayIndex),
    ),
  );
  const freeDays = Array.from({ length: 7 }, (_, index) => index).filter(
    (index) => !usedDays.has(index),
  );
  const chosen = drawPack(
    recipeRows,
    boxId,
    input.random,
    historyRows.map((row) => row.recipeId),
    drawCount,
    { people, timeBudget, leftovers },
  );
  const theme = weekTheme(input.weekKey);
  const active =
    boxId === "alltag" &&
    (await prisma.weekPack.count({ where: { weekKey: input.weekKey, active: true } })) === 0;

  // Erst zeichnen, dann abbuchen: ein leerer Filter kostet keine Taler.
  if (box.price > 0) {
    await debitTaler(box.price, `${box.label} für ${input.weekKey}`, `box:${input.weekKey}:${boxId}`, "kiste");
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const firstStages = await recordDrawnRecipes(
        tx,
        chosen.map((card) => ({ recipeId: card.recipe.id, stage: card.stage })),
      );
      const marked = new Set<StageId>();
      return tx.weekPack.create({
        data: {
          weekKey: input.weekKey,
          startsOn: input.startsOn,
          theme: theme.base,
          accent: theme.accent,
          boxId,
          active,
          pricePaid: box.price,
          revealedCount: 0,
          timeBudget,
          leftovers,
          freeSwapUsed: weekSwaps >= 1,
          paidSwapUsed: weekSwaps >= 2,
          drawnByPersonId: input.personId,
          cards: {
            create: chosen.map((card, index) => {
              const isNewStage =
                firstStages.has(card.stage) && !marked.has(card.stage);
              if (isNewStage) marked.add(card.stage);
              return {
                recipeId: card.recipe.id,
                drawIndex: index,
                // Bezahlte Kisten füllen die freien Tage der Woche. So bleiben
                // Free- und bezahlte Kisten in einer Tagesansicht eindeutig.
                dayIndex: boxId === "alltag" ? index : (freeDays[index] ?? index),
                stage: card.stage,
                sortOrder: index,
                fitNote: card.fitNote ?? null,
                isNewStage,
              };
            }),
          },
        },
        include: PACK_INCLUDE,
      });
    });
    return toView(created);
  } catch {
    // Zwei Geräte gleichzeitig: das zuerst gespeicherte Pack gilt für alle.
    const raced = await getWeekPack(input.weekKey, boxId);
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
  boxId?: BoxId;
  expectedIndex: number;
}): Promise<{ pack: WeekPackView; revealedIndex: number; newStage: boolean }> {
  const boxId = input.boxId ?? "alltag";
  const current = await prisma.weekPack.findUnique({
    where: { weekKey_boxId: { weekKey: input.weekKey, boxId } },
    select: {
      openedAt: true,
      revealedCount: true,
      cards: { select: { id: true, isNewStage: true, drawIndex: true } },
    },
  });
  const cards = current?.cards ?? [];
  const weekCounts = await prisma.weekPack.findMany({
    where: { weekKey: input.weekKey },
    select: { revealedCount: true },
  });
  const weekRevealed = weekCounts.reduce((sum, pack) => sum + Math.max(0, pack.revealedCount), 0);
  if (weekRevealed >= 7 && current && current.revealedCount < cards.length) {
    throw new WeekPackFullError();
  }
  const index = Math.max(0, Math.min(Math.max(0, cards.length - 1), Math.trunc(input.expectedIndex)));
  const nextCard = cards.find((card) => card.drawIndex === index) ?? null;
  await prisma.$transaction([
    prisma.weekPack.updateMany({
      where: { weekKey: input.weekKey, boxId: { not: boxId } },
      data: { active: false },
    }),
    prisma.weekPack.updateMany({
      where: { weekKey: input.weekKey, boxId, revealedCount: { lte: index } },
      data: {
        active: true,
        revealedCount: index + 1,
        ...(current?.openedAt ? {} : { openedAt: new Date() }),
      },
    }),
    ...(nextCard?.isNewStage
      ? [prisma.weekPackCard.update({ where: { id: nextCard.id }, data: { isNewStage: false } })]
      : []),
  ]);
  const pack = await getWeekPack(input.weekKey, boxId);
  if (!pack) throw new Error("Wochenpack fehlt.");
  return {
    pack,
    revealedIndex: Math.min(index, pack.revealedCount - 1),
    newStage: Boolean(nextCard?.isNewStage),
  };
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
    const foreign = await tx.weekPackCard.findFirst({
      where: {
        dayIndex,
        pack: { weekKey: card.pack.weekKey },
        packId: { not: card.packId },
      },
      select: { id: true },
    });
    if (foreign) throw new Error("Tauschen gilt innerhalb der Kiste.");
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
  Obst: "Obst",
  Gemüse: "Gemüse",
  Fleisch: "Fleisch",
  Milch: "Milch",
  Vorrat: "Vorrat",
};

/**
 * Schreibt die sieben Gerichte in die Woche und legt die zusammengefassten
 * Zutaten in die Einkaufsliste. Vorhandene offene Artikel bleiben einmalig.
 */
export async function lockWeekPack(input: {
  weekKey: string;
  personId: string;
  boxId?: BoxId;
}): Promise<{ added: number; total: number; alreadyLocked: boolean }> {
  return prisma.$transaction(async (tx) => {
    const packs = await tx.weekPack.findMany({
      where: { weekKey: input.weekKey },
      include: PACK_INCLUDE,
    });
    if (packs.length === 0) throw new Error("Wochenpack fehlt.");
    if (packs.every((pack) => pack.lockedAt)) {
      return { added: 0, total: 0, alreadyLocked: true };
    }
    const totalRevealed = packs.reduce((sum, pack) => sum + pack.revealedCount, 0);
    if (totalRevealed < 7) throw new Error("Erst alle Züge zeigen.");

    const recipes = packs.flatMap((pack) =>
      pack.cards
        .filter((card) => card.drawIndex < pack.revealedCount)
        .map((card) => toRecipe(card.recipe)),
    );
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

    await tx.weekPack.updateMany({
      where: { weekKey: input.weekKey },
      data: { lockedAt: new Date() },
    });
    return { added, total: ingredients.length, alreadyLocked: false };
  });
}

export async function listWeekPackCards(weekKey: string): Promise<WeekPackCardView[]> {
  const pack = await getWeekPack(weekKey);
  return pack?.cards ?? [];
}

export type SwapErrorCode = "not_found" | "no_swap" | "no_match" | "taler";

export class WeekPackSwapError extends Error {
  constructor(
    public readonly code: SwapErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "WeekPackSwapError";
  }
}

/**
 * Tauscht genau eine gezogene Karte gegen ein Gericht derselben oder einer
 * höheren Stufe. Erster Umtausch gratis, zweiter 10 Taler, danach keiner.
 * Die Sammlung zählt das neue Gericht zusätzlich; das alte bleibt gezogen.
 */
export async function swapWeekPackCard(input: {
  weekKey: string;
  boxId: BoxId;
  cardId: string;
  random?: () => number;
}): Promise<{ pack: WeekPackView; newStage: boolean; cost: number }> {
  const pack = await prisma.weekPack.findUnique({
    where: { weekKey_boxId: { weekKey: input.weekKey, boxId: input.boxId } },
    include: PACK_INCLUDE,
  });
  if (!pack) throw new WeekPackSwapError("not_found", "Kiste nicht gefunden.");
  const card = pack.cards.find((entry) => entry.id === input.cardId);
  if (!card || card.drawIndex >= pack.revealedCount) {
    throw new WeekPackSwapError("not_found", "Dieses Gericht ist noch verdeckt.");
  }
  const weekSwaps = await prisma.weekPackSwap.count({
    where: { pack: { weekKey: input.weekKey } },
  });
  const cost = weekSwaps === 0 ? 0 : weekSwaps === 1 ? 10 : null;
  if (cost === null) {
    throw new WeekPackSwapError("no_swap", "Für diese Woche ist kein Umtausch mehr frei.");
  }

  const [people, recipeRows] = await Promise.all([
    prisma.person.findMany({
      where: { active: true, role: { in: ["ADMIN", "FAMILY"] } },
      select: { id: true, name: true, allergies: true, dislikes: true },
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
        ingredients: { select: { name: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
  ]);

  let drawn;
  try {
    drawn = drawPack(
      recipeRows,
      input.boxId,
      input.random,
      [],
      1,
      {
        people,
        timeBudget: pack.timeBudget,
        leftovers: pack.leftovers,
        skipIds: pack.cards.map((entry) => entry.recipeId),
        minStage: (card.stage as StageId | null) ?? classifyStage(card.recipe),
      },
    )[0];
  } catch {
    throw new WeekPackSwapError(
      "no_match",
      "Kein passendes Gericht in dieser Stufe gefunden.",
    );
  }
  if (!drawn) throw new WeekPackSwapError("no_match", "Kein passendes Gericht gefunden.");

  const firstStages = await prisma.$transaction(async (tx) => {
    // Ein Umtausch gilt für die ganze Woche, nicht je Kiste.
    await tx.weekPack.updateMany({
      where: { weekKey: input.weekKey },
      data: cost === 0 ? { freeSwapUsed: true } : { paidSwapUsed: true },
    });

    if (cost > 0) {
      const account = await tx.talerAccount.findUnique({ where: { id: "haushalt" } });
      if (!account || account.balance < cost) {
        throw new WeekPackSwapError("taler", "Zu wenige Taler für den Umtausch.");
      }
      await tx.talerAccount.update({
        where: { id: "haushalt" },
        data: { balance: { decrement: cost } },
      });
      await tx.talerEntry.create({
        data: {
          amount: -cost,
          reason: `Umtausch ${input.weekKey}`,
          source: "umtausch",
          ref: `swap:${pack.id}:${card.id}`,
        },
      });
    }

    const unlocked = await recordDrawnRecipes(tx, [
      { recipeId: drawn.recipe.id, stage: drawn.stage },
    ]);
    await tx.weekPackCard.update({
      where: { id: card.id },
      data: {
        recipeId: drawn.recipe.id,
        stage: drawn.stage,
        fitNote: drawn.fitNote ?? null,
        isNewStage: unlocked.has(drawn.stage),
      },
    });
    await tx.weekPackSwap.create({
      data: {
        packId: pack.id,
        cardId: card.id,
        oldRecipeId: card.recipeId,
        newRecipeId: drawn.recipe.id,
        cost,
      },
    });
    return unlocked;
  });

  const next = await getWeekPack(input.weekKey, input.boxId);
  if (!next) throw new WeekPackSwapError("not_found", "Kiste nicht gefunden.");
  return { pack: next, newStage: firstStages.has(drawn.stage), cost };
}
