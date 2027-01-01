/**
 * W4 P5: Tagesessen am TV. Das heutige Gericht kommt aus dem aktiven
 * Wochenpack; eine große Karte zeigt Name, Bild und den kurzen Tipp, die
 * Zutaten am Handy zu öffnen. Reine Auswahl plus kleiner Server-Lader.
 */
import { addDays, weekKeyOf, type DayKey } from "@/lib/date";
import { shortenDishName } from "@/lib/wochenpack/format";
import { getActiveWeekPack } from "@/lib/wochenpack/store";

export type TagesessenBild = "/art/keyart/start/essen.jpg";

export interface Tagesessen {
  name: string;
  bild: TagesessenBild;
  /** Kurzer Tipp am TV: Zutaten am Handy öffnen. */
  zutatenHinweis: string;
  zutatenZiel: string;
}

export interface TagesessenPack {
  startsOn: string;
  revealedCount: number;
  cards: Array<{ dayIndex: number; drawIndex: number; recipe: { name: string } }>;
}

export const TAGESESSEN_TIPP = "Zutaten am Handy öffnen";
export const TAGESESSEN_ZIEL = "/essen";
const TAGESESSEN_BILD: TagesessenBild = "/art/keyart/start/essen.jpg";

/** Heutiges, aufgedecktes Gericht aus dem Wochenpack; sonst null. */
export function tagesessenAusPack(pack: TagesessenPack | null, dayKey: DayKey): Tagesessen | null {
  if (!pack) return null;
  const card = pack.cards.find(
    (entry) => addDays(pack.startsOn, entry.dayIndex) === dayKey && entry.drawIndex < pack.revealedCount,
  );
  if (!card) return null;
  const name = shortenDishName(card.recipe.name, 34).trim();
  if (!name) return null;
  return {
    name,
    bild: TAGESESSEN_BILD,
    zutatenHinweis: TAGESESSEN_TIPP,
    zutatenZiel: TAGESESSEN_ZIEL,
  };
}

export async function ladeTagesessen(dayKey: DayKey): Promise<Tagesessen | null> {
  try {
    const pack = await getActiveWeekPack(weekKeyOf(dayKey));
    return tagesessenAusPack(pack, dayKey);
  } catch {
    return null;
  }
}
