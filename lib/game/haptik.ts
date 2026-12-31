/**
 * Haptik am Handy: kurze, ruhige Vibrationsmuster über `navigator.vibrate`.
 * Nur nach einer echten Geste aufrufen. Am TV gibt es keine Haptik.
 */

export type HaptikArt =
  | "fokus"
  | "tippen"
  | "aktion"
  | "sieg"
  | "fehler"
  | "timer10"
  | "timer5"
  | "timer0"
  | "buzzer"
  | "jury"
  | "juryOk"
  | "juryVerstoss";

export const HAPTIK_MUSTER: Record<HaptikArt, readonly number[]> = {
  fokus: [8],
  tippen: [12],
  aktion: [18],
  sieg: [30, 20, 30],
  fehler: [24],
  timer10: [25],
  timer5: [25, 60, 25],
  timer0: [120],
  buzzer: [45, 30, 45],
  jury: [16, 36, 16],
  juryOk: [18],
  juryVerstoss: [28],
};

export function haptikMoeglich(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/** Vibriert mit dem Muster zur Art; gibt true zurück, wenn ein Muster lief. */
export function vibriere(art: HaptikArt): boolean {
  if (!haptikMoeglich()) return false;
  try {
    return navigator.vibrate([...HAPTIK_MUSTER[art]]);
  } catch {
    return false;
  }
}
