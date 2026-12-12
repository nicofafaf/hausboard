/**
 * Das Gefühl bei einer Aktion: feste Dauern, eine Rechnung für Punkte und
 * Balken, eine Zählung, die genau auf der Zielzahl endet. Reine Funktionen.
 */

/** Alle Bewegungen liegen zwischen 180 und 260 ms. */
export const FEEL_MS = 220;
export const SHEET_MS = 240;
export const COUNT_MS = 560;
export const BUMP_MS = 200;

/** Punkte nach dem Erledigen: genau die Punkte der Aufgabe dazu. */
export function addPoints(points: number, gained: number): number {
  return Math.max(0, points) + Math.max(0, gained);
}

/** Anteil an der Erwartung; 0 bei leerer Woche. */
export function percentOf(points: number, expectation: number): number {
  if (!Number.isFinite(expectation) || expectation <= 0) return 0;
  return Math.max(0, points) / expectation;
}

/** Zählung von 0 auf die Zielzahl: ease-out, bei 1 genau die Zielzahl. */
export function countValue(target: number, progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  const eased = 1 - Math.pow(1 - t, 3);
  return Math.round(target * eased);
}

/** Bei reduzierter Bewegung wird nichts bewegt. */
export function shouldAnimate(reduceMotion: boolean): boolean {
  return !reduceMotion;
}

/** Balkenhöhe in Pixel, mindestens 4 px, höchstens maxPx. */
export function barHeight(points: number, max: number, maxPx = 44): number {
  if (!Number.isFinite(max) || max <= 0) return 4;
  return Math.max(4, Math.min(maxPx, Math.round((Math.max(0, points) / max) * maxPx)));
}

/**
 * Wer hat seit dem letzten Stand Punkte bekommen? Nur Personen, die vorher
 * schon bekannt waren – beim ersten Bild leuchtet nichts.
 */
export function changedPeople(
  before: Record<string, number>,
  people: { personId: string; points: number }[],
): string[] {
  return people
    .filter((person) => before[person.personId] !== undefined && before[person.personId] !== person.points)
    .map((person) => person.personId);
}
