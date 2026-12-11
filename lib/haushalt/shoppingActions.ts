"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily } from "../auth";
import { publishChange } from "../events";
import {
  addMealIngredientToShopping,
  clearDoneShoppingItems,
  createMealCard,
  createShoppingItem,
  deleteShoppingItem,
  restoreShoppingItem,
  setShoppingItemDone,
  setShoppingItemPriority,
} from "../repo";
import { parseShoppingInput } from "./shopping";
import { todayKey, weekKeyOf } from "../date";

function refresh() {
  publishChange();
  revalidatePath("/");
  revalidatePath("/einkauf");
  revalidatePath("/bereich/einkauf");
}

function readId(formData: FormData): string | null {
  const value = formData.get("id");
  return typeof value === "string" && value.length > 0 ? value : null;
}

export async function addShoppingItemAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const parsed = parseShoppingInput(formData);
  if (!parsed.ok) {
    redirect(`/einkauf?fehler=${encodeURIComponent(parsed.error)}`);
  }

  await createShoppingItem({
    ...parsed.value,
    personId: viewer.personId,
  });
  refresh();
  redirect("/einkauf?ok=1");
}

/**
 * Eintragen direkt auf der Bühne: kein Seitenwechsel, die Karte zählt sofort
 * neu. Fehler landen auf der vollen Liste, wo Platz für den Hinweis ist.
 */
export async function addShoppingStageAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const parsed = parseShoppingInput(formData);
  if (!parsed.ok) {
    redirect(`/einkauf?fehler=${encodeURIComponent(parsed.error)}`);
  }

  await createShoppingItem({
    ...parsed.value,
    personId: viewer.personId,
  });
  refresh();
}

export async function toggleShoppingItemAction(formData: FormData): Promise<void> {
  await requireFamily();
  const id = readId(formData);
  if (!id) return;
  const done = formData.get("done") === "1";
  await setShoppingItemDone(id, done);
  refresh();
}

/** Dringend setzen oder wieder nehmen – von der vollen Liste aus. */
export async function setShoppingItemPriorityAction(formData: FormData): Promise<void> {
  await requireFamily();
  const id = readId(formData);
  if (!id) return;
  const priority = formData.get("priority") === "1";
  await setShoppingItemPriority(id, priority);
  refresh();
}

export async function deleteShoppingItemAction(formData: FormData): Promise<void> {
  await requireFamily();
  const id = readId(formData);
  if (!id) return;
  await deleteShoppingItem(id);
  refresh();
}

export async function clearDoneShoppingItemsAction(): Promise<void> {
  await requireFamily();
  await clearDoneShoppingItems();
  refresh();
}

export async function restoreShoppingItemAction(formData: FormData): Promise<void> {
  await requireFamily();
  const id = readId(formData);
  if (!id) return;
  await restoreShoppingItem(id);
  refresh();
}

/** Ein Vorschlag wird erst mit diesem Tipp ein echter Listeneintrag. */
export async function addShoppingSuggestionAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  if (name.length < 2) return;
  await createShoppingItem({
    name,
    quantity: null,
    category: "Vorrat",
    personId: viewer.personId,
  });
  refresh();
}

/** Essenskarte für die laufende Woche anlegen; Zutaten kommen als Text. */
export async function addMealCardAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const title = String(formData.get("title") ?? "").trim().slice(0, 80);
  const raw = String(formData.get("ingredients") ?? "");
  const ingredients = raw
    .split(/[,;\n]/)
    .map((name) => name.trim().replace(/\s+/g, " "))
    .filter((name) => name.length >= 2)
    .filter((name, index, all) => all.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === index)
    .slice(0, 20);
  if (title.length < 2 || ingredients.length === 0) return;
  await createMealCard({
    weekKey: weekKeyOf(todayKey()),
    title,
    personId: viewer.personId,
    ingredients,
  });
  refresh();
}

/** Fehlende Zutat auf die Liste: Verknüpfung entsteht mit dem Eintrag. */
export async function addMealIngredientAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const ingredientId = String(formData.get("ingredientId") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0, 80);
  const category = String(formData.get("category") ?? "Vorrat");
  if (!ingredientId || name.length < 2) return;
  await addMealIngredientToShopping({
    ingredientId,
    name,
    quantity: null,
    category,
    personId: viewer.personId,
  });
  refresh();
}
