/**
 * Punkteregeln für alle Aufgaben (Entscheid Runde „Rotation“):
 *
 * - Tägliche Aufgaben geben immer 1 Punkt. Sie zählen damit, bleiben aber
 *   deutlich unter den großen gemeinsamen Aufgaben (3 bis 5 Punkte).
 * - Private Aufgaben geben immer 2 Punkte. Das liegt klar unter vergleichbaren
 *   gemeinsamen Wochenaufgaben (3 oder mehr Punkte).
 * - Gemeinsame Aufgaben geben die gespeicherten Punkte aus dem Katalog.
 *
 * Dieselbe Regel nutzen Formular, Katalog-Seed, Laufzeit und Datenbank-Migration.
 */
export const DAILY_POINTS = 1;
export const PRIVATE_POINTS = 2;

export function rulePoints(scope: string, rhythmType: string, stored: number): number {
  if (rhythmType === "daily") return DAILY_POINTS;
  if (scope.toUpperCase() !== "SHARED") return PRIVATE_POINTS;
  return Math.max(0, Math.round(stored));
}
