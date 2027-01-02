/**
 * Haptik am Handy: kurze, ruhige Vibrationsmuster über `navigator.vibrate`.
 * Nur nach einer echten Geste aufrufen. Am TV gibt es keine Haptik.
 *
 * W6 P6: dreistufig abschaltbar – „aus“, „ruhig“ (ein kurzer Impuls) und
 * „voll“ (bisheriges Muster). Die Stufe liegt je Gerät in localStorage
 * `hausboard.haptik.v1`; Standard ist „ruhig“.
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
  timer0: [60, 60],
  buzzer: [45, 30, 45],
  jury: [16, 36, 16],
  juryOk: [18],
  juryVerstoss: [28],
};

export type HaptikStufe = "aus" | "ruhig" | "voll";

export const HAPTIK_STUFE_SCHLUESSEL = "hausboard.haptik.v1";
export const HAPTIK_STUFEN: readonly HaptikStufe[] = ["aus", "ruhig", "voll"];

/** Kurze, einzelne Impulse für die ruhige Stufe (≤ 30 ms). */
export const HAPTIK_RUHIG: Record<HaptikArt, readonly number[]> = {
  fokus: [6],
  tippen: [8],
  aktion: [12],
  sieg: [24],
  fehler: [16],
  timer10: [14],
  timer5: [16],
  timer0: [30],
  buzzer: [20],
  jury: [10],
  juryOk: [10],
  juryVerstoss: [14],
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

export function istHaptikStufe(wert: unknown): wert is HaptikStufe {
  return wert === "aus" || wert === "ruhig" || wert === "voll";
}

export function leseHaptikStufe(): HaptikStufe {
  try {
    if (typeof localStorage === "undefined") return "ruhig";
    const roh = localStorage.getItem(HAPTIK_STUFE_SCHLUESSEL);
    return istHaptikStufe(roh) ? roh : "ruhig";
  } catch {
    return "ruhig";
  }
}

export function schreibeHaptikStufe(stufe: HaptikStufe): void {
  try {
    localStorage.setItem(HAPTIK_STUFE_SCHLUESSEL, stufe);
  } catch {
    // Ohne Speicher gilt die Wahl für diese Sitzung.
  }
}

/** Muster passend zur Stufe; `null` heißt: nicht vibrieren. */
export function musterFuerStufe(art: HaptikArt, stufe: HaptikStufe): readonly number[] | null {
  if (stufe === "aus") return null;
  if (stufe === "voll") return HAPTIK_MUSTER[art] ?? null;
  return HAPTIK_RUHIG[art] ?? null;
}

/** Vibriert nach der gewählten Stufe; „aus“ bleibt still. */
export function vibriereMitStufe(art: HaptikArt, stufe: HaptikStufe = leseHaptikStufe()): boolean {
  const muster = musterFuerStufe(art, stufe);
  if (!muster) return false;
  if (!haptikMoeglich()) return false;
  try {
    return navigator.vibrate([...muster]);
  } catch {
    return false;
  }
}
