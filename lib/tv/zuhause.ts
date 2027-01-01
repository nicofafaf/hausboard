/**
 * W4 P4: Wer ist zuhause. Die bestehende Anwesenheit steckt in den aktiven
 * Sitzungen der Haushaltspersonen (Session.lastUsedAt wird bei jedem Zugriff
 * der App nachgeführt). Eine ruhige Zeile am TV und am Handy zeigt daraus die
 * Figuren der Personen, die gerade da sind.
 */
import { prisma } from "../db";
import { loadSnapshot } from "../repo";
import { residents } from "../haushalt/residents";
import { isPausedOn } from "../haushalt/rotation";
import { figurAusPerson, type FigurWerte } from "../figur";
import type { DayKey } from "../date";

/** So lange gilt eine Person als anwesend, seit ihrem letzten Zugriff. */
export const ZUHAUSE_FENSTER_MS = 30 * 60 * 1000;

export interface ZuhausePerson {
  id: string;
  name: string;
  figur: FigurWerte;
}

export interface ZuhauseSitzung {
  personId: string | null;
  lastUsedAt: Date | number;
}

/** Kennungen der Personen mit einem Zugriff im Zeitfenster, in Reihenfolge. */
export function anwesendeIds(
  sitzungen: ZuhauseSitzung[],
  now: number = Date.now(),
  fensterMs: number = ZUHAUSE_FENSTER_MS,
): string[] {
  const ids: string[] = [];
  for (const sitzung of sitzungen) {
    if (!sitzung.personId) continue;
    const stamp = sitzung.lastUsedAt instanceof Date ? sitzung.lastUsedAt.getTime() : sitzung.lastUsedAt;
    if (!Number.isFinite(stamp)) continue;
    const alter = now - stamp;
    if (alter < 0 || alter > fensterMs) continue;
    if (!ids.includes(sitzung.personId)) ids.push(sitzung.personId);
  }
  return ids;
}

/** Wer gerade da ist: aktive Haushaltspersonen mit frischer Sitzung, mit Figur. */
export async function ladeZuhause(
  dayKey: DayKey,
  now: number = Date.now(),
  guestId: string | null = null,
): Promise<ZuhausePerson[]> {
  try {
    const [sitzungen, snapshot] = await Promise.all([
      prisma.session.findMany({
        where: {
          role: { in: ["ADMIN", "FAMILY"] },
          personId: { not: null },
          expiresAt: { gt: new Date(now) },
          lastUsedAt: { gte: new Date(now - ZUHAUSE_FENSTER_MS) },
        },
        select: { personId: true, lastUsedAt: true },
      }),
      loadSnapshot(dayKey).catch(() => null),
    ]);
    const people = snapshot?.people ?? [];
    const pauses = snapshot?.pauses ?? [];
    const anwesend = new Set(anwesendeIds(sitzungen, now));
    return residents(people)
      .filter((person) => anwesend.has(person.id))
      .filter((person) => !guestId || person.id === guestId)
      .filter((person) => !isPausedOn(person.id, pauses, dayKey))
      .slice(0, 6)
      .map((person) => ({ id: person.id, name: person.name, figur: figurAusPerson(person) }));
  } catch {
    return [];
  }
}
