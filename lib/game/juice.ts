/**
 * Gemeinsame Juice-Timings und der zentrale Moment-Auslöser.
 *
 * Bild, Ton und Haptik starten im selben Frame: der Bildzustand steht im DOM
 * (data-figur-zustand), direkt danach laufen Klang und Vibration. Alle Werte
 * sind ms; alles außer Hitstop-Zeiten ist Schätzung aus dem Token-Satz
 * 120/240/380/500 und wird am TV gemessen (siehe docs/hausboard-game-feel-plan.md).
 */

import type { FigurId } from "./figuren";
import { spieleKlang, type KlangArt } from "./klang";
import { vibriere, type HaptikArt } from "./haptik";

export const EASE = {
  ankunft: "cubic-bezier(0.22, 1, 0.36, 1)",
  antritt: "cubic-bezier(0.4, 0, 0.2, 1)",
  auslauf: "cubic-bezier(0.16, 1, 0.3, 1)",
  ausklang: "cubic-bezier(0.4, 0, 1, 1)",
} as const;

export const JUICE = {
  fokus: 120,
  druckRunter: 90,
  druckHoch: 90,
  antizipation: 60,
  figurAktion: 320,
  figurSieg: 900,
  figurPech: 360,
  hitstopMin: 80,
  hitstopStandard: 120,
  hitstopSieg: 200,
  hitstopMax: 220,
  funken: { dauer: 700, minStriche: 8, maxStriche: 16, minLaenge: 24, maxLaenge: 48 },
  goldstaub: { dauer: 900, max: 24 },
  staub: { dauer: 260, max: 10 },
  kameraZoom: 380,
  kameraSchwenk: 420,
  shake: 180,
  schleier: 240,
  vorhang: 460,
  exit: 200,
  stillstand: 400,
  siegMoment: 1500,
  ruhigEinblenden: 200,
} as const;

/** Liest die Systemeinstellung für reduzierte Bewegung (sicher ohne window). */
export function reduzierteBewegung(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export type MomentArt = "fokus" | "aktion" | "sieg" | "fehler" | "landen" | "figur";

const KLANG_ZU_MOMENT: Record<MomentArt, KlangArt> = {
  fokus: "fokus",
  aktion: "druck",
  sieg: "sieg-akkord",
  fehler: "fehler",
  landen: "landen",
  figur: "figuren-ruf",
};

const HAPTIK_ZU_MOMENT: Record<MomentArt, HaptikArt> = {
  fokus: "fokus",
  aktion: "aktion",
  sieg: "sieg",
  fehler: "fehler",
  landen: "tippen",
  figur: "fokus",
};

/**
 * Löst einen Spielmoment aus: Klang (nur nach Geste, Stumm-Schalter gilt)
 * und Haptik (nur am Handy, wenn navigator.vibrate da ist). Gibt zurück, was
 * tatsächlich lief; bei reduzierter Bewegung bleibt beides erlaubt, die
 * Bewegung selbst schaltet die CSS-Regel ab.
 */
export function spieleMoment(
  art: MomentArt,
  optionen: { figur?: FigurId; still?: boolean } = {},
): { klang: boolean; haptik: boolean } {
  if (optionen.still) return { klang: false, haptik: false };
  const klang = spieleKlang(KLANG_ZU_MOMENT[art], { figur: optionen.figur });
  const haptik = vibriere(HAPTIK_ZU_MOMENT[art]);
  return { klang, haptik };
}
