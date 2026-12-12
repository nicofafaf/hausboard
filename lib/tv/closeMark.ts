/**
 * Die Marke des Tagesabschlusses: wann „muss heute weg“ auf 0 gefallen ist.
 *
 * Die Marke entsteht dort, wo die letzte Pflicht-Aufgabe erledigt wird, und
 * liegt in der Tabelle Setting. So holt die Bühne den Abschluss auch dann
 * nach, wenn der TV erst später angeht – ohne Schema-Änderung.
 */
import { prisma } from "../db";

export const CLOSE_MARK_KEY = "tv.closeAt";

export interface CloseMark {
  /** Berliner Kalendertag des Falls. */
  day: string;
  /** Zeitpunkt des Falls als ISO-Text. */
  at: string;
}

/** Liest die Marke; kaputte Werte gelten als „keine Marke“. */
export function parseCloseMark(value: string | null | undefined): CloseMark | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as { day?: unknown; at?: unknown };
    if (typeof parsed.day !== "string" || typeof parsed.at !== "string") return null;
    if (!Number.isFinite(Date.parse(parsed.at))) return null;
    return { day: parsed.day, at: parsed.at };
  } catch {
    return null;
  }
}

export async function readCloseMark(): Promise<CloseMark | null> {
  try {
    const row = await prisma.setting.findUnique({ where: { key: CLOSE_MARK_KEY } });
    return parseCloseMark(row?.value ?? null);
  } catch {
    return null;
  }
}

export async function writeCloseMark(day: string, at: Date): Promise<void> {
  const value = JSON.stringify({ day, at: at.toISOString() } satisfies CloseMark);
  await prisma.setting.upsert({
    where: { key: CLOSE_MARK_KEY },
    create: { key: CLOSE_MARK_KEY, value },
    update: { value },
  });
}
