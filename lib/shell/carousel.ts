/**
 * Reine Bewegungslogik des Karussells: Wisch, Tastatur, Rastsprung und Sperre.
 * Die Komponente zeichnet nur, was hier berechnet wird.
 */
import { AREA_COUNT, nextArea } from "./areas";

/** Dauer einer Bewegung am Fernseher. */
export const SLIDE_MS = 400;

/** Der Übergang zwischen zwei Bereichen der Konsole. */
export const AREA_SLIDE_MS = 480;

/** Weich auslaufend, kein Nachfedern. */
export const AREA_EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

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
export function slideDuration(reducedMotion: boolean, duration = SLIDE_MS): number {
  return reducedMotion ? 0 : duration;
}

export type ConsoleCommand = "next" | "prev" | "open" | "back" | null;

/** Tastatur der Konsole: Pfeile bewegen, Enter öffnet, Escape geht zurück. */
export function keyCommand(key: string): ConsoleCommand {
  if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown") return "next";
  if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") return "prev";
  if (key === "Enter" || key === " ") return "open";
  if (key === "Escape") return "back";
  return null;
}
