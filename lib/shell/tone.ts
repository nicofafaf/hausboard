/**
 * Ein leiser Klick beim Einrasten – WebAudio ohne Paket, ohne Datei.
 * Abschaltbar über „hb-sound"; Standard ist leise an.
 */
export const SOUND_KEY = "hb-sound";
export const SNAP_MS = 36;

export function soundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return false;
  }
}

export function setSoundEnabled(on: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  } catch {
    // Privater Modus: dann eben ohne Merken.
  }
}

import { spieleHausTon } from "../audio/toene";

/** Trockener Klick, kurz und leise; tut nichts, wenn Ton aus ist. */
export function playSnap(enabled = soundEnabled()): void {
  if (!enabled || typeof window === "undefined") return;
  if (!soundEnabled()) return;
  spieleHausTon("ticken", { volume: 0.8 });
}
