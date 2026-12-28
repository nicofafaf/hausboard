"use client";

/**
 * KOPFGELD-Klang und Vibration am Handy: nur Web Audio, keine Dateien.
 * Ein einziger Schalter („Ton & Vibration“) steuert beides. Ohne echte
 * Berührung bleibt der Audio-Kontext stumm, wie es Browser verlangen.
 */

export type KfTon = "wurf" | "karte" | "gewinn" | "verlust" | "fehler" | "start" | "alarm" | "tick" | "licht";

interface Note {
  freq: number;
  at: number;
  ms: number;
  type?: OscillatorType;
  gain?: number;
}

const TÖNE: Record<KfTon, Note[]> = {
  wurf: [
    { freq: 240, at: 0, ms: 55, type: "triangle", gain: 0.05 },
    { freq: 360, at: 0.06, ms: 70, type: "triangle", gain: 0.045 },
  ],
  karte: [{ freq: 520, at: 0, ms: 70, type: "sine", gain: 0.04 }],
  gewinn: [
    { freq: 523, at: 0, ms: 90, type: "sine", gain: 0.05 },
    { freq: 659, at: 0.09, ms: 110, type: "sine", gain: 0.05 },
    { freq: 784, at: 0.2, ms: 160, type: "sine", gain: 0.05 },
  ],
  verlust: [
    { freq: 330, at: 0, ms: 120, type: "triangle", gain: 0.045 },
    { freq: 247, at: 0.12, ms: 170, type: "triangle", gain: 0.045 },
  ],
  fehler: [{ freq: 200, at: 0, ms: 130, type: "triangle", gain: 0.04 }],
  start: [
    { freq: 392, at: 0, ms: 90, type: "sine", gain: 0.04 },
    { freq: 587, at: 0.1, ms: 140, type: "sine", gain: 0.045 },
  ],
  alarm: [
    { freq: 660, at: 0, ms: 80, type: "triangle", gain: 0.045 },
    { freq: 660, at: 0.13, ms: 80, type: "triangle", gain: 0.045 },
  ],
  tick: [{ freq: 440, at: 0, ms: 45, type: "sine", gain: 0.03 }],
  licht: [{ freq: 880, at: 0, ms: 70, type: "sine", gain: 0.055 }],
};

const STUMM_KEY = "kopfgeld:stumm";
let ctx: AudioContext | null = null;
let stumm = false;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

export function kfStumm(): boolean {
  return stumm;
}

export function setKfStumm(wert: boolean): void {
  stumm = wert;
  try {
    window.localStorage.setItem(STUMM_KEY, wert ? "1" : "0");
  } catch {
    // Ohne Speicher gilt der Schalter trotzdem für diese Sitzung.
  }
}

export function kfStummGeladen(): boolean {
  try {
    return window.localStorage.getItem(STUMM_KEY) === "1";
  } catch {
    return false;
  }
}

/** Bei der ersten Geste aufrufen: entsperrt Web Audio. */
export function armKlang(): void {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!AC) return;
  if (!ctx) {
    try {
      ctx = new AC();
    } catch {
      ctx = null;
      return;
    }
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
}

function vibrate(muster: number | number[]): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(muster);
  } catch {
    // Vibration ist ein Extra, kein Muss.
  }
}

/** Spielt einen kurzen Ton und optional eine Vibration – nur wenn nicht stumm. */
export function spieleKfTon(art: KfTon, vibration?: number | number[]): void {
  if (stumm) return;
  if (vibration !== undefined) vibrate(vibration);
  if (!ctx) return;
  const start = ctx.currentTime + 0.01;
  for (const note of TÖNE[art]) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type ?? "sine";
      osc.frequency.value = note.freq;
      const laut = note.gain ?? 0.04;
      gain.gain.setValueAtTime(0.0001, start + note.at);
      gain.gain.exponentialRampToValueAtTime(laut, start + note.at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + note.at + note.ms / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + note.at);
      osc.stop(start + note.at + note.ms / 1000 + 0.02);
    } catch {
      // Ein Ton darf nie das Spiel stören.
    }
  }
}
