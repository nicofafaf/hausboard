/**
 * Einzelspiel-Punkte: eine Zahl von 0 bis 100 je Lauf.
 *
 * Die Rohwerte der Spiele sind unterschiedlich (Treffer, Meter, Sekunden).
 * Die Umrechnung ist deshalb je Messart fest und monoton:
 * - Treffer, Paare, Schritte und Lücken: 10 Punkte je Treffer, höher ist besser.
 * - Abweichungen: 0 Abweichung = 100 Punkte, die Toleranzgrenze = 0 Punkte.
 *   Die Toleranz ist an die Spanne des jeweiligen Spiels angelehnt:
 *   500 m (Strecken bis 2000 m), 50 cm (Pegel), 50 % (Lückenmitte),
 *   90 s (Zeit bis Tor offen), 1000 ms (Stoppuhr), 5 Felder (Raster).
 *   Dazwischen fällt die Punktzahl linear.
 *
 * Die Regel ändert den gespeicherten Rohwert nicht. Der Bestwert bleibt
 * dadurch auch mit älteren Partie-Rekorden vergleichbar.
 */
import { familyMinigameMeta } from "./minigames/catalog";
import type { FamilyMinigameId } from "./minigames/types";

const MAX = 100;

/** Abweichung, ab der ein Lauf null Punkte bekommt. */
const TOLERANZ: Record<string, number> = {
  m: 500,
  cm: 50,
  "%": 50,
  s: 90,
  ms: 1000,
  Felder: 5,
};

function clamp(value: number): number {
  return Math.max(0, Math.min(MAX, Math.round(value)));
}

export function soloPoints(gameId: FamilyMinigameId, value: number): number {
  if (!Number.isFinite(value)) return 0;
  const raw = Math.max(0, value);
  const meta = familyMinigameMeta(gameId);

  if (meta.metric.better === "higher") {
    return clamp(raw * 10);
  }

  const toleranz = TOLERANZ[meta.metric.unit] ?? MAX;
  return clamp(MAX - (raw / toleranz) * MAX);
}

export function formatSoloPoints(points: number): string {
  return `${points} Punkte`;
}
