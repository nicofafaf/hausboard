/**
 * Reine Bewegungslogik des Karussells: Wisch, Tastatur, Rastsprung und Sperre.
 * Die Komponente zeichnet nur, was hier berechnet wird.
 */
import { AREA_COUNT, nextArea } from "./areas";

/** Dauer einer Bewegung am Fernseher. */
export const SLIDE_MS = 400;

/** Frühestens nach dieser Pause rastet der nächste Wechsel ein. */
export const SWIPE_GUARD_MS = 300;

/** Anteil der Bildschirmbreite, ab dem ein Wisch als Wisch zählt. */
export const SWIPE_THRESHOLD = 0.12;

/** Mindestweg in Pixeln, damit ein kurzes Brett am Handy nicht umblättert. */
export const SWIPE_MIN_PX = 40;

/** Der Hintergrund wandert langsamer als die Karte. */
export const PARALLAX = 0.4;

/** Inaktive Karten stehen kleiner und leicht unscharf. */
export const INACTIVE_SCALE = 0.94;

/** Ein Wisch ergibt höchstens einen Schritt: links wischen heißt weiter. */
export function swipeStep(deltaX: number, width: number): -1 | 0 | 1 {
  if (!Number.isFinite(deltaX) || !Number.isFinite(width) || width <= 0) return 0;
  const threshold = Math.max(SWIPE_MIN_PX, width * SWIPE_THRESHOLD);
  if (deltaX <= -threshold) return 1;
  if (deltaX >= threshold) return -1;
  return 0;
}

/** Ergebnis eines Wischs – dieselbe Rechnung wie bei der Tastatur. */
export function dragIndex(
  startIndex: number,
  deltaX: number,
  width: number,
  count: number = AREA_COUNT,
): number {
  return nextArea(startIndex, swipeStep(deltaX, width), count);
}

/** Tastatur: Pfeil rechts/runter = weiter, Pfeil links/hoch = zurück. */
export function keyDirection(key: string): -1 | 0 | 1 {
  if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown") return 1;
  if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") return -1;
  return 0;
}

/** Sperre gegen Doppelwechsel bei schnellem Wischen. */
export function canChange(lastChangeAt: number, now: number, guard = SWIPE_GUARD_MS): boolean {
  return now - lastChangeAt >= guard;
}

/** Ohne Bewegung wird geschnitten statt geschoben. */
export function slideDuration(reducedMotion: boolean): number {
  return reducedMotion ? 0 : SLIDE_MS;
}
