/**
 * Gesten auf der Touch-Fläche der Fernbedienung: reine Rechenregeln ohne DOM.
 * Kurze Wische reichen schon; ein Tipp in die Fläche ist OK; zwei Finger nach
 * unten sind Zurück. Diagonale ohne klare Hauptrichtung lösen nichts aus.
 */
import type { DpadDirection, TvRemoteCommand } from "./remote";

export type RemoteGesture =
  | { kind: "dpad"; dir: DpadDirection }
  | { kind: "ok" }
  | { kind: "back" };

/** Ab diesem Weg in Pixeln gilt ein Wisch als Geste. */
export const SWIPE_MIN_PX = 24;
/** Ein Wisch muss mindestens so viel klarer Hauptachse haben. */
export const SWIPE_AXIS_RATIO = 1.2;
/** Bis zu diesem Weg und dieser Dauer gilt ein einzelner Finger als Tipp. */
export const TAP_MAX_MOVE_PX = 12;
export const TAP_MAX_MS = 400;
/** Zwei Finger nach unten: ab diesem Weg. */
export const TWO_FINGER_MIN_PX = 28;

/**
 * Ein Finger: Wisch in die Hauptrichtung oder Tipp (OK).
 * `null` heißt: keine Geste, nichts senden.
 */
export function classifySwipe(dx: number, dy: number, durationMs: number): RemoteGesture | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  const longest = Math.max(ax, ay);
  const shortest = Math.min(ax, ay);

  if (longest < SWIPE_MIN_PX) {
    if (longest <= TAP_MAX_MOVE_PX && durationMs >= 0 && durationMs <= TAP_MAX_MS) {
      return { kind: "ok" };
    }
    return null;
  }

  // Schräg ohne klare Richtung: lieber nichts senden als das Falsche.
  if (shortest > 0 && longest < shortest * SWIPE_AXIS_RATIO) return null;

  if (ax >= ay) return { kind: "dpad", dir: dx < 0 ? "left" : "right" };
  return { kind: "dpad", dir: dy < 0 ? "up" : "down" };
}

/**
 * Zwei Finger: nur ein klarer Wisch nach unten ist Zurück.
 * Alles andere wird übergangen, damit die Fläche nicht versehentlich schaltet.
 */
export function classifyTwoFinger(dx: number, dy: number): RemoteGesture | null {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (dy < TWO_FINGER_MIN_PX) return null;
  if (Math.abs(dx) > Math.abs(dy) / SWIPE_AXIS_RATIO) return null;
  return { kind: "back" };
}

/** Geste in den Befehl, den der Server versteht. */
export function gestureCommand(gesture: RemoteGesture): TvRemoteCommand {
  if (gesture.kind === "dpad") return { kind: "dpad", dir: gesture.dir };
  if (gesture.kind === "ok") return { kind: "ok" };
  return { kind: "back" };
}

/**
 * Gleiche Geste innerhalb dieser Zeit noch einmal: als Doppelsenden verwerfen
 * (etwa wenn Browser zusätzlich einen Klick nachschieben).
 */
export const GESTURE_DEDUPE_MS = 60;

export function isDuplicateGesture(
  last: { key: string; at: number } | null,
  key: string,
  at: number,
): boolean {
  if (!last) return false;
  return last.key === key && at - last.at >= 0 && at - last.at < GESTURE_DEDUPE_MS;
}
