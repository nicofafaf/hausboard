/**
 * Activity-Klang (Phase C): eigene WebAudio-Signale, keine Fremdaufnahmen,
 * CC0 1.0. Alle Töne werden nur nach einer echten Geste oder einem echten
 * Spielereignis erzeugt. Stumm-Schalter liegt lokal im Browser.
 */
export type ActivityTon =
  | "wurf"
  | "ticken"
  | "gong"
  | "richtig"
  | "verstoss"
  | "sieg";

const STUMM_KEY = "hausboard.activity.stumm";

export function activityTonStumm(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STUMM_KEY) === "1";
  } catch {
    return false;
  }
}

export function setActivityTonStumm(stumm: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STUMM_KEY, stumm ? "1" : "0");
  } catch {
    // Privater Modus: Einstellung gilt nur für diese Sitzung.
  }
}

type TonSpec = {
  freq: number;
  start: number;
  dauer: number;
  wellenform: OscillatorType;
  gain: number;
};

const TOENE: Record<ActivityTon, TonSpec[]> = {
  wurf: [{ freq: 220, start: 0, dauer: 0.07, wellenform: "triangle", gain: 0.045 }],
  ticken: [{ freq: 880, start: 0, dauer: 0.055, wellenform: "triangle", gain: 0.03 }],
  gong: [
    { freq: 196, start: 0, dauer: 0.35, wellenform: "sine", gain: 0.05 },
    { freq: 147, start: 0.02, dauer: 0.4, wellenform: "sine", gain: 0.035 },
  ],
  richtig: [
    { freq: 523, start: 0, dauer: 0.09, wellenform: "sine", gain: 0.045 },
    { freq: 659, start: 0.09, dauer: 0.12, wellenform: "sine", gain: 0.045 },
    { freq: 784, start: 0.2, dauer: 0.14, wellenform: "sine", gain: 0.045 },
  ],
  verstoss: [
    { freq: 196, start: 0, dauer: 0.12, wellenform: "triangle", gain: 0.04 },
    { freq: 147, start: 0.12, dauer: 0.18, wellenform: "triangle", gain: 0.04 },
  ],
  sieg: [
    { freq: 196, start: 0, dauer: 0.75, wellenform: "sine", gain: 0.022 },
    { freq: 523, start: 0, dauer: 0.13, wellenform: "sine", gain: 0.05 },
    { freq: 659, start: 0.13, dauer: 0.14, wellenform: "sine", gain: 0.05 },
    { freq: 784, start: 0.27, dauer: 0.16, wellenform: "sine", gain: 0.05 },
    { freq: 1047, start: 0.43, dauer: 0.2, wellenform: "sine", gain: 0.048 },
    { freq: 1319, start: 0.62, dauer: 0.26, wellenform: "sine", gain: 0.04 },
  ],
};

export function playActivityTon(ton: ActivityTon, stumm?: boolean): void {
  if (stumm === true || activityTonStumm()) return;
  if (typeof window === "undefined") return;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return;
  try {
    const ctx = new Ctor();
    const now = ctx.currentTime;
    for (const spec of TOENE[ton]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = spec.wellenform;
      osc.frequency.setValueAtTime(spec.freq, now + spec.start);
      gain.gain.setValueAtTime(0.0001, now + spec.start);
      gain.gain.exponentialRampToValueAtTime(spec.gain, now + spec.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + spec.start + spec.dauer);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + spec.start);
      osc.stop(now + spec.start + spec.dauer + 0.02);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 1600);
  } catch {
    // Audio ist Komfort, nie Voraussetzung.
  }
}
