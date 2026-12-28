"use client";

/**
 * NULLSTUNDE-Klang und Vibration: nur Web Audio, keine Dateien. Sinus, Dreieck
 * und gefiltertes Rauschen; höchstens 500 ms je Signal, Gain höchstens 0,065.
 * Ein Schalter („Ton an“ / „Ton aus“) stellt Ton und Vibration gemeinsam stumm
 * und ist unabhängig von reduzierter Bewegung. Ohne echte Geste bleibt der
 * Audio-Kontext stumm, wie es Browser verlangen.
 */

export type NsTon =
  | "tick"
  | "stahlriegel"
  | "subbassalarm"
  | "lockdown"
  | "herzschlag"
  | "tresor_oeffnung"
  | "protokoll_klick"
  | "sieg"
  | "gesperrt"
  | "beitritt";

interface Ton {
  freq: number;
  at: number;
  ms: number;
  type?: OscillatorType;
  gain?: number;
  /** Ziel-Frequenz für einen weichen Gleitklang (Hz). */
  bis?: number;
}

interface Rauschen {
  at: number;
  ms: number;
  von: number;
  bis: number;
  gain: number;
}

interface Klang {
  toene: Ton[];
  rauschen?: Rauschen[];
  vibration?: number | number[];
}

export const NS_KLAENGE: Record<NsTon, Klang> = {
  tick: {
    toene: [{ freq: 880, at: 0, ms: 45, type: "triangle", gain: 0.03 }],
  },
  stahlriegel: {
    toene: [
      { freq: 147, at: 0, ms: 90, type: "sine", gain: 0.055 },
      { freq: 294, at: 0.075, ms: 160, type: "triangle", gain: 0.045 },
      { freq: 441, at: 0.09, ms: 120, type: "sine", gain: 0.02 },
    ],
    rauschen: [{ at: 0.06, ms: 70, von: 1400, bis: 300, gain: 0.03 }],
    vibration: [35, 40, 90],
  },
  subbassalarm: {
    toene: [
      { freq: 55, at: 0, ms: 420, type: "sine", gain: 0.065, bis: 46 },
      { freq: 82, at: 0.05, ms: 180, type: "sine", gain: 0.035 },
    ],
    vibration: [90, 60, 90, 60, 180],
  },
  lockdown: {
    toene: [
      { freq: 110, at: 0, ms: 140, type: "triangle", gain: 0.055 },
      { freq: 110, at: 0.17, ms: 140, type: "triangle", gain: 0.055 },
      { freq: 165, at: 0.34, ms: 220, type: "sine", gain: 0.04 },
    ],
    vibration: [60, 50, 60],
  },
  herzschlag: {
    toene: [
      { freq: 52, at: 0, ms: 70, type: "sine", gain: 0.05 },
      { freq: 48, at: 0.14, ms: 60, type: "sine", gain: 0.038 },
    ],
  },
  tresor_oeffnung: {
    toene: [
      { freq: 196, at: 0, ms: 150, type: "sine", gain: 0.05 },
      { freq: 262, at: 0.13, ms: 150, type: "sine", gain: 0.052 },
      { freq: 330, at: 0.26, ms: 150, type: "sine", gain: 0.052 },
      { freq: 392, at: 0.39, ms: 320, type: "sine", gain: 0.055 },
    ],
    rauschen: [{ at: 0.36, ms: 140, von: 500, bis: 2400, gain: 0.018 }],
    vibration: [40, 60, 140],
  },
  protokoll_klick: {
    toene: [{ freq: 520, at: 0, ms: 28, type: "triangle", gain: 0.022 }],
  },
  sieg: {
    toene: [
      { freq: 131, at: 0, ms: 180, type: "triangle", gain: 0.055 },
      { freq: 165, at: 0.17, ms: 180, type: "triangle", gain: 0.05 },
      { freq: 196, at: 0.34, ms: 300, type: "sine", gain: 0.05 },
    ],
    vibration: [80, 60, 160],
  },
  gesperrt: {
    toene: [
      { freq: 247, at: 0, ms: 110, type: "triangle", gain: 0.045 },
      { freq: 196, at: 0.11, ms: 160, type: "triangle", gain: 0.045 },
    ],
    vibration: [50, 60, 50],
  },
  beitritt: {
    toene: [{ freq: 392, at: 0, ms: 60, type: "sine", gain: 0.035 }],
  },
};

export const NS_STUMM_KEY = "nullstunde:stumm";
let ctx: AudioContext | null = null;
let stumm = false;
let geladen = false;

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function ladeStumm(): void {
  if (geladen || typeof window === "undefined") return;
  geladen = true;
  try {
    stumm = window.localStorage.getItem(NS_STUMM_KEY) === "1";
  } catch {
    stumm = false;
  }
}

export function nsStumm(): boolean {
  ladeStumm();
  return stumm;
}

export function setNsStumm(wert: boolean): void {
  geladen = true;
  stumm = wert;
  try {
    window.localStorage.setItem(NS_STUMM_KEY, wert ? "1" : "0");
  } catch {
    // Ohne Speicher gilt der Schalter trotzdem für diese Sitzung.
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

function vibriere(muster: number | number[]): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(muster);
  } catch {
    // Vibration ist ein Extra, kein Muss.
  }
}

/**
 * Spielt ein Signal (optional mit Vibration) – nur wenn nicht stumm.
 * `nurVibration` ist für den TV gedacht, der nicht vibriert.
 */
export function spieleNsTon(art: NsTon, optionen: { vibration?: boolean; leiser?: number } = {}): void {
  if (nsStumm()) return;
  const klang = NS_KLAENGE[art];
  if (optionen.vibration && klang.vibration !== undefined) vibriere(klang.vibration);
  if (!ctx) return;
  const leiser = optionen.leiser ?? 1;
  const start = ctx.currentTime + 0.01;
  for (const ton of klang.toene) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ton.type ?? "sine";
      osc.frequency.setValueAtTime(ton.freq, start + ton.at);
      if (ton.bis !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, ton.bis), start + ton.at + ton.ms / 1000);
      }
      const laut = (ton.gain ?? 0.04) * leiser;
      gain.gain.setValueAtTime(0.0001, start + ton.at);
      gain.gain.exponentialRampToValueAtTime(laut, start + ton.at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + ton.at + ton.ms / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + ton.at);
      osc.stop(start + ton.at + ton.ms / 1000 + 0.02);
    } catch {
      // Ein Ton darf nie das Spiel stören.
    }
  }
  for (const r of klang.rauschen ?? []) {
    try {
      const dauer = r.ms / 1000;
      const puffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dauer)), ctx.sampleRate);
      const daten = puffer.getChannelData(0);
      for (let i = 0; i < daten.length; i += 1) daten[i] = Math.random() * 2 - 1;
      const quelle = ctx.createBufferSource();
      quelle.buffer = puffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 0.8;
      filter.frequency.setValueAtTime(r.von, start + r.at);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, r.bis), start + r.at + dauer);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start + r.at);
      gain.gain.exponentialRampToValueAtTime(r.gain * leiser, start + r.at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + r.at + dauer);
      quelle.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      quelle.start(start + r.at);
      quelle.stop(start + r.at + dauer + 0.02);
    } catch {
      // Rauschen ist Beiwerk.
    }
  }
}

/** Nur für Tests: Zustand zurücksetzen. */
export function resetNullstundeAudioForTests(): void {
  ctx = null;
  stumm = false;
  geladen = false;
}
