"use server";

import { revalidatePath } from "next/cache";
import { requireFamily } from "../auth";
import { prisma } from "../db";
import { parseEuroBetrag } from "./ausgaben";

export type AusgabenResult = { ok: true; cents: number | null } | { ok: false; error: string };

function refresh() {
  revalidatePath("/ausgaben");
  revalidatePath("/einkauf");
  revalidatePath("/verwalten");
  revalidatePath("/");
}

/** Kosten einer Aufgabe setzen oder löschen (leeres Feld = keine Kosten). */
export async function setzeAufgabeKostenAction(formData: FormData): Promise<AusgabenResult> {
  await requireFamily();
  const taskId = String(formData.get("taskId") ?? "").trim();
  if (!taskId) return { ok: false, error: "Aufgabe fehlt." };
  const parsed = parseEuroBetrag(formData.get("betrag"));
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const task = await prisma.task.findUnique({ where: { id: taskId }, select: { id: true } });
  if (!task) return { ok: false, error: "Aufgabe nicht gefunden." };
  await prisma.task.update({ where: { id: taskId }, data: { costCents: parsed.cents } });
  refresh();
  return { ok: true, cents: parsed.cents };
}

/** Kosten eines Einkaufs setzen oder löschen (leeres Feld = keine Kosten). */
export async function setzeEinkaufKostenAction(formData: FormData): Promise<AusgabenResult> {
  await requireFamily();
  const itemId = String(formData.get("itemId") ?? "").trim();
  if (!itemId) return { ok: false, error: "Eintrag fehlt." };
  const parsed = parseEuroBetrag(formData.get("betrag"));
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const item = await prisma.shoppingItem.findUnique({ where: { id: itemId }, select: { id: true } });
  if (!item) return { ok: false, error: "Eintrag nicht gefunden." };
  await prisma.shoppingItem.update({ where: { id: itemId }, data: { costCents: parsed.cents } });
  refresh();
  return { ok: true, cents: parsed.cents };
}
