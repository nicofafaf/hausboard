/**
 * Das Riss-Modell: reine Zahlen, damit Handy, TV und Tests denselben Stand
 * sehen.
 *
 * Der Riss folgt dem Finger 1:1: die Fortschrittszahl ist die Zugstrecke
 * geteilt durch die Reise. Die Spannung wächst mit dem Fortschritt; sie
 * steuert Ton und Partikel, nicht die Strecke.
 *
 * Ab 55 Prozent schnappt der Riss ein. Wird vorher losgelassen, fällt er
 * zurück und nichts öffnet sich.
 */

/** Ab hier schnappt der Riss ein. */
export const TEAR_SNAP_AT = 0.55;
/** Kürzeste Reise, damit ein kleines Pack nicht zu leicht aufgeht. */
export const TEAR_MIN_TRAVEL = 200;
/** So viele Kerben brechen auf dem Weg auf. */
export const TEAR_NOTCHES = 7;

export function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

/** Wie weit der Finger reisen muss: die halbe Packhöhe, mindestens 200 px. */
export function tearTravel(packHeight: number): number {
  return Math.max(TEAR_MIN_TRAVEL, Math.round(packHeight * 0.5));
}

/** Zugstrecke aus zwei Achsen: nach unten oder nach rechts, beides zählt. */
export function tearDistance(down: number, right: number): number {
  return Math.max(0, down, right);
}

/** 0 = zu, 1 = ganz offen. Ein Pixel Finger ist ein Pixel Riss. */
export function tearProgress(distance: number, travel: number): number {
  if (distance <= 0 || travel <= 0) return 0;
  return clamp(distance / travel);
}

/** Spannung von 0,35 bis 1: steuert Rissgeräusch und Papierstaub. */
export function tearTension(progress: number): number {
  return 0.35 + 0.65 * clamp(progress);
}

/** Anzahl aufgebrochener Kerben. */
export function tearNotchesOpen(progress: number): number {
  return Math.min(TEAR_NOTCHES, Math.floor(clamp(progress) * TEAR_NOTCHES + Number.EPSILON));
}

/** Kurzer Zustand für Anzeige und Ansage. */
export function tearStage(progress: number): "zu" | "riss" | "schnapp" {
  const value = clamp(progress);
  if (value <= 0.02) return "zu";
  return value >= TEAR_SNAP_AT ? "schnapp" : "riss";
}

/** Loslassen: vor der Schwelle zurück, ab der Schwelle offen. */
export function tearRelease(progress: number): "zurueck" | "offen" {
  return clamp(progress) >= TEAR_SNAP_AT ? "offen" : "zurueck";
}

/** Der Riss-Knopf läuft in fester Zeit bis zum Ende. */
export function tearTimeline(progress: number, elapsedMs: number, durationMs: number): number {
  if (durationMs <= 0) return 1;
  return clamp(progress + elapsedMs / durationMs);
}
