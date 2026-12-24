"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireFamily } from "../auth";
import { publishChange } from "../events";
import {
  TalerWeekError,
  addMealExpense,
  deleteMealExpense,
  setMealBudgetCents,
} from "./store";
import { parseEuroToCents } from "./woche";

function refresh() {
  publishChange();
  revalidatePath("/");
  revalidatePath("/essen");
  revalidatePath("/essen/budget");
  revalidatePath("/essen/rueckblick");
  revalidatePath("/woche");
  revalidatePath("/rueckblick");
  revalidatePath("/tv/budget");
  revalidatePath("/tv");
}

/** Ausgabe eintragen: Betrag, Datum, kurzer Zweck. */
export async function addMealExpenseAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const amount = String(formData.get("amount") ?? "");
  const spentOn = String(formData.get("spentOn") ?? "");
  const purpose = String(formData.get("purpose") ?? "");
  try {
    await addMealExpense({ amount, spentOn, purpose, personId: viewer.personId });
  } catch (error) {
    if (error instanceof TalerWeekError) {
      redirect(`/essen/budget?fehler=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }
  refresh();
  redirect("/essen/budget?eingetragen=1");
}

/** Wochenbudget setzen, damit „gespart“ ehrlich gerechnet werden kann. */
export async function setMealBudgetAction(formData: FormData): Promise<void> {
  await requireFamily();
  const raw = String(formData.get("budget") ?? "");
  const cents = parseEuroToCents(raw);
  if (cents === null) {
    redirect(`/essen/budget?fehler=${encodeURIComponent("Das Wochenbudget ist ungültig. Gib eine Zahl ein, zum Beispiel 150.")}`);
  }
  await setMealBudgetCents(cents);
  refresh();
  redirect("/essen/budget?budget=1");
}

/** Einen eigenen Eintrag wieder entfernen. */
export async function deleteMealExpenseAction(formData: FormData): Promise<void> {
  const viewer = await requireFamily();
  const id = String(formData.get("id") ?? "");
  await deleteMealExpense(id, viewer.personId);
  refresh();
  redirect("/essen/budget");
}
