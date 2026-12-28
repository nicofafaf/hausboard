"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "../db";
import { requireFamily } from "../auth";
import { publishChange } from "../events";
import { todayKey, weekKeyOf } from "../date";
import { isPackTier, type PackTier } from "./tiers";
import { openPack, type OpenedPack } from "./store";
import { createPackSession, type PackSessionState } from "./session";
import { ingredientQuantity } from "./cards";
import { categoryForIngredient, normalizeIngredientKey } from "../wochenpack/recipes";
import { getWeekPack } from "../wochenpack/store";
import { classifyStage } from "../wochenpack/stages";

/** Antwort für die zwei Knöpfe im Inspektor. */
export interface PackActionState {
  ok: boolean;
  message: string;
}

/** Zieht sieben Karten. Kein Einsatz, kein Kauf, kein Taler. */
export async function openPackAction(tier: string): Promise<OpenedPack> {
  const viewer = await requireFamily();
  if (!isPackTier(tier)) throw new Error("Unbekanntes Tier.");
  const result = await openPack({ tier: tier as PackTier, personId: viewer.personId });
  revalidatePath("/packs");
  revalidatePath("/packs/sammlung");
  revalidatePath("/einkauf");
  revalidatePath("/essen");
  publishChange();
  return result;
}

/** Eröffnet eine kurze Sitzung für den TV. */
export async function startPackSessionAction(input: {
  tier: string;
  serial: string;
}): Promise<PackSessionState | null> {
  await requireFamily();
  if (!isPackTier(input.tier)) return null;
  return createPackSession({
    tier: input.tier as PackTier,
    serial: String(input.serial).slice(0, 40),
  });
}

/** „Zutaten in den Einkauf“: nur fehlende Zutaten, keine Doppelten. */
export async function addPackCardIngredientsAction(
  _previous: PackActionState | null,
  formData: FormData,
): Promise<PackActionState> {
  const viewer = await requireFamily();
  const recipeId = String(formData.get("recipeId") ?? "").slice(0, 80);
  if (!recipeId) return { ok: false, message: "Das Gericht fehlt. Wähle ein Gericht." };

  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: {
      name: true,
      ingredients: {
        select: { name: true, amount: true, unit: true, quantityText: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!recipe) return { ok: false, message: "Gericht nicht gefunden." };

  const existing = await prisma.shoppingItem.findMany({
    where: { deletedAt: null, done: false },
    select: { name: true },
  });
  const known = new Set(existing.map((item) => normalizeIngredientKey(item.name)));
  const toCreate: {
    name: string;
    quantity: string | null;
    category: string;
    createdByPersonId: string;
  }[] = [];
  for (const ingredient of recipe.ingredients) {
    const key = normalizeIngredientKey(ingredient.name);
    if (!key || known.has(key)) continue;
    known.add(key);
    toCreate.push({
      name: ingredient.name.slice(0, 80),
      quantity: ingredientQuantity(ingredient)?.slice(0, 40) ?? null,
      category: categoryForIngredient(ingredient.name),
      createdByPersonId: viewer.personId,
    });
  }
  if (toCreate.length > 0) {
    await prisma.shoppingItem.createMany({ data: toCreate });
  }
  const added = toCreate.length;

  revalidatePath("/einkauf");
  revalidatePath("/essen");
  publishChange();
  return {
    ok: true,
    message:
      added > 0
        ? `${added} ${added === 1 ? "Zutat" : "Zutaten"} in den Einkauf.`
        : "Alles steht schon auf der Einkaufsliste.",
  };
}

/** „Als Wochengericht ersetzen“: tauscht das erste aufgedeckte Gericht. */
export async function replaceWeekCardAction(
  _previous: PackActionState | null,
  formData: FormData,
): Promise<PackActionState> {
  await requireFamily();
  const recipeId = String(formData.get("recipeId") ?? "").slice(0, 80);
  if (!recipeId) return { ok: false, message: "Das Gericht fehlt. Wähle ein Gericht." };

  const weekKey = weekKeyOf(todayKey());
  const pack = await getWeekPack(weekKey, "alltag");
  if (!pack) return { ok: false, message: "Diese Woche hat noch keine Kiste." };

  const card = pack.cards.find((entry) => entry.drawIndex < pack.revealedCount);
  if (!card) return { ok: false, message: "Noch kein Wochengericht aufgedeckt." };
  if (pack.cards.some((entry) => entry.recipe.id === recipeId)) {
    return { ok: false, message: "Das Gericht steht schon in dieser Woche." };
  }

  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: {
      id: true,
      name: true,
      box: true,
      group: true,
      timeMinutes: true,
      costCents: true,
      tags: true,
    },
  });
  if (!recipe) return { ok: false, message: "Gericht nicht gefunden." };

  await prisma.weekPackCard.update({
    where: { id: card.id },
    data: {
      recipeId: recipe.id,
      stage: classifyStage(recipe),
      fitNote: null,
      isNewStage: false,
    },
  });

  revalidatePath("/essen");
  revalidatePath("/essen/kisten");
  revalidatePath("/woche");
  revalidatePath("/einkauf");
  revalidatePath("/tv/essen");
  publishChange();
  return {
    ok: true,
    message: `${recipe.name} ersetzt ${card.recipe.name}.`,
  };
}
