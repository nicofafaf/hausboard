/**
 * W5 P11: Wochenplan. Sieben Tage, je Tag höchstens eine Hauptaufgabe.
 * Der Plan liegt als Setting `wochenplan` (JSON: Wochentag 0–6 → Text).
 * Reine Regeln plus kleine Lader; kaputte Werte fallen still auf leer zurück.
 */
import { weekdayIndex, type DayKey } from "../date";
import { prisma } from "../db";

export const WOCHENPLAN_SETTING_KEY = "wochenplan";
export const WOCHENPLAN_MAX_LAENGE = 60;

/** 0 = Montag … 6 = Sonntag, wie weekdayIndex in lib/date.ts. */
export const WOCHENPLAN_TAGE: ReadonlyArray<{ tag: number; label: string }> = [
  { tag: 0, label: "Montag" },
  { tag: 1, label: "Dienstag" },
  { tag: 2, label: "Mittwoch" },
  { tag: 3, label: "Donnerstag" },
  { tag: 4, label: "Freitag" },
  { tag: 5, label: "Samstag" },
  { tag: 6, label: "Sonntag" },
];

export type Wochenplan = Record<string, string>;

/** Eine Zeile ruhig machen: Leerraum zusammenfassen, kürzen, höchstens 60 Zeichen. */
export function normalisiereWochenplanEintrag(text: unknown): string {
  if (typeof text !== "string") return "";
  return text.replace(/\s+/g, " ").trim().slice(0, WOCHENPLAN_MAX_LAENGE).trim();
}

/** Gespeichertes JSON lesen; Unbekanntes und Kaputtes wird still verworfen. */
export function parseWochenplan(raw: string | null | undefined): Wochenplan {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
  const source = parsed as Record<string, unknown>;
  const plan: Wochenplan = {};
  for (const tag of WOCHENPLAN_TAGE) {
    const wert = normalisiereWochenplanEintrag(source[String(tag.tag)]);
    if (wert) plan[String(tag.tag)] = wert;
  }
  return plan;
}

export function serializeWochenplan(plan: Wochenplan): string {
  const sauber: Wochenplan = {};
  for (const tag of WOCHENPLAN_TAGE) {
    const wert = normalisiereWochenplanEintrag(plan[String(tag.tag)]);
    if (wert) sauber[String(tag.tag)] = wert;
  }
  return JSON.stringify(sauber);
}

/** Hauptaufgabe des Tages; null, wenn für diesen Tag nichts eingetragen ist. */
export function wochenplanHeute(plan: Wochenplan, dayKey: DayKey): string | null {
  return plan[String(weekdayIndex(dayKey))] || null;
}

export async function ladeWochenplan(): Promise<Wochenplan> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: WOCHENPLAN_SETTING_KEY } });
    return parseWochenplan(row?.value ?? null);
  } catch {
    return {};
  }
}

export async function setzeWochenplan(plan: Wochenplan): Promise<void> {
  const value = serializeWochenplan(plan);
  await prisma.setting.upsert({
    where: { key: WOCHENPLAN_SETTING_KEY },
    update: { value },
    create: { key: WOCHENPLAN_SETTING_KEY, value },
  });
}
