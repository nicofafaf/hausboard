"use client";

/**
 * SCHWARZMARKT-Klang und Vibration: nur Web Audio, keine Dateien. Sinus,
 * Dreieck und gefiltertes Rauschen; jedes Signal endet vor 1 s, Gain höchstens
 * 0,065. Der Stumm-Schalter („Ton an“ / „Ton aus“) stellt Ton und Vibration
 * gemeinsam stumm und ist unabhängig von reduzierter Bewegung. Ohne echte Geste
 * bleibt der Audio-Kontext stumm. Am TV wird nie vibriert.
 */

export type SmTon =
  | "tick"
  | "koffer_aufschlag"
  | "schloss_klick"
  | "sub_bass_schuss"
  | "gold_regen"
  | "niete"
  | "auktions_hammer"
  | "geber_signal"
  | "wette_gewonnen"
  | "wette_verloren"
  | "zuschlag";

interface Ton {
  freq: number;
  at: number;
  ms: number;
  type?: OscillatorType;
  gain?: number;
  bis?: number;
}

interface Rauschen {
  at: number;
  ms: number;
  von: number;
  bis: number;
  gain: number;
  q?: number;
}

interface Klang {
  toene: Ton[];
  rauschen?: Rauschen[];
  vibration?: number | number[];
}

export const SM_KLAENGE: Record<SmTon, Klang> = {
  tick: {
    toene: [{ freq: 880, at: 0, ms: 45, type: "triangle", gain: 0.03 }],
  },
  koffer_aufschlag: {
    toene: [{ freq: 70, at: 0, ms: 220, type: "sine", gain: 0.065, bis: 52 }],
    rauschen: [{ at: 0, ms: 160, von: 900, bis: 180, gain: 0.035 }],
  },
  schloss_klick: {
    toene: [
      { freq: 620, at: 0, ms: 60, type: "triangle", gain: 0.045 },
      { freq: 930, at: 0.07, ms: 70, type: "triangle", gain: 0.035 },
    ],
    rauschen: [{ at: 0, ms: 40, von: 2400, bis: 1200, gain: 0.02 }],
  },
  sub_bass_schuss: {
    toene: [
      { freq: 48, at: 0, ms: 620, type: "sine", gain: 0.065, bis: 38 },
      { freq: 96, at: 0, ms: 140, type: "sawtooth", gain: 0.02, bis: 60 },
    ],
    rauschen: [{ at: 0, ms: 180, von: 500, bis: 120, gain: 0.03 }],
    vibration: [120, 60, 220],
  },
  gold_regen: {
    toene: [
      { freq: 392, at: 0, ms: 140, type: "sine", gain: 0.04 },
      { freq: 523, at: 0.1, ms: 140, type: "sine", gain: 0.042 },
      { freq: 659, at: 0.2, ms: 150, type: "sine", gain: 0.044 },
      { freq: 784, at: 0.3, ms: 160, type: "sine", gain: 0.046 },
      { freq: 988, at: 0.42, ms: 400, type: "sine", gain: 0.05 },
    ],
    rauschen: [{ at: 0.05, ms: 760, von: 2600, bis: 5200, gain: 0.014, q: 1.2 }],
    vibration: [40, 50, 40],
  },
  niete: {
    toene: [{ freq: 110, at: 0, ms: 280, type: "triangle", gain: 0.05, bis: 82 }],
    rauschen: [{ at: 0, ms: 220, von: 600, bis: 200, gain: 0.02 }],
    vibration: [50],
  },
  auktions_hammer: {
    toene: [
      { freq: 190, at: 0, ms: 110, type: "triangle", gain: 0.06, bis: 150 },
      { freq: 190, at: 0.2, ms: 140, type: "triangle", gain: 0.06, bis: 140 },
    ],
    rauschen: [
      { at: 0, ms: 60, von: 2000, bis: 900, gain: 0.025 },
      { at: 0.2, ms: 70, von: 2000, bis: 900, gain: 0.025 },
    ],
    vibration: [70, 40, 70],
  },
  zuschlag: {
    toene: [
      { freq: 294, at: 0, ms: 140, type: "triangle", gain: 0.05 },
      { freq: 440, at: 0.1, ms: 180, type: "sine", gain: 0.05 },
    ],
    vibration: [30, 50, 30],
  },
  geber_signal: {
    toene: [
      { freq: 330, at: 0, ms: 70, type: "triangle", gain: 0.035 },
      { freq: 330, at: 0.1, ms: 90, type: "triangle", gain: 0.03 },
    ],
    vibration: [30, 80, 30, 80],
  },
  wette_gewonnen: {
    toene: [
      { freq: 523, at: 0, ms: 110, type: "sine", gain: 0.045 },
      { freq: 784, at: 0.1, ms: 160, type: "sine", gain: 0.045 },
    ],
    vibration: [40, 40, 80],
  },
  wette_verloren: {
    toene: [
      { freq: 196, at: 0, ms: 120, type: "triangle", gain: 0.045 },
      { freq: 147, at: 0.11, ms: 150, type: "triangle", gain: 0.045 },
    ],
    vibration: [70],
  },
};

export const SM_STUMM_KEY = "schwarzmarkt:stumm";
let ctx: AudioContext | null = null;
let stumm = false;
let geladen = false;
let aktiv: { stop: () => void }[] = [];

type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function ladeStumm(): void {
  if (geladen || typeof window === "undefined") return;
  geladen = true;
  try {
    stumm = window.localStorage.getItem(SM_STUMM_KEY) === "1";
  } catch {
    stumm = false;
  }
}

export function smStumm(): boolean {
  ladeStumm();
  return stumm;
}

export function setSmStumm(wert: boolean): void {
  geladen = true;
  stumm = wert;
  try {
    window.localStorage.setItem(SM_STUMM_KEY, wert ? "1" : "0");
  } catch {
    // Ohne Speicher gilt der Schalter trotzdem für diese Sitzung.
  }
  if (wert) stoppeKlaenge();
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

/** Bricht alle laufenden Klänge ab (Musikstopp vor der Stille im Reveal). */
export function stoppeKlaenge(): void {
  const liste = aktiv;
  aktiv = [];
  for (const eintrag of liste) {
    try {
      eintrag.stop();
    } catch {
      // Schon beendet.
    }
  }
}

/**
 * Spielt ein Signal (optional mit Vibration) – nur wenn nicht stumm.
 * Am TV immer ohne `vibration`.
 */
export function spieleSmTon(art: SmTon, optionen: { vibration?: boolean; leiser?: number } = {}): void {
  if (smStumm()) return;
  const klang = SM_KLAENGE[art];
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
      aktiv.push({ stop: () => osc.stop() });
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
      filter.Q.value = r.q ?? 0.8;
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
      aktiv.push({ stop: () => quelle.stop() });
    } catch {
      // Rauschen ist Beiwerk.
    }
  }
  if (aktiv.length > 64) aktiv = aktiv.slice(-32);
}

/** Nur für Tests: Zustand zurücksetzen. */
export function resetSchwarzmarktAudioForTests(): void {
  ctx = null;
  stumm = false;
  geladen = false;
  aktiv = [];
}
