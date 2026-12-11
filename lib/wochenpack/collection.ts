import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { classifyStage, STAGE_ORDER, type StageId } from "./stages";

export const COLLECTION_PAGE_SIZE = 36;
export const TV_COLLECTION_PAGE_SIZE = 21;

export type CollectionStageFilter = StageId | "alle";

export interface CollectionCard {
  recipeId: string;
  name: string;
  stage: StageId;
  timeMinutes: number | null;
  tags: string;
  seen: boolean;
  firstDrawnAt: string | null;
  drawCount: number;
  cookedCount: number;
  ingredients: string[];
}

export interface CollectionView {
  cards: CollectionCard[];
  totalRecipes: number;
  seenRecipes: number;
  page: number;
  pages: number;
  stage: CollectionStageFilter;
  query: string;
  stageCounts: Record<StageId, number>;
}

function stageOf(value: string, fallback: StageId): StageId {
  return (STAGE_ORDER as readonly string[]).includes(value) ? (value as StageId) : fallback;
}

function normalizeSearch(value: string): string {
  return value.trim().toLocaleLowerCase("de-DE");
}

export async function loadCollection(input: {
  stage?: string | null;
  query?: string | null;
  page?: number;
  pageSize?: number;
} = {}): Promise<CollectionView> {
  const pageSize = input.pageSize ?? COLLECTION_PAGE_SIZE;
  const stage: CollectionStageFilter =
    input.stage && (STAGE_ORDER as readonly string[]).includes(input.stage)
      ? (input.stage as StageId)
      : "alle";
  const query = normalizeSearch(input.query ?? "");
  const requestedPage = Math.max(1, Math.trunc(input.page ?? 1));

  const [recipes, seenTotal] = await Promise.all([
    prisma.recipe.findMany({
      select: {
        id: true,
        box: true,
        group: true,
        name: true,
        timeMinutes: true,
        costCents: true,
        tags: true,
        collection: {
          select: {
            stage: true,
            firstDrawnAt: true,
            drawCount: true,
            cookedCount: true,
          },
        },
      },
    }),
    prisma.recipeCollection.count(),
  ]);

  const all = recipes.map((recipe) => {
    const computed = classifyStage(recipe);
    const collection = recipe.collection;
    return {
      recipeId: recipe.id,
      name: recipe.name,
      // Die Stufe folgt den Rezeptdaten. So bleiben auch alte Sammlungen
      // richtig, deren Backfill noch keine Stufe hatte.
      stage: computed,
      timeMinutes: recipe.timeMinutes,
      tags: recipe.tags,
      seen: Boolean(collection),
      firstDrawnAt: collection?.firstDrawnAt.toISOString() ?? null,
      drawCount: collection?.drawCount ?? 0,
      cookedCount: collection?.cookedCount ?? 0,
    };
  });

  const stageCounts = Object.fromEntries(
    STAGE_ORDER.map((id) => [id, all.filter((entry) => entry.seen && entry.stage === id).length]),
  ) as Record<StageId, number>;

  const filtered = all
    .filter((entry) => stage === "alle" || entry.stage === stage)
    .filter((entry) => !query || normalizeSearch(entry.name).includes(query))
    .sort((left, right) => {
      if (left.seen !== right.seen) return left.seen ? -1 : 1;
      return left.name.localeCompare(right.name, "de");
    });

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const page = Math.min(requestedPage, pages);
  const pageRows = filtered.slice((page - 1) * pageSize, page * pageSize);
  const ids = pageRows.map((entry) => entry.recipeId);
  const ingredients = ids.length
    ? await prisma.ingredient.findMany({
        where: { recipeId: { in: ids } },
        orderBy: { sortOrder: "asc" },
        select: { recipeId: true, name: true },
      })
    : [];
  const byRecipe = new Map<string, string[]>();
  for (const ingredient of ingredients) {
    const list = byRecipe.get(ingredient.recipeId) ?? [];
    list.push(ingredient.name);
    byRecipe.set(ingredient.recipeId, list);
  }

  return {
    cards: pageRows.map((entry) => ({
      ...entry,
      ingredients: byRecipe.get(entry.recipeId) ?? [],
    })),
    totalRecipes: recipes.length,
    seenRecipes: seenTotal,
    page,
    pages,
    stage,
    query: input.query?.trim() ?? "",
    stageCounts,
  };
}

/**
 * Hält jede Ziehung dauerhaft fest. Die Sammlung hängt nicht am Wochenpack:
 * ein Löschen der Woche nimmt keine gezogenen Gerichte zurück.
 */
export async function recordDrawnRecipes(
  tx: Prisma.TransactionClient,
  entries: readonly { recipeId: string; stage: StageId }[],
): Promise<Set<StageId>> {
  const relevant = entries.filter((entry) => entry.stage === "festessen" || entry.stage === "gold");
  const existing = relevant.length
    ? await tx.recipeCollection.findMany({
        where: { stage: { in: relevant.map((entry) => entry.stage) } },
        select: { stage: true },
      })
    : [];
  const unlocked = new Set(existing.map((entry) => stageOf(entry.stage, "alltag")));
  const first = new Set<StageId>();

  for (const entry of entries) {
    const isFirst = (entry.stage === "festessen" || entry.stage === "gold") && !unlocked.has(entry.stage);
    if (isFirst) {
      first.add(entry.stage);
      unlocked.add(entry.stage);
    }
    await tx.recipeCollection.upsert({
      where: { recipeId: entry.recipeId },
      create: {
        recipeId: entry.recipeId,
        stage: entry.stage,
        drawCount: 1,
        cookedCount: 0,
      },
      update: {
        stage: entry.stage,
        drawCount: { increment: 1 },
        lastDrawnAt: new Date(),
      },
    });
  }
  return first;
}
