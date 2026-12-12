/**
 * Pack-Bibliothek, Ziehen und Sammlung. Alles rechnet aus vorhandenen Daten:
 * die Serie aus dem Rezeptkatalog, der Fortschritt aus der Sammlung, die
 * Zutaten aus den Rezepten. Kein Taler, kein Kauf.
 */
import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import { aggregateIngredients, normalizeIngredientKey, type RecipeRecord } from "../wochenpack/recipes";
import { classifyStage, type DrawRecipe } from "../wochenpack/stages";
import type { StageId } from "../wochenpack/stages";
import { seriesForTier, tierForStage, type CatalogEntry } from "./series";
import {
  cardLookFromName,
  ingredientQuantity,
  portionsFromText,
  type PackCardView,
} from "./cards";
import {
  PACK_SERIES_SIZE,
  PACK_TIERS,
  PACK_TIER_BY_ID,
  isPackTier,
  packDateLabel,
  packProgressText,
  packSerial,
  type PackTier,
} from "./tiers";

const SHOPPING_CATEGORY: Record<string, string> = {
  Obst: "Obst",
  Gemüse: "Gemüse",
  Fleisch: "Fleisch",
  Milch: "Milch",
  Vorrat: "Vorrat",
};

export interface PackSeriesCard {
  recipeId: string;
  name: string;
  stage: StageId;
  timeMinutes: number | null;
  owned: boolean;
  category: string;
  categoryId: string;
  accent: string;
  garnishIndex: number;
  hash: number;
  serial: string;
}

export interface PackLibraryItem {
  tier: PackTier;
  name: string;
  mark: string;
  pattern: string;
  patternWord: string;
  finishWord: string;
  tone: string;
  line: string;
  serial: string;
  dateLabel: string;
  progressText: string;
  owned: number;
  size: number;
  cards: PackSeriesCard[];
  lastOpened: string | null;
}

export interface PackLibraryView {
  weekKey: string;
  items: PackLibraryItem[];
  totalOwned: number;
}

export interface DrawnPackCard extends PackCardView {
  costCents: number | null;
}

export interface OpenedPack {
  tier: PackTier;
  serial: string;
  weekKey: string;
  cards: DrawnPackCard[];
  newCount: number;
  duplicates: number;
  addedIngredients: number;
  totalIngredients: number;
  addedNames: string[];
  duplicateNames: string[];
}

interface RecipeRow extends DrawRecipe {
  id: string;
  name: string;
  normal: string;
  ingredients?: {
    name: string;
    amount: number | null;
    unit: string | null;
    quantityText: string | null;
    sortOrder: number;
  }[];
  collection: { firstDrawnAt: Date; lastDrawnAt: Date; drawCount: number } | null;
}

async function loadRecipes(): Promise<RecipeRow[]> {
  const rows = await prisma.recipe.findMany({
    select: {
      id: true,
      box: true,
      group: true,
      name: true,
      timeMinutes: true,
      costCents: true,
      tags: true,
      normal: true,
      ingredients: {
        select: { name: true, amount: true, unit: true, quantityText: true, sortOrder: true },
        orderBy: { sortOrder: "asc" },
      },
      collection: { select: { firstDrawnAt: true, lastDrawnAt: true, drawCount: true } },
    },
    orderBy: { name: "asc" },
  });
  return rows as RecipeRow[];
}

function toCatalog(rows: readonly RecipeRow[]): CatalogEntry[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    stage: classifyStage(row),
    timeMinutes: row.timeMinutes,
  }));
}

function tierOfCatalog(rows: readonly CatalogEntry[], id: string): PackTier {
  const stage = rows.find((entry) => entry.id === id)?.stage ?? "alltag";
  return tierForStage(stage);
}

export async function loadPackLibrary(): Promise<PackLibraryView> {
  const weekKey = weekKeyOf(todayKey());
  const rows = await loadRecipes();
  const catalog = toCatalog(rows);
  const ownedByRecipe = new Map(rows.map((row) => [row.id, Boolean(row.collection)]));

  const rowById = new Map(rows.map((row) => [row.id, row]));
  const items = PACK_TIERS.map((tier) => {
    const series = seriesForTier(catalog, tier.id, weekKey);
    const cards: PackSeriesCard[] = series.map((entry, cardIndex) => {
      const row = rowById.get(entry.id);
      const look = cardLookFromName({
        recipeId: entry.id,
        name: entry.name,
        group: row?.group,
        tags: row?.tags,
      });
      return {
        recipeId: entry.id,
        name: entry.name,
        stage: entry.stage,
        timeMinutes: entry.timeMinutes,
        owned: ownedByRecipe.get(entry.id) ?? false,
        ...look,
        serial: `${packSerial(tier.id, weekKey)}-${String(cardIndex + 1).padStart(2, "0")}`,
      };
    });
    const owned = cards.filter((card) => card.owned).length;
    const lastOpened = rows
      .filter((row) => cards.some((card) => card.recipeId === row.id) && row.collection)
      .map((row) => row.collection!.lastDrawnAt.getTime())
      .sort((left, right) => right - left)[0];
    return {
      tier: tier.id,
      name: tier.name,
      mark: tier.mark,
      pattern: tier.pattern,
      patternWord: tier.patternWord,
      finishWord: tier.finishWord,
      tone: tier.tone,
      line: tier.line,
      serial: packSerial(tier.id, weekKey),
      dateLabel: packDateLabel(todayKey()),
      progressText: packProgressText(owned),
      owned,
      size: PACK_SERIES_SIZE,
      cards,
      lastOpened: lastOpened ? new Date(lastOpened).toISOString() : null,
    };
  });

  // Gezählt werden verschiedene Gerichte, nicht die Summe der Serien.
  const distinct = new Set(
    items.flatMap((item) => item.cards.filter((card) => card.owned).map((card) => card.recipeId)),
  );

  return {
    weekKey,
    items,
    totalOwned: distinct.size,
  };
}

function weightedPick<T>(entries: readonly T[], weights: readonly number[], random: () => number): T {
  const total = weights.reduce((sum, value) => sum + Math.max(0, value), 0);
  if (total <= 0) return entries[Math.floor(random() * entries.length)] ?? entries[0];
  let roll = random() * total;
  for (let index = 0; index < entries.length; index += 1) {
    roll -= Math.max(0, weights[index]);
    if (roll < 0) return entries[index];
  }
  return entries[entries.length - 1];
}

/**
 * Öffnet ein Pack: sieben Karten aus der Serie. Noch nicht besessene Karten
 * sind wahrscheinlicher, Duplikate bleiben möglich. Jede Karte landet in der
 * Sammlung, die Zutaten gehen in die Einkaufsliste.
 */
export async function openPack(input: {
  tier: PackTier;
  personId: string;
  random?: () => number;
}): Promise<OpenedPack> {
  const random = input.random ?? Math.random;
  const weekKey = weekKeyOf(todayKey());
  const tier = isPackTier(input.tier) ? input.tier : "bronze";
  const rows = await loadRecipes();
  const catalog = toCatalog(rows);
  const series = seriesForTier(catalog, tier, weekKey);
  if (series.length === 0) throw new Error("Keine Gerichte für dieses Tier.");

  const byId = new Map(rows.map((row) => [row.id, row]));
  const owned = new Set(rows.filter((row) => row.collection).map((row) => row.id));
  const drawn: DrawnPackCard[] = [];
  const drawnInPack = new Set<string>();

  for (let index = 0; index < PACK_SERIES_SIZE; index += 1) {
    const weights = series.map((entry) => {
      if (drawnInPack.has(entry.id)) return 0.35;
      return owned.has(entry.id) ? 1 : 4;
    });
    const entry = weightedPick(series, weights, random);
    const isFirstTime = !owned.has(entry.id) && !drawnInPack.has(entry.id);
    const row = byId.get(entry.id);
    const look = cardLookFromName({
      recipeId: entry.id,
      name: entry.name,
      group: row?.group,
      tags: row?.tags,
    });
    drawn.push({
      recipeId: entry.id,
      name: entry.name,
      stage: entry.stage,
      tier,
      timeMinutes: entry.timeMinutes,
      costCents: row?.costCents ?? null,
      isNew: isFirstTime,
      duplicate: !isFirstTime,
      ...look,
      ingredients: (row?.ingredients ?? []).map((ingredient) => ({
        name: ingredient.name,
        quantity: ingredientQuantity(ingredient),
      })),
      portions: portionsFromText(row?.normal),
      serial: `${packSerial(tier, weekKey)}-${String(index + 1).padStart(2, "0")}`,
    });
    drawnInPack.add(entry.id);
    if (isFirstTime) owned.add(entry.id);
  }

  const uniqueIds = [...new Set(drawn.map((card) => card.recipeId))];
  const uniqueRecipes = uniqueIds
    .map((id) => byId.get(id))
    .filter((row): row is RecipeRow => Boolean(row));
  const recipeRecords: RecipeRecord[] = uniqueRecipes.map((row) => ({
    id: row.id,
    box: row.box,
    group: row.group,
    name: row.name,
    timeMinutes: row.timeMinutes,
    costCents: row.costCents,
    tags: row.tags,
    normal: row.normal,
    lowCarb: "",
    keto: "",
    hint: "",
    ingredients: (row.ingredients ?? []).map((ingredient) => ({
      name: ingredient.name,
      amount: ingredient.amount,
      unit: ingredient.unit,
      quantityText: ingredient.quantityText,
      raw: ingredient.quantityText ?? ingredient.name,
    })),
  }));
  const ingredients = aggregateIngredients(recipeRecords);

  const result = await prisma.$transaction(async (tx) => {
    for (const card of drawn) {
      await tx.recipeCollection.upsert({
        where: { recipeId: card.recipeId },
        create: { recipeId: card.recipeId, stage: card.stage, drawCount: 1, cookedCount: 0 },
        update: { drawCount: { increment: 1 }, lastDrawnAt: new Date(), stage: card.stage },
      });
    }

    const existing = await tx.shoppingItem.findMany({
      where: { deletedAt: null, done: false },
      select: { name: true },
    });
    const known = new Set(existing.map((item) => normalizeIngredientKey(item.name)));
    const addedNames: string[] = [];
    const addedKeys = new Set<string>();

    for (const ingredient of ingredients) {
      const key = normalizeIngredientKey(ingredient.name);
      if (!key || known.has(key) || addedKeys.has(key)) continue;
      known.add(key);
      addedKeys.add(key);
      await tx.shoppingItem.create({
        data: {
          name: ingredient.name.slice(0, 80),
          quantity: ingredient.quantity?.slice(0, 40) ?? null,
          category: SHOPPING_CATEGORY[ingredient.category] ?? "Vorrat",
          createdByPersonId: input.personId,
        },
      });
      addedNames.push(ingredient.name);
    }

    return { addedNames };
  });

  return {
    tier,
    serial: packSerial(tier, weekKey),
    weekKey,
    cards: drawn,
    newCount: drawn.filter((card) => card.isNew).length,
    duplicates: drawn.filter((card) => card.duplicate).length,
    addedIngredients: result.addedNames.length,
    totalIngredients: ingredients.length,
    addedNames: result.addedNames,
    duplicateNames: [...new Set(drawn.filter((card) => card.duplicate).map((card) => card.name))],
  };
}

export interface CollectionEntry {
  recipeId: string;
  name: string;
  stage: StageId;
  tier: PackTier;
  timeMinutes: number | null;
  costCents: number | null;
  drawCount: number;
  isNew: boolean;
  firstDrawnAt: string | null;
  ingredients: string[];
}

export interface PackCollectionView {
  entries: CollectionEntry[];
  tier: PackTier | "alle";
  counts: Record<PackTier, number>;
  total: number;
  seen: number;
}

const NEW_MS = 24 * 60 * 60 * 1000;

export async function loadPackCollection(tierFilter?: string | null): Promise<PackCollectionView> {
  const tier: PackTier | "alle" = tierFilter && isPackTier(tierFilter) ? tierFilter : "alle";
  const rows = await prisma.recipe.findMany({
    select: {
      id: true,
      box: true,
      group: true,
      name: true,
      timeMinutes: true,
      costCents: true,
      tags: true,
      ingredients: { select: { name: true }, orderBy: { sortOrder: "asc" } },
      collection: { select: { firstDrawnAt: true, lastDrawnAt: true, drawCount: true } },
    },
    orderBy: { name: "asc" },
  });

  const all: CollectionEntry[] = rows
    .filter((row) => Boolean(row.collection))
    .map((row) => {
      const stage = classifyStage(row);
      return {
        recipeId: row.id,
        name: row.name,
        stage,
        tier: tierForStage(stage),
        timeMinutes: row.timeMinutes,
        costCents: row.costCents,
        drawCount: row.collection?.drawCount ?? 0,
        isNew: row.collection ? Date.now() - row.collection.lastDrawnAt.getTime() < NEW_MS : false,
        firstDrawnAt: row.collection?.firstDrawnAt.toISOString() ?? null,
        ingredients: (row.ingredients ?? []).map((ingredient) => ingredient.name),
      };
    });

  const counts = Object.fromEntries(
    PACK_TIERS.map((entry) => [entry.id, all.filter((card) => card.tier === entry.id).length]),
  ) as Record<PackTier, number>;

  const entries = all
    .filter((card) => tier === "alle" || card.tier === tier)
    .sort((left, right) => Number(right.isNew) - Number(left.isNew) || left.name.localeCompare(right.name, "de"));

  return { entries, tier, counts, total: all.length, seen: all.length };
}

export function tierLabel(tier: PackTier): string {
  return PACK_TIER_BY_ID[tier].name;
}
