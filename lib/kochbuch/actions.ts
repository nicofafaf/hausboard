"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { prisma } from "../db";
import { createShoppingItem, listShoppingItems } from "../repo";
import { missingIngredients, normalizeName } from "./stock";

export interface MissingResult {
  ok: boolean;
  message: string;
  added: number;
  skipped: number;
}

/**
 * Die fehlenden Zutaten eines Gerichts in einem Schritt auf die Einkaufsliste.
 * Was schon auf der Liste steht, wird übersprungen.
 */
export async function addMissingIngredientsAction(
  _prev: MissingResult | null,
  formData: FormData,
): Promise<MissingResult> {
  const viewer = await requireFamily();
  const recipeId = String(formData.get("recipeId") ?? "");
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    include: { ingredients: { orderBy: { sortOrder: "asc" } } },
  });
  if (!recipe) return { ok: false, message: "Gericht nicht gefunden.", added: 0, skipped: 0 };

  const items = await listShoppingItems();
  const names = items.map((item) => item.name);
  const missing = missingIngredients(
    recipe.ingredients.map((ingredient) => ingredient.name),
    names,
  );
  if (missing.length === 0) {
    return { ok: true, message: "Alles ist schon da.", added: 0, skipped: 0 };
  }

  let added = 0;
  for (const name of missing) {
    const key = normalizeName(name);
    if (names.some((entry) => normalizeName(entry) === key)) continue;
    await createShoppingItem({
      name,
      quantity: null,
      category: "Vorrat",
      personId: viewer.personId,
    });
    names.push(name);
    added += 1;
  }

  revalidatePath("/essen/sammlung");
  revalidatePath("/einkauf");
  revalidatePath("/");

  const skipped = missing.length - added;
  return {
    ok: true,
    message:
      added === 0
        ? "Stand schon alles auf der Liste."
        : `${added} ${added === 1 ? "Zutat" : "Zutaten"} auf die Einkaufsliste${skipped > 0 ? `, ${skipped} schon da` : ""}.`,
    added,
    skipped,
  };
}
