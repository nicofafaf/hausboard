/**
 * W5 P12: Koch-Rad am TV. Ein Rad mit den aufgedeckten Gerichten aus dem
 * Wochenpack. Reine Regeln für Auswahl, Winkel und Gewinner; die Anzeige
 * liegt in components/tv/TvKochRad.tsx.
 */
import { todayKey, weekKeyOf, type DayKey } from "@/lib/date";
import { shortenDishName } from "@/lib/wochenpack/format";
import { getActiveWeekPack } from "@/lib/wochenpack/store";

/** Ganze Umdrehungen vor dem Ziel; ruhig, nicht wild. */
export const KOCHRAD_RUNDEN = 3;
export const KOCHRAD_MAX_GERICHTE = 6;
export const KOCHRAD_DREH_MS = 2600;
export const KOCHRAD_TIPP = "Zutaten am Handy öffnen";
export const KOCHRAD_ZIEL = "/essen";

export interface KochradGericht {
  id: string;
  /** Voller Name für das Ergebnis. */
  name: string;
  /** Kurzer Name für das Rad (höchstens 11 Zeichen). */
  kurz: string;
}

export interface KochradPack {
  revealedCount: number;
  cards: Array<{ id: string; drawIndex: number; recipe: { name: string } }>;
}

export function gerichteAusPack(pack: KochradPack | null): KochradGericht[] {
  if (!pack) return [];
  const gesehen = new Set<string>();
  const out: KochradGericht[] = [];
  for (const card of pack.cards) {
    if (card.drawIndex >= pack.revealedCount) continue;
    const name = shortenDishName(card.recipe.name, 34).trim();
    if (!name || gesehen.has(name)) continue;
    gesehen.add(name);
    out.push({ id: card.id, name, kurz: shortenDishName(name, 11) });
    if (out.length >= KOCHRAD_MAX_GERICHTE) break;
  }
  return out;
}

/** Mitte des Sektors in Grad, im Uhrzeigersinn ab oben. */
export function sektorWinkel(index: number, anzahl: number): number {
  if (anzahl <= 0) return 0;
  const i = ((Math.trunc(index) % anzahl) + anzahl) % anzahl;
  return (360 / anzahl) * i;
}

/** Drehung, bei der genau dieser Sektor oben steht (0 … 360). */
export function zielDrehung(index: number, anzahl: number): number {
  if (anzahl <= 0) return 0;
  return (360 - sektorWinkel(index, anzahl)) % 360;
}

/** Neue absolute Drehung: ganze Runden plus Rest bis zum Ziel. */
export function radDrehung(
  aktuell: number,
  zielIndex: number,
  anzahl: number,
  runden: number = KOCHRAD_RUNDEN,
): number {
  if (anzahl <= 0) return aktuell;
  const ziel = zielDrehung(zielIndex, anzahl);
  const norm = ((aktuell % 360) + 360) % 360;
  const rest = (ziel - norm + 360) % 360;
  return aktuell + Math.max(0, Math.trunc(runden)) * 360 + rest;
}

/** Welcher Sektor bei dieser Drehung oben steht. */
export function radGewinner(drehung: number, anzahl: number): number {
  if (anzahl <= 0) return 0;
  const norm = ((drehung % 360) + 360) % 360;
  const oben = (360 - norm) % 360;
  return Math.round(oben / (360 / anzahl)) % anzahl;
}

/** Zufälliges Ziel, nie dasselbe Gericht zweimal hintereinander. */
export function zufallsZiel(anzahl: number, ohne: number | null = null, zufall: number = Math.random()): number {
  if (anzahl <= 0) return 0;
  if (anzahl === 1) return 0;
  const pool = Array.from({ length: anzahl }, (_, i) => i).filter((i) => i !== ohne);
  const stelle = Math.min(pool.length - 1, Math.max(0, Math.floor(zufall * pool.length)));
  return pool[stelle] ?? 0;
}

export async function ladeKochrad(dayKey: DayKey = todayKey()): Promise<KochradGericht[]> {
  try {
    return gerichteAusPack(await getActiveWeekPack(weekKeyOf(dayKey)));
  } catch {
    return [];
  }
}
