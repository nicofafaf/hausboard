/**
 * Zentrale Klang-Engine der Spiele (Web Audio, eigene Synthese, CC0 1.0).
 *
 * Regeln aus `docs/hausboard-game-feel-plan.md` und der Design-Ergänzung:
 * - kein Ton vor einer echten Geste (Aufrufer sind Klick-/Tasten-Handler),
 * - jeder Ton ≤ 400 ms, Gain ≤ 0,055,
 * - globaler Stumm-Schalter in localStorage `hausboard.spiele.ton`
 *   ("aus" = stumm, Standard an); die Engine prüft ihn vor jedem Ton.
 */

import { FIGUR_NACH_ID, type FigurId } from "./figuren";

export const TON_SCHLUESSEL = "hausboard.spiele.ton";

export type KlangArt = "fokus" | "druck" | "figuren-ruf" | "landen" | "sieg-akkord" | "fehler";

export interface TonSchritt {
  Hz: number;
  vonHz?: number;
  startMs: number;
  dauerMs: number;
  gain: number;
  welle: OscillatorType;
}

export interface KlangDefinition {
  /** Gesamtdauer in ms (inklusive letztem Ausklang). */
  dauerMs: number;
  schritte: readonly TonSchritt[];
}

/** Eigene Kompositionen; Dauer und Gain sind in Tests festgenagelt. */
export const KLAENGE: Record<KlangArt, KlangDefinition> = {
  fokus: {
    dauerMs: 90,
    schritte: [{ Hz: 660, startMs: 0, dauerMs: 50, gain: 0.028, welle: "triangle" }],
  },
  druck: {
    dauerMs: 100,
    schritte: [{ Hz: 320, startMs: 0, dauerMs: 60, gain: 0.03, welle: "triangle" }],
  },
  "figuren-ruf": {
    dauerMs: 240,
    schritte: [
      { Hz: 392, startMs: 0, dauerMs: 90, gain: 0.032, welle: "triangle" },
      { Hz: 523, startMs: 110, dauerMs: 110, gain: 0.032, welle: "triangle" },
    ],
  },
  landen: {
    dauerMs: 160,
    schritte: [{ Hz: 90, startMs: 0, dauerMs: 120, gain: 0.05, welle: "sine" }],
  },
  "sieg-akkord": {
    dauerMs: 340,
    schritte: [
      { Hz: 262, startMs: 0, dauerMs: 110, gain: 0.045, welle: "triangle" },
      { Hz: 392, startMs: 70, dauerMs: 110, gain: 0.045, welle: "triangle" },
      { Hz: 523, startMs: 140, dauerMs: 110, gain: 0.045, welle: "triangle" },
      { Hz: 659, startMs: 210, dauerMs: 110, gain: 0.045, welle: "triangle" },
    ],
  },
  fehler: {
    dauerMs: 180,
    schritte: [{ Hz: 130, vonHz: 180, startMs: 0, dauerMs: 150, gain: 0.036, welle: "sine" }],
  },
};

export const MAX_TON_MS = 400;
export const MAX_GAIN = 0.055;

let ctx: AudioContext | null = null;

export function istTonAn(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(TON_SCHLUESSEL) !== "aus";
  } catch {
    return true;
  }
}

export function setzeTon(an: boolean): void {
  try {
    localStorage.setItem(TON_SCHLUESSEL, an ? "an" : "aus");
  } catch {
    /* Ohne Speicher bleibt der laufende Zustand. */
  }
}

function holeKontext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) {
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  return ctx;
}

/** Spiele einen Klang; gibt false zurück, wenn stumm oder kein Audio möglich. */
export function spieleKlang(art: KlangArt, optionen: { figur?: FigurId } = {}): boolean {
  if (!istTonAn()) return false;
  const basis = KLAENGE[art];
  let definition: KlangDefinition = basis;
  if (art === "figuren-ruf") {
    const [a, b] = optionen.figur ? FIGUR_NACH_ID[optionen.figur].klang : [392, 523];
    definition = {
      dauerMs: basis.dauerMs,
      schritte: [
        { ...basis.schritte[0], Hz: a },
        { ...basis.schritte[1], Hz: b },
      ],
    };
  }
  const audio = holeKontext();
  if (!audio) return false;
  try {
    if (audio.state === "suspended") void audio.resume();
    const jetzt = audio.currentTime;
    for (const schritt of definition.schritte) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const start = jetzt + schritt.startMs / 1000;
      const ende = start + schritt.dauerMs / 1000;
      osc.type = schritt.welle;
      if (schritt.vonHz) {
        osc.frequency.setValueAtTime(schritt.vonHz, start);
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, schritt.Hz), ende);
      } else {
        osc.frequency.setValueAtTime(schritt.Hz, start);
      }
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(schritt.gain, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, ende);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      osc.stop(ende + 0.02);
    }
    return true;
  } catch {
    return false;
  }
}
