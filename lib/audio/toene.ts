/**
 * Runde 47 – HausBoard Klang-Satz.
 *
 * Alle Töne werden zur Laufzeit mit Web Audio erzeugt: Oszillator, kurze
 * Hüllkurve, bei Bedarf ein gefilterter Rauschimpuls. Keine Dateien, keine
 * Fremdquellen, keine Musik. Jeder Ton ist höchstens 400 ms lang, leise
 * (Gain ≤ 0,055) und dunkel-warm abgestimmt: Sinus und Dreieck, keine
 * schrillen Rechtecke. Der Schalter „Töne“ liegt in localStorage
 * (`hb:audio:an`, Standard an) und ist unabhängig von prefers-reduced-motion.
 */

export type HausTon =
  | "aufgabe"
  | "punkte"
  | "kiste"
  | "fehler"
  | "spielerwechsel"
  | "rundeStart"
  | "rundeEnde"
  | "aufdecken"
  | "intro"
  | "richtig"
  | "falsch"
  | "ticken"
  | "sieg";

export interface HausNote {
  freq: number;
  at: number;
  ms: number;
}

export interface HausNoise {
  at: number;
  ms: number;
  from: number;
  to: number;
  gain: number;
}

export interface HausTonSpec {
  label: string;
  type: OscillatorType;
  gain: number;
  notes: HausNote[];
  noise?: HausNoise;
}

export const HAUS_TOENE: Record<HausTon, HausTonSpec> = {
  // Handy
  aufgabe: {
    label: "Aufgabe abgehakt",
    type: "sine",
    gain: 0.045,
    notes: [
      { freq: 523, at: 0, ms: 110 },
      { freq: 659, at: 0.1, ms: 130 },
    ],
  },
  punkte: {
    label: "Taler und Punkte gutgeschrieben",
    type: "sine",
    gain: 0.042,
    notes: [
      { freq: 784, at: 0, ms: 90 },
      { freq: 988, at: 0.08, ms: 120 },
      { freq: 1175, at: 0.16, ms: 110 },
    ],
  },
  kiste: {
    label: "Kiste geöffnet",
    type: "triangle",
    gain: 0.045,
    notes: [
      { freq: 196, at: 0, ms: 120 },
      { freq: 294, at: 0.09, ms: 140 },
      { freq: 392, at: 0.19, ms: 160 },
    ],
    noise: { at: 0.03, ms: 130, from: 900, to: 320, gain: 0.024 },
  },
  fehler: {
    label: "Fehler oder Warnung",
    type: "triangle",
    gain: 0.04,
    notes: [
      { freq: 220, at: 0, ms: 150 },
      { freq: 185, at: 0.14, ms: 180 },
    ],
  },
  // TV
  spielerwechsel: {
    label: "Spielerwechsel",
    type: "sine",
    gain: 0.035,
    notes: [
      { freq: 440, at: 0, ms: 100 },
      { freq: 554, at: 0.1, ms: 120 },
    ],
  },
  rundeStart: {
    label: "Runde startet",
    type: "triangle",
    gain: 0.045,
    notes: [
      { freq: 330, at: 0, ms: 90 },
      { freq: 440, at: 0.09, ms: 110 },
      { freq: 550, at: 0.19, ms: 150 },
    ],
  },
  rundeEnde: {
    label: "Runde endet",
    type: "sine",
    gain: 0.04,
    notes: [
      { freq: 660, at: 0, ms: 120 },
      { freq: 495, at: 0.11, ms: 150 },
      { freq: 392, at: 0.24, ms: 150 },
    ],
  },
  aufdecken: {
    label: "Kiste oder Pack aufgedeckt",
    type: "triangle",
    gain: 0.04,
    notes: [
      { freq: 262, at: 0, ms: 90 },
      { freq: 523, at: 0.08, ms: 180 },
    ],
    noise: { at: 0, ms: 180, from: 2400, to: 700, gain: 0.022 },
  },
  intro: {
    label: "HausBoard-Intro beim Start",
    type: "sine",
    gain: 0.042,
    notes: [
      { freq: 262, at: 0, ms: 160 },
      { freq: 392, at: 0.14, ms: 180 },
      { freq: 523, at: 0.25, ms: 140 },
    ],
  },
  // FamilieParty
  richtig: {
    label: "Richtig im Minispiel",
    type: "sine",
    gain: 0.045,
    notes: [
      { freq: 659, at: 0, ms: 90 },
      { freq: 880, at: 0.08, ms: 140 },
    ],
  },
  falsch: {
    label: "Falsch im Minispiel",
    type: "triangle",
    gain: 0.04,
    notes: [
      { freq: 277, at: 0, ms: 130 },
      { freq: 208, at: 0.12, ms: 170 },
    ],
  },
  ticken: {
    label: "Countdown-Ticken",
    type: "triangle",
    gain: 0.032,
    notes: [{ freq: 880, at: 0, ms: 60 }],
  },
  sieg: {
    label: "Sieg",
    type: "sine",
    gain: 0.05,
    notes: [
      { freq: 523, at: 0, ms: 110 },
      { freq: 659, at: 0.09, ms: 120 },
      { freq: 784, at: 0.19, ms: 150 },
      { freq: 1047, at: 0.3, ms: 100 },
    ],
  },
};

export const HAUS_TON_NAMEN = Object.keys(HAUS_TOENE) as HausTon[];

const STORAGE_KEY = "hb:audio:an";
const MIN_ABSTAND_MS = 120;

type AudioCtor = typeof AudioContext;
interface AudioLogEintrag {
  ton: HausTon;
  freq: number;
  ms: number;
  at: number;
  noise: boolean;
}

let context: AudioContext | null = null;
let unlocked = false;
let armed = false;
let an = true;
let introOffen = false;
const zuhoerer = new Set<(wert: boolean) => void>();
const letzteZeit = new Map<HausTon, number>();
const protokoll: AudioLogEintrag[] = [];

function audioClass(): AudioCtor | null {
  if (typeof window === "undefined") return null;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext ??
    null
  );
}

function fenster() {
  return typeof window === "undefined" ? null : (window as unknown as Record<string, unknown>);
}

function sichereKontext(): AudioContext | null {
  const Ctx = audioClass();
  if (!Ctx) return null;
  try {
    context ??= new Ctx();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

function merkeOeffentlich(): void {
  const w = fenster();
  if (!w) return;
  w.__hausAudioLog = protokoll;
  w.__hausAudio = {
    liste: HAUS_TON_NAMEN,
    specs: HAUS_TOENE,
    spiele: (name: HausTon, optionen?: { volume?: number; forceUnlock?: boolean }) =>
      spieleHausTon(name, optionen),
    istAn: () => an,
    setzeAn: (wert: boolean) => setzeTonAn(wert),
    istBereit: () => unlocked,
  };
}

function ladeWahl(): void {
  if (typeof window === "undefined") return;
  try {
    const roh = window.localStorage.getItem(STORAGE_KEY);
    if (roh === "aus") an = false;
    else if (roh === "an") an = true;
  } catch {
    // Privater Modus: Standard an gilt für diese Sitzung.
  }
}

/** Öffentlicher Schalter: speichert die Wahl und informiert alle Hooks. */
export function setzeTonAn(wert: boolean): void {
  an = Boolean(wert);
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, an ? "an" : "aus");
    } catch {
      // Kein Speicher: gilt für diese Sitzung.
    }
  }
  if (!an) introOffen = false;
  for (const cb of zuhoerer) cb(an);
  merkeOeffentlich();
}

export function istTonAn(): boolean {
  if (typeof window !== "undefined") {
    ladeWahl();
    merkeOeffentlich();
  }
  return an;
}

export function hoereTon(cb: (wert: boolean) => void): () => void {
  zuhoerer.add(cb);
  return () => zuhoerer.delete(cb);
}

export function istAudioBereit(): boolean {
  return unlocked;
}

function oeffneNachGeste(): void {
  unlocked = true;
  sichereKontext();
  merkeOeffentlich();
  if (introOffen && an) {
    introOffen = false;
    spieleHausTon("intro");
  }
}

/** Entsperrt Audio bei der ersten echten Geste; nie ein Blocker. */
export function armHausAudio(): void {
  if (typeof window === "undefined") return;
  ladeWahl();
  merkeOeffentlich();
  if (armed) return;
  armed = true;
  window.addEventListener("pointerdown", oeffneNachGeste, { once: true, passive: true });
  window.addEventListener("touchstart", oeffneNachGeste, { once: true, passive: true });
  window.addEventListener("keydown", oeffneNachGeste, { once: true });
}

export function spieleHausTon(
  name: HausTon,
  optionen: { volume?: number; forceUnlock?: boolean } = {},
): boolean {
  if (typeof window === "undefined") return false;
  const spec = HAUS_TOENE[name];
  if (!spec) return false;
  ladeWahl();
  if (optionen.forceUnlock) unlocked = true;
  if (!an) return false;
  if (!unlocked) {
    if (name === "intro") introOffen = true;
    return false;
  }
  const jetzt = performance.now();
  const vorher = letzteZeit.get(name);
  if (vorher !== undefined && jetzt - vorher < MIN_ABSTAND_MS) return false;
  letzteZeit.set(name, jetzt);
  const ctx = sichereKontext();
  const factor = Math.min(1, Math.max(0, Number.isFinite(optionen.volume ?? 1) ? (optionen.volume ?? 1) : 1));
  const start = ctx ? ctx.currentTime + 0.01 : 0;

  if (ctx) {
    try {
      for (const note of spec.notes) {
        const at = start + note.at;
        const end = at + note.ms / 1000;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = spec.type;
        oscillator.frequency.setValueAtTime(note.freq, at);
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, spec.gain * factor), at + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(gain).connect(ctx.destination);
        oscillator.start(at);
        oscillator.stop(end + 0.012);
      }
      if (spec.noise) {
        const dauer = spec.noise.ms / 1000;
        const puffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dauer)), ctx.sampleRate);
        const daten = puffer.getChannelData(0);
        let saat = 12345;
        for (let i = 0; i < daten.length; i += 1) {
          saat = (saat * 1103515245 + 12345) & 0x7fffffff;
          daten[i] = (saat / 0x3fffffff - 1) * Math.min(1, i / 40) * Math.min(1, (daten.length - i) / 80);
        }
        const quelle = ctx.createBufferSource();
        quelle.buffer = puffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.Q.value = 0.8;
        const at = start + spec.noise.at;
        filter.frequency.setValueAtTime(spec.noise.from, at);
        filter.frequency.exponentialRampToValueAtTime(Math.max(40, spec.noise.to), at + dauer);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, spec.noise.gain * factor), at + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + dauer);
        quelle.connect(filter).connect(gain).connect(ctx.destination);
        quelle.start(at);
        quelle.stop(at + dauer + 0.01);
      }
    } catch {
      // Kein Audio in diesem Browser: die Aktion läuft weiter.
    }
  }

  for (const note of spec.notes) {
    protokoll.push({ ton: name, freq: note.freq, ms: note.ms, at: Math.round(note.at * 1000), noise: false });
  }
  if (spec.noise) {
    protokoll.push({ ton: name, freq: 0, ms: spec.noise.ms, at: Math.round(spec.noise.at * 1000), noise: true });
  }
  if (protokoll.length > 500) protokoll.splice(0, protokoll.length - 500);
  merkeOeffentlich();
  return true;
}

/** Gesamtdauer eines Tons in Millisekunden (letzte Note inklusive). */
export function tonDauerMs(spec: HausTonSpec): number {
  return Math.max(
    0,
    ...spec.notes.map((n) => Math.round(n.at * 1000) + n.ms),
    spec.noise ? Math.round(spec.noise.at * 1000) + spec.noise.ms : 0,
  );
}

if (typeof window !== "undefined") {
  ladeWahl();
  merkeOeffentlich();
}
