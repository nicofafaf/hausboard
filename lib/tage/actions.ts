"use server";

import { revalidatePath } from "next/cache";
import { forbidden, redirect } from "next/navigation";
import { requireAdmin, requireHouseholdPage } from "../auth";
import { prisma } from "../db";
import { publishChange } from "../events";
import { isSpecialDayKind, type SpecialDayKind } from "./days";

const PERSON_KINDS: SpecialDayKind[] = ["BIRTHDAY", "ANNIVERSARY", "WEDDING", "OWN"];

function text(formData: FormData, key: string, max: number): string {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

function number(formData: FormData, key: string): number | null {
  const raw = String(formData.get(key) ?? "").trim();
  if (!raw) return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : null;
}

function daysInMonth(month: number, year: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function refresh() {
  publishChange();
  revalidatePath("/tage");
  revalidatePath("/tv");
  revalidatePath("/personen");
  revalidatePath("/", "layout");
}

/**
 * Einen Tag speichern. Personentage pflegt nur der Admin (`/personen`);
 * Haus-Tage darf jede Haushaltsperson auf `/tage` eintragen.
 */
export async function saveSpecialDayAction(formData: FormData): Promise<void> {
  const personId = text(formData, "personId", 60) || null;
  const viewer = personId ? await requireAdmin() : await requireHouseholdPage();

  const rawKind = text(formData, "kind", 20);
  const kind: SpecialDayKind = personId
    ? PERSON_KINDS.includes(rawKind as SpecialDayKind)
      ? (rawKind as SpecialDayKind)
      : "BIRTHDAY"
    : "HOUSE";

  const day = number(formData, "day");
  const month = number(formData, "month");
  const year = number(formData, "year");
  const title = text(formData, "title", 80) || null;
  const gift = text(formData, "gift", 200) || null;

  const back = personId ? "/personen" : "/tage";
  if (month === null || month < 1 || month > 12) redirect(`${back}?fehler=Datum`);
  if (day === null || day < 1 || day > daysInMonth(month, 2024)) {
    redirect(`${back}?fehler=Datum`);
  }
  if (year !== null && (year < 1900 || year > 2100)) {
    redirect(`${back}?fehler=Jahr`);
  }
  if (personId && await prisma.person.findUnique({ where: { id: personId }, select: { id: true } }) === null) {
    redirect(`${back}?fehler=Person`);
  }
  if (!personId && !title) redirect(`${back}?fehler=Titel`);

  await prisma.specialDay.create({
    data: {
      personId,
      kind,
      // Nur bei eigener Art trägt der Titel; Geburtstag/Jahrestag leiten ihn ab.
      title: kind === "OWN" || kind === "HOUSE" ? title : null,
      day,
      month,
      year,
      gift,
      createdByPersonId: viewer.personId,
    },
  });

  refresh();
  redirect(personId ? "/personen?ok=tag" : "/tage?ok=1");
}

/** Löschen: Personentage nur Admin, Haus-Tage die eintragende Person oder Admin. */
export async function deleteSpecialDayAction(formData: FormData): Promise<void> {
  const viewer = await requireHouseholdPage();
  const id = text(formData, "id", 60);
  const entry = await prisma.specialDay.findUnique({ where: { id } });
  if (!entry) redirect("/tage");

  if (entry.personId) {
    if (viewer.role !== "ADMIN") forbidden();
  } else if (viewer.role !== "ADMIN" && entry.createdByPersonId !== viewer.personId) {
    forbidden();
  }

  await prisma.specialDay.delete({ where: { id: entry.id } });
  refresh();
  redirect(entry.personId ? "/personen?ok=tag" : "/tage?ok=1");
}
