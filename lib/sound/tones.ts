/**
 * Fünf kurze Töne, selbst erzeugt mit Web Audio. Keine Dateien, keine Lizenz.
 * Ein Ton spielt nur, wenn die Person ihn an hat und das Gerät schon einmal
 * berührt wurde – Browser erlauben Audio erst nach einer echten Geste.
 */

export type ToneName = "done" | "sheetOpen" | "sheetClose" | "error" | "tvSwitch";

export interface ToneNote {
  /** Frequenz in Hertz. */
  freq: number;
  /** Start in Sekunden nach dem Anfang des Signals. */
  at: number;
  /** Länge in Millisekunden. */
  ms: number;
}

export interface ToneSpec {
  type: OscillatorType;
  /** Lautstärke, leise. */
  gain: number;
  notes: ToneNote[];
}

export const TONES: Record<ToneName, ToneSpec> = {
  // Erledigt: zwei Töne aufsteigend.
  done: {
    type: "sine",
    gain: 0.05,
    notes: [
      { freq: 660, at: 0, ms: 110 },
      { freq: 880, at: 0.1, ms: 150 },
    ],
  },
  sheetOpen: { type: "sine", gain: 0.04, notes: [{ freq: 520, at: 0, ms: 90 }] },
  sheetClose: { type: "sine", gain: 0.035, notes: [{ freq: 420, at: 0, ms: 90 }] },
  error: {
    type: "triangle",
    gain: 0.04,
    notes: [
      { freq: 300, at: 0, ms: 110 },
      { freq: 240, at: 0.1, ms: 140 },
    ],
  },
  tvSwitch: { type: "sine", gain: 0.03, notes: [{ freq: 740, at: 0, ms: 80 }] },
};

/** Ton an? Ohne eigene Wahl: Handy an, TV aus. */
export function effectiveSound(setting: boolean | null | undefined, role: string): boolean {
  if (typeof setting === "boolean") return setting;
  return role !== "TV";
}

/** Erst nach einer echten Berührung darf Ton spielen. */
export function canPlaySound(input: { enabled: boolean; unlocked: boolean }): boolean {
  return input.enabled && input.unlocked;
}

import { armHausAudio, istAudioBereit, spieleHausTon, type HausTon } from "../audio/toene";

/** Alte Namen bleiben gültig und zeigen auf den HausBoard-Klang-Satz. */
const ALT_AUF_NEU: Record<ToneName, HausTon> = {
  done: "aufgabe",
  sheetOpen: "ticken",
  sheetClose: "ticken",
  error: "fehler",
  tvSwitch: "spielerwechsel",
};

/** Entsperrt Audio bei der ersten Geste (einmal aufrufen). */
export function armAudio(): void {
  armHausAudio();
}

export function isAudioUnlocked(): boolean {
  return istAudioBereit();
}

/**
 * Spielt ein Signal, wenn Ton an ist und das Gerät schon berührt wurde.
 * `volume` ist der Faktor 0 bis 1 (am TV aus der Fernbedienung, 0 = stumm).
 */
export function playTone(name: ToneName, enabled: boolean, volume = 1): void {
  if (!enabled) return;
  const ziel = ALT_AUF_NEU[name];
  if (!ziel) return;
  spieleHausTon(ziel, { volume });
}
