/**
 * Welle W4: Tageslicht-Stimmung für das 3D-Haus am TV.
 *
 * Reine Rechnung ohne three.js: aus der Uhrzeit (Minuten seit Mitternacht,
 * Europe/Berlin) entsteht ein weiches Licht: morgens freundlich, tagsüber
 * hell, abends warm, nachts gedämpft. Alle Farben entstehen nur aus den vier
 * Palettenfarben (#0b0d10, #c9a227, #f2efe9, #9aa3ad) – kein Blau, kein Neon.
 * Die Werte laufen zwischen festen Stützstellen stetig, damit der Übergang
 * ruhig ist und nie springt.
 */
import { palettenMischung } from "../haus/licht";

export type TagesPhase = "morgen" | "tag" | "abend" | "nacht";

export interface HausTagesLicht {
  phase: TagesPhase;
  /** Kurzer deutscher Name der Phase (nur für Prüfung und Beschriftung). */
  label: string;
  keyColor: string;
  keyIntensity: number;
  fillColor: string;
  fillIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  ambientColor: string;
  ambientIntensity: number;
  /** Warmes Fensterlicht (0 = aus, 1 = voll). */
  windowGlow: number;
  /** Ruhiger Schleier über der Szene (Farbe und Deckung 0 … 1). */
  schleier: string;
  schleierDeckung: number;
  /** Helligkeit und Sättigung des Bildes (1 = neutral). */
  helligkeit: number;
  saettigung: number;
  /** Dauer des ruhigen Übergangs in Millisekunden. */
  uebergangMs: number;
}

export const TAGES_LICHT_UEBERGANG_MS = 1800;

const PHASE_LABEL: Record<TagesPhase, string> = {
  morgen: "Morgen",
  tag: "Tag",
  abend: "Abend",
  nacht: "Nacht",
};

/** Minuten seit Mitternacht auf 0 … 1439 begrenzen. */
export function minuteImTag(minuteOfDay: number): number {
  if (!Number.isFinite(minuteOfDay)) return 0;
  return ((Math.round(minuteOfDay) % 1440) + 1440) % 1440;
}

/** Tageszeit aus der Uhrzeit: 5–8 Morgen, 8–17 Tag, 17–21 Abend, sonst Nacht. */
export function tagesPhase(minuteOfDay: number): TagesPhase {
  const hour = minuteImTag(minuteOfDay) / 60;
  if (hour >= 5 && hour < 8) return "morgen";
  if (hour >= 8 && hour < 17) return "tag";
  if (hour >= 17 && hour < 21) return "abend";
  return "nacht";
}

/** Aktuelle Minuten seit Mitternacht in Europe/Berlin (rein, testbar). */
export function berlinerMinute(now: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
    const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
    const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
    return minuteImTag(hour * 60 + minute);
  } catch {
    return minuteImTag(now.getHours() * 60 + now.getMinutes());
  }
}

interface Stuetzstelle {
  minute: number;
  keyWarm: number;
  keyIntensity: number;
  fillIntensity: number;
  hemiIntensity: number;
  ambientIntensity: number;
  windowGlow: number;
  schleierDeckung: number;
  helligkeit: number;
  saettigung: number;
}

const G = "#0b0d10";
const M = "#c9a227";
const L = "#f2efe9";

/**
 * Stützstellen über den Tag. Morgens und abends mischt das Schlüssellicht
 * warmes Messing dazu, tagsüber steht warmes Licht vorn, nachts ist alles
 * gedämpft und die Fenster leuchten warm.
 */
const STUETZEN: readonly Stuetzstelle[] = [
  { minute: 0, keyWarm: 0.34, keyIntensity: 0.62, fillIntensity: 0.16, hemiIntensity: 0.18, ambientIntensity: 0.14, windowGlow: 0.9, schleierDeckung: 0.44, helligkeit: 0.82, saettigung: 0.86 },
  { minute: 300, keyWarm: 0.34, keyIntensity: 0.62, fillIntensity: 0.16, hemiIntensity: 0.18, ambientIntensity: 0.14, windowGlow: 0.9, schleierDeckung: 0.44, helligkeit: 0.82, saettigung: 0.86 },
  { minute: 450, keyWarm: 0.44, keyIntensity: 1.28, fillIntensity: 0.26, hemiIntensity: 0.32, ambientIntensity: 0.26, windowGlow: 0.45, schleierDeckung: 0.1, helligkeit: 0.98, saettigung: 0.98 },
  { minute: 720, keyWarm: 0.22, keyIntensity: 1.7, fillIntensity: 0.36, hemiIntensity: 0.44, ambientIntensity: 0.34, windowGlow: 0.16, schleierDeckung: 0.02, helligkeit: 1.04, saettigung: 1 },
  { minute: 1020, keyWarm: 0.3, keyIntensity: 1.6, fillIntensity: 0.32, hemiIntensity: 0.4, ambientIntensity: 0.3, windowGlow: 0.3, schleierDeckung: 0.04, helligkeit: 1.02, saettigung: 1 },
  { minute: 1170, keyWarm: 0.52, keyIntensity: 1.42, fillIntensity: 0.28, hemiIntensity: 0.34, ambientIntensity: 0.28, windowGlow: 0.78, schleierDeckung: 0.16, helligkeit: 0.96, saettigung: 0.98 },
  { minute: 1320, keyWarm: 0.34, keyIntensity: 0.62, fillIntensity: 0.16, hemiIntensity: 0.18, ambientIntensity: 0.14, windowGlow: 0.9, schleierDeckung: 0.44, helligkeit: 0.82, saettigung: 0.86 },
  { minute: 1440, keyWarm: 0.34, keyIntensity: 0.62, fillIntensity: 0.16, hemiIntensity: 0.18, ambientIntensity: 0.14, windowGlow: 0.9, schleierDeckung: 0.44, helligkeit: 0.82, saettigung: 0.86 },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function runde(value: number, stellen = 4): number {
  const f = 10 ** stellen;
  return Math.round(value * f) / f;
}

/** Lichtwerte für eine Uhrzeit (Minuten seit Mitternacht, 0 … 1439). */
export function hausTagesLicht(minuteOfDay: number): HausTagesLicht {
  const minute = minuteImTag(minuteOfDay);
  let a = STUETZEN[0];
  let b = STUETZEN[STUETZEN.length - 1];
  for (let i = 0; i < STUETZEN.length - 1; i += 1) {
    if (minute >= STUETZEN[i].minute && minute <= STUETZEN[i + 1].minute) {
      a = STUETZEN[i];
      b = STUETZEN[i + 1];
      break;
    }
  }
  const spanne = Math.max(1, b.minute - a.minute);
  const t = Math.min(1, Math.max(0, (minute - a.minute) / spanne));
  const keyWarm = lerp(a.keyWarm, b.keyWarm, t);
  const phase = tagesPhase(minute);
  return {
    phase,
    label: PHASE_LABEL[phase],
    keyColor: palettenMischung(L, M, keyWarm),
    keyIntensity: runde(lerp(a.keyIntensity, b.keyIntensity, t), 3),
    fillColor: palettenMischung("#9aa3ad", M, 0.25),
    fillIntensity: runde(lerp(a.fillIntensity, b.fillIntensity, t), 3),
    hemiSky: palettenMischung(L, M, 0.18 + keyWarm * 0.3),
    hemiGround: G,
    hemiIntensity: runde(lerp(a.hemiIntensity, b.hemiIntensity, t), 3),
    ambientColor: palettenMischung(L, "#9aa3ad", 0.4),
    ambientIntensity: runde(lerp(a.ambientIntensity, b.ambientIntensity, t), 3),
    windowGlow: runde(lerp(a.windowGlow, b.windowGlow, t), 3),
    schleier: phase === "abend" ? M : G,
    schleierDeckung: runde(lerp(a.schleierDeckung, b.schleierDeckung, t), 3),
    helligkeit: runde(lerp(a.helligkeit, b.helligkeit, t), 3),
    saettigung: runde(lerp(a.saettigung, b.saettigung, t), 3),
    uebergangMs: TAGES_LICHT_UEBERGANG_MS,
  };
}
