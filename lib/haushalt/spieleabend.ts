/**
 * W5 P3: Spieleabend. Ein fester Wochentag (oder keiner) wird als Setting
 * gespeichert. TV-Ansage und Handy-Start lesen ihn; die 18-Uhr-/Abend-
 * Erinnerung nimmt an Spieleabend-Tagen einen kurzen Hinweis mit auf.
 * Reine Regeln plus kleine Lader.
 */
import { weekdayIndex, type DayKey } from "../date";
import { prisma } from "../db";

export const SPIELEABEND_SETTING_KEY = "spieleabendTag";

/** Wochentage mit 0 = Montag bis 6 = Sonntag (wie weekdayIndex). */
export const SPIELEABEND_WOCHENTAGE: ReadonlyArray<{ tag: number; label: string }> = [
  { tag: 0, label: "Montag" },
  { tag: 1, label: "Dienstag" },
  { tag: 2, label: "Mittwoch" },
  { tag: 3, label: "Donnerstag" },
  { tag: 4, label: "Freitag" },
  { tag: 5, label: "Samstag" },
  { tag: 6, label: "Sonntag" },
];

/** Ohne Einstellung gilt der bisherige Stand: Freitag und Samstag. */
export const SPIELEABEND_STANDARD: readonly number[] = [4, 5];

export const SPIELEABEND_TEXT = "Spieleabend heute";

/** „4,5“ / „4“ / „“ / null → gültige, eindeutige Wochentage. */
export function parseSpieleabendTage(raw: string | null | undefined): number[] {
  if (raw === null || raw === undefined) return [...SPIELEABEND_STANDARD];
  const seen = new Set<number>();
  for (const part of String(raw).split(/[,;\s]+/)) {
    if (!part.trim()) continue;
    const value = Number(part);
    if (!Number.isInteger(value) || value < 0 || value > 6) continue;
    seen.add(value);
  }
  return [...seen].sort((a, b) => a - b);
}

export function serializeSpieleabendTage(tage: number[]): string {
  const seen = new Set<number>();
  for (const tag of tage) {
    if (Number.isInteger(tag) && tag >= 0 && tag <= 6) seen.add(tag);
  }
  return [...seen].sort((a, b) => a - b).join(",");
}

/** Ist an diesem Tag Spieleabend? */
export function spieleabendHeute(dayKey: DayKey, tage: readonly number[]): boolean {
  return tage.includes(weekdayIndex(dayKey));
}

/** Auswahl-Optionen für die Verwaltung; „4,5“ bleibt als alter Stand wählbar. */
export const SPIELEABEND_AUSWAHL: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "Kein Spieleabend" },
  ...SPIELEABEND_WOCHENTAGE.map((entry) => ({ value: String(entry.tag), label: entry.label })),
  { value: "4,5", label: "Freitag und Samstag" },
];

export function spieleabendAuswahlWert(tage: readonly number[]): string {
  return serializeSpieleabendTage([...tage]);
}

/**
 * Gespeicherte Tage lesen. Fehlt die Zeile, gilt der Standard; ist die
 * Datenbank nicht erreichbar, kommt null zurück (dann kein Hinweis).
 */
export async function ladeSpieleabendTage(): Promise<number[] | null> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: SPIELEABEND_SETTING_KEY } });
    if (!row) return [...SPIELEABEND_STANDARD];
    return parseSpieleabendTage(row.value);
  } catch {
    return null;
  }
}

export async function setzeSpieleabendTage(tage: number[]): Promise<void> {
  const value = serializeSpieleabendTage(tage);
  await prisma.setting.upsert({
    where: { key: SPIELEABEND_SETTING_KEY },
    update: { value },
    create: { key: SPIELEABEND_SETTING_KEY, value },
  });
}
