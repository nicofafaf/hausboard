"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily } from "../auth";
import { publishChange } from "../events";
import {
  clearDoneShoppingItems,
  createShoppingItem,
  deleteShoppingItem,
  setShoppingItemDone,
  setShoppingItemPriority,
} from "../repo";
import { parseShoppingInput } from "./shopping";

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
