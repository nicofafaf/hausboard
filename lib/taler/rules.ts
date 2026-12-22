/**
 * Taler-Regel für den ganzen Haushalt:
 *
 * - 1 Haushaltspunkt = 2 Taler.
 * - Taler entstehen nur aus erledigten Aufgaben (und Spielrunden der
 *   FamilieParty). Es gibt keinen Kauf mit echtem Geld.
 * - Punkte kommen aus `lib/pointsRules.ts`, damit Aufgaben, Katalog und
 *   Datenbank dieselbe Skala sehen.
 *
 * Die Buchungen laufen über `TalerEntry` mit `source`. So kann Runde 8
 * (Taler-Verdienst und Budgetkarte) nach Herkunft auswerten, ohne alte
 * Buchungen anzufassen.
 */
export const TALER_PER_POINT = 2;

export function talerForPoints(points: number): number {
  if (!Number.isFinite(points)) return 0;
  return Math.max(0, Math.round(points)) * TALER_PER_POINT;
}

export const TALER_SOURCE = {
  task: "aufgabe",
  party: "partie",
  chest: "kiste",
  swap: "umtausch",
  general: "allgemein",
  weekBonus: "wochenbonus",
} as const;

export type TalerSource = (typeof TALER_SOURCE)[keyof typeof TALER_SOURCE];
