"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "../auth";
import { parseWochenziel, setzeWochenziel } from "./wochenziel";
import { prisma } from "../db";

/** W5 P6: Admin setzt das Wochenziel einer Person (leer = kein Ziel). */
export async function setzeWochenzielAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const personId = String(formData.get("personId") ?? "").trim();
  const raw = String(formData.get("ziel") ?? "").trim();
  if (!personId) return;
  const person = await prisma.person.findUnique({ where: { id: personId }, select: { id: true } });
  if (!person) return;
  const ziel = raw === "" ? 0 : parseWochenziel(raw);
  await setzeWochenziel(personId, ziel);
  revalidatePath("/personen");
  revalidatePath("/");
  revalidatePath("/tv/ziele");
  revalidatePath("/tv/uebersicht");
}
