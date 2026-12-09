import type { ZugFrame } from "./zug-sequenz";

/**
 * Der Takt der Zug-Animation als reine Rechnung.
 *
 * Die Uhr läuft mit `requestAnimationFrame`, aber ein React-Bild ist nur
 * nötig, wenn man den Unterschied sieht: neuer Schritt, neue Phase, neuer
 * Würfelwert oder ein neuer Talerstand im Zählwerk. Alles dazwischen kostet
 * Rechenzeit und bringt kein anderes Bild.
 *
 * Diese Datei kennt kein DOM, damit der Takt testbar bleibt.
 */

/** So oft darf das Zählwerk während der Zahlung ein neues Bild bekommen. */
export const ZUG_TAKT_MS = 60;

export interface ZugTaktStand {
  /** Zug, zu dem der Stand gehört; ein neuer Zug beginnt mit einem Bild. */
  seqKey: string;
  frame: ZugFrame;
  ms: number;
}

/** Ein neues React-Bild lohnt sich nur, wenn sich sichtbar etwas ändert. */
export function zugTaktNoetig(prev: ZugTaktStand | null, next: ZugTaktStand): boolean {
  if (!prev) return true;
  if (prev.seqKey !== next.seqKey) return true;

  const vorher = prev.frame;
  const jetzt = next.frame;
  if (
    vorher.phase !== jetzt.phase ||
    vorher.position !== jetzt.position ||
    vorher.schritt !== jetzt.schritt ||
    vorher.die !== jetzt.die
  ) {
    return true;
  }

  // Das Zählwerk läuft nur in der Zahlung, und dort in festen Abständen.
  if (jetzt.phase === "zahlung" && next.ms - prev.ms >= ZUG_TAKT_MS) return true;

  return false;
}
