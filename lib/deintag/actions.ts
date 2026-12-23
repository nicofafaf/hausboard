"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireHouseholdPage } from "../auth";
import { todayKey } from "../date";
import { publishChange } from "../events";
import { completeTaskForPersonAction, type CompleteResult } from "../haushalt/actions";
import { sonntagRitualDay } from "./sonntag";
import { ensureWeeklyTalerBonus, setMealBudgetCents } from "../taler/store";
import { parseEuroToCents } from "../taler/woche";

function refresh() {
  publishChange();
  revalidatePath("/");
  revalidatePath("/tag");
  revalidatePath("/sonntag");
  revalidatePath("/essen");
  revalidatePath("/essen/budget");
  revalidatePath("/essen/rueckblick");
  revalidatePath("/tv/sonntag");
  revalidatePath("/tv/budget");
}

/**
 * Schritt (a) des Sonntagsrituals: schließt die Woche über die bestehende
 * Regel ab. `ensureWeeklyTalerBonus` bucht jede Woche und Person genau einmal
 * über den eindeutigen `ref`; ein zweiter Aufruf bucht nichts doppelt.
 */
export async function finishWeekAction(): Promise<void> {
  await requireHouseholdPage();
  const result = await ensureWeeklyTalerBonus(sonntagRitualDay(todayKey()));
  refresh();
  redirect(`/sonntag?schritt=1&gebucht=${result.creditedNow.total}`);
}

/** Schritt (c): Essensbudget für die neue Woche setzen (bestehende Einstellung). */
export async function setSonntagBudgetAction(formData: FormData): Promise<void> {
  await requireHouseholdPage();
  const raw = String(formData.get("budget") ?? "");
  const cents = parseEuroToCents(raw);
  if (cents === null) {
    redirect(
      `/sonntag?schritt=2&fehler=${encodeURIComponent("Bitte ein gültiges Budget eingeben, z. B. 150.")}`,
    );
  }
  await setMealBudgetCents(cents);
  refresh();
  redirect("/sonntag?schritt=3&budget=1");
}

/**
 * Direktes Abhaken in „Dein Tag“: eigene Aufgabe, ein Tipp, Punkte an die
 * angemeldete Person. Die Sitzung entscheidet über die Person, nicht das
 * Formular. Wie im Aufgaben-Blatt gilt der Tipp als Bestätigung.
 */
export async function completeDeinTagTaskAction(formData: FormData): Promise<CompleteResult> {
  const viewer = await requireHouseholdPage();
  const taskId = String(formData.get("taskId") ?? "");
  const forwarded = new FormData();
  forwarded.set("taskId", taskId);
  forwarded.set("personId", viewer.personId);
  const result = await completeTaskForPersonAction(null, forwarded);
  refresh();
  return result;
}
