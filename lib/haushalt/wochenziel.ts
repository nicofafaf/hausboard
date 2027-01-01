/**
 * W5 P6: Wochenziel. Jede Person hat ein Ziel für geschaffte Aufgaben je
 * Woche (Setting `wochenziel:<personId>`). Der Fortschritt ist ein ruhiger
 * Balken am Handy und am TV. Reine Regeln plus kleine Lader.
 */
import { addDays, startOfIsoWeek, type DayKey } from "../date";
import { prisma } from "../db";

export const WOCHENZIEL_SETTING_PREFIX = "wochenziel:";
export const WOCHENZIEL_STANDARD = 5;
export const WOCHENZIEL_MIN = 1;
export const WOCHENZIEL_MAX = 99;

export function wochenzielSchluessel(personId: string): string {
  return `${WOCHENZIEL_SETTING_PREFIX}${personId}`;
}

/**
 * Gespeicherten Wert lesen: fehlt er (null/undefined), gilt das Standardziel;
 * leer oder „0“ heißt „kein Ziel“; kaputte Werte fallen auf das Standardziel.
 */
export function parseWochenziel(raw: string | null | undefined): number {
  if (raw === null || raw === undefined) return WOCHENZIEL_STANDARD;
  const text = String(raw).trim();
  if (text === "" || text === "0") return 0;
  const value = Number(text);
  if (!Number.isFinite(value)) return WOCHENZIEL_STANDARD;
  const whole = Math.round(value);
  if (whole <= 0) return 0;
  return Math.min(WOCHENZIEL_MAX, Math.max(WOCHENZIEL_MIN, whole));
}

export function serializeWochenziel(ziel: number): string {
  const safe = parseWochenziel(String(ziel));
  return safe === 0 ? "" : String(safe);
}

export interface WochenzielFortschritt {
  ziel: number;
  geschafft: number;
  /** 0–100, gedeckelt. */
  prozent: number;
  /** Ruhiger Text: „3 von 5“ oder „3 geschafft“ ohne Ziel. */
  text: string;
  offen: number;
}

export function fortschritt(geschafft: number, ziel: number): WochenzielFortschritt {
  const done = Math.max(0, Math.round(Number.isFinite(geschafft) ? geschafft : 0));
  const safeZiel = Math.max(0, Math.round(Number.isFinite(ziel) ? ziel : 0));
  if (safeZiel <= 0) {
    return { ziel: 0, geschafft: done, prozent: 0, text: `${done} geschafft`, offen: 0 };
  }
  const prozent = Math.min(100, Math.round((done / safeZiel) * 100));
  return {
    ziel: safeZiel,
    geschafft: done,
    prozent,
    text: `${done} von ${safeZiel}`,
    offen: Math.max(0, safeZiel - done),
  };
}

/** Ziel einer Person; fällt bei DB-Fehler still auf das Standardziel. */
export async function ladeWochenziel(personId: string): Promise<number> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: wochenzielSchluessel(personId) } });
    return parseWochenziel(row?.value ?? null);
  } catch {
    return WOCHENZIEL_STANDARD;
  }
}

export async function ladeWochenziele(personIds: string[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  if (personIds.length === 0) return out;
  try {
    const rows = await prisma.setting.findMany({
      where: { key: { in: personIds.map((id) => wochenzielSchluessel(id)) } },
    });
    const byKey = new Map(rows.map((row) => [row.key, row.value]));
    for (const id of personIds) {
      const raw = byKey.get(wochenzielSchluessel(id));
      out[id] = raw === undefined ? WOCHENZIEL_STANDARD : parseWochenziel(raw);
    }
  } catch {
    for (const id of personIds) out[id] = WOCHENZIEL_STANDARD;
  }
  return out;
}

export async function setzeWochenziel(personId: string, ziel: number): Promise<void> {
  const key = wochenzielSchluessel(personId);
  const value = serializeWochenziel(ziel);
  await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
}

/** Geschaffte Aufgaben einer Person in der laufenden ISO-Woche bis heute. */
export async function ladeGeschafftWoche(personId: string, dayKey: DayKey): Promise<number> {
  try {
    const from = startOfIsoWeek(dayKey);
    const rows = await prisma.taskCompletion.count({
      where: {
        personId,
        status: { in: ["CONFIRMED", "AUTO"] },
        completedOn: { gte: from, lte: dayKey },
      },
    });
    return rows;
  } catch {
    return 0;
  }
}

export interface WochenzielZeile extends WochenzielFortschritt {
  id: string;
  name: string;
}

/** Ziel und Fortschritt einer Person für die Anzeige (Handy). */
export async function ladeWochenzielFortschritt(
  personId: string,
  dayKey: DayKey,
): Promise<WochenzielFortschritt> {
  const [ziel, geschafft] = await Promise.all([
    ladeWochenziel(personId),
    ladeGeschafftWoche(personId, dayKey),
  ]);
  return fortschritt(geschafft, ziel);
}

/** Alle Personen mit gesetztem Ziel für den TV (nur Ziel > 0). */
export async function ladeWochenzielUebersicht(
  personen: Array<{ id: string; name: string }>,
  dayKey: DayKey,
): Promise<WochenzielZeile[]> {
  const ids = personen.map((person) => person.id);
  const [ziele, from] = await Promise.all([ladeWochenziele(ids), Promise.resolve(startOfIsoWeek(dayKey))]);
  let counts = new Map<string, number>();
  try {
    const rows = await prisma.taskCompletion.findMany({
      where: {
        personId: { in: ids },
        status: { in: ["CONFIRMED", "AUTO"] },
        completedOn: { gte: from, lte: dayKey },
      },
      select: { personId: true },
    });
    counts = new Map<string, number>();
    for (const row of rows) counts.set(row.personId, (counts.get(row.personId) ?? 0) + 1);
  } catch {
    // Ohne Daten bleibt der Fortschritt bei null.
  }
  const zeilen: WochenzielZeile[] = [];
  for (const person of personen) {
    const ziel = ziele[person.id] ?? 0;
    if (ziel <= 0) continue;
    zeilen.push({ id: person.id, name: person.name, ...fortschritt(counts.get(person.id) ?? 0, ziel) });
  }
  return zeilen;
}

/** Verbleibende Tage der laufenden Woche inklusive heute (für ruhige Anzeige). */
export function tageBisSonntag(dayKey: DayKey): number {
  const start = startOfIsoWeek(dayKey);
  let count = 0;
  let cursor = dayKey;
  for (let i = 0; i < 7; i += 1) {
    count += 1;
    if (cursor === addDays(start, 6)) break;
    cursor = addDays(cursor, 1);
  }
  return count;
}
