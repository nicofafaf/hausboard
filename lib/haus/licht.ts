/**
 * Runde 45: Eine feste Lichtsetzung, feste Materialien und die drei Figuren
 * für alle 3D-Ansichten (Start, /haus/3d, TV-Haus, TV-Bühne).
 *
 * Alle Farben entstehen aus den vier Palettenfarben (#0b0d10, #c9a227,
 * #f2efe9, #9aa3ad): gemischt, nie reines Weiß oder reines Schwarz.
 * Glänzend sind nur Fensterglas und Messinggriffe.
 */
import { HAUS3D_PALETTE } from "../haus3d/model";

export const HAUS_PALETTE = HAUS3D_PALETTE;

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

export function rgbToHex([r, g, b]: Rgb): string {
  const part = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

/** Zwei Palettenfarben mischen; t = 0 ergibt a, t = 1 ergibt b. */
export function palettenMischung(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex([
    ca[0] + (cb[0] - ca[0]) * t,
    ca[1] + (cb[1] - ca[1]) * t,
    ca[2] + (cb[2] - ca[2]) * t,
  ]);
}

export function hexToNumber(hex: string): number {
  return parseInt(hex.replace("#", ""), 16);
}

/* ---------- Licht: warmes Abendfenster, kühle schwache Füllung ---------- */

export interface HausLichtDef {
  id: string;
  /** Hauptlicht: warm, von schräg oben wie ein Fenster am Abend. */
  key: { color: string; intensity: number; position: [number, number, number] };
  /** Füllung: kühl (Palettengrau), schwach, von der Gegenseite. */
  fill: { color: string; intensity: number; position: [number, number, number] };
  /** Himmel/Erde: warm oben, Grundton unten. */
  hemi: { sky: string; ground: string; intensity: number };
  /** Weiches Grundlicht, damit Schatten nicht schwarz zulaufen. */
  ambient: { color: string; intensity: number };
  /** Schatten: kurz und weich. */
  shadow: { mapSize: number; radius: number; bias: number; extent: number };
  /** Warmes Licht aus den Fenstern (Leuchten nach außen). */
  windowGlow: { color: string; intensity: number };
}

export const HAUS_LICHT: HausLichtDef = {
  id: "abendfenster-v1",
  key: {
    color: palettenMischung(HAUS_PALETTE.licht, HAUS_PALETTE.messing, 0.32),
    intensity: 1.5,
    position: [6, 9, 5],
  },
  fill: {
    color: palettenMischung(HAUS_PALETTE.grau, HAUS_PALETTE.messing, 0.25),
    intensity: 0.32,
    position: [-6, 5, -5],
  },
  hemi: {
    sky: palettenMischung(HAUS_PALETTE.licht, HAUS_PALETTE.messing, 0.18),
    ground: HAUS_PALETTE.grund,
    intensity: 0.36,
  },
  ambient: {
    color: palettenMischung(HAUS_PALETTE.licht, HAUS_PALETTE.grau, 0.4),
    intensity: 0.3,
  },
  shadow: { mapSize: 512, radius: 3, bias: -0.0006, extent: 9 },
  windowGlow: {
    color: palettenMischung(HAUS_PALETTE.messing, HAUS_PALETTE.licht, 0.35),
    intensity: 0.62,
  },
};

/** Stabile Signatur aller Lichtwerte: alle Ansichten tragen dieselbe. */
export function lichtSignatur(): string {
  return JSON.stringify(HAUS_LICHT);
}

/* ---------- Materialien je Bauteil -------------------------------------- */

export type Bauteil = "boden" | "waende" | "dach" | "fenster" | "tueren" | "treppe" | "moebel" | "griff";

export interface HausMaterialDef {
  bauteil: Bauteil;
  label: string;
  color: string;
  roughness: number;
  metalness: number;
  emissive?: string;
  emissiveIntensity?: number;
}

const G = HAUS_PALETTE.grund;
const M = HAUS_PALETTE.messing;
const L = HAUS_PALETTE.licht;
const S = HAUS_PALETTE.grau;

export const HAUS_MATERIALIEN: Record<Bauteil, HausMaterialDef> = {
  boden: {
    bauteil: "boden",
    label: "Boden",
    color: palettenMischung(M, G, 0.62),
    roughness: 0.92,
    metalness: 0,
  },
  waende: {
    bauteil: "waende",
    label: "Wände",
    color: palettenMischung(L, G, 0.7),
    roughness: 0.88,
    metalness: 0,
  },
  dach: {
    bauteil: "dach",
    label: "Dach",
    color: palettenMischung(S, G, 0.64),
    roughness: 0.82,
    metalness: 0,
  },
  fenster: {
    bauteil: "fenster",
    label: "Fenster",
    color: palettenMischung(M, L, 0.42),
    roughness: 0.2,
    metalness: 0.35,
    emissive: HAUS_LICHT.windowGlow.color,
    emissiveIntensity: HAUS_LICHT.windowGlow.intensity,
  },
  tueren: {
    bauteil: "tueren",
    label: "Türen",
    color: palettenMischung(M, G, 0.5),
    roughness: 0.76,
    metalness: 0,
  },
  treppe: {
    bauteil: "treppe",
    label: "Treppe",
    color: palettenMischung(M, G, 0.56),
    roughness: 0.8,
    metalness: 0,
  },
  moebel: {
    bauteil: "moebel",
    label: "Möbel",
    color: palettenMischung(M, G, 0.44),
    roughness: 0.84,
    metalness: 0,
  },
  griff: {
    bauteil: "griff",
    label: "Messinggriff",
    color: M,
    roughness: 0.28,
    metalness: 0.85,
  },
};

export const HAUS_BAUTEILE: Bauteil[] = ["boden", "waende", "dach", "fenster", "tueren", "treppe", "moebel", "griff"];

/* ---------- Die drei Haushaltsmitglieder -------------------------------- */

export type FigurDetail = "brille" | "haarband" | "kopfhoerer";

export interface HausFigurDef {
  id: string;
  name: string;
  /** Eigene Farbe aus der Palette. */
  color: string;
  /** Eigenes kleines Detail. */
  detail: FigurDetail;
  /** Silhouette: Breite und Größe unterscheiden sich sichtbar. */
  build: number;
  height: number;
  /** Steht je Ebene in diesem Raum. */
  rooms: Record<string, string>;
  /** Lage im Raum, 0..1. */
  u: number;
  v: number;
  phase: number;
}

export const HAUS_FIGUREN: HausFigurDef[] = [
  {
    id: "nico",
    name: "Nico",
    color: M,
    detail: "brille",
    build: 1.08,
    height: 0.94,
    rooms: { "1": "wohnzimmer", "2": "schlafzimmer_sn", "3": "zimmer_lukas", "0": "hobbyraum" },
    u: 0.34,
    v: 0.6,
    phase: 0,
  },
  {
    id: "selina",
    name: "Selina",
    color: L,
    detail: "haarband",
    build: 0.9,
    height: 0.86,
    rooms: { "1": "kueche", "2": "schlafzimmer_sn", "3": "zimmer_lukas", "0": "hobbyraum" },
    u: 0.66,
    v: 0.52,
    phase: 1.7,
  },
  {
    id: "lukas",
    name: "Lukas",
    color: S,
    detail: "kopfhoerer",
    build: 0.98,
    height: 0.98,
    rooms: { "1": "garten", "2": "schlafzimmer_sn", "3": "zimmer_lukas", "0": "hobbyraum" },
    u: 0.5,
    v: 0.44,
    phase: 3.1,
  },
];

export function figurenSignatur(): string {
  return HAUS_FIGUREN.map((f) => `${f.id}:${f.color}:${f.detail}:${f.build}:${f.height}`).join("|");
}

export function materialienSignatur(): string {
  return HAUS_BAUTEILE.map((key) => {
    const m = HAUS_MATERIALIEN[key];
    return `${m.bauteil}:${m.color}:${m.roughness}:${m.metalness}`;
  }).join("|");
}

/** Kontrast (WCAG) zweier Hex-Farben. */
export function kontrastVerhaeltnis(a: string, b: string): number {
  const lum = (hex: string) => {
    const parts = hexToRgb(hex).map((v) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  };
  const la = lum(a);
  const lb = lum(b);
  return Number(((Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)).toFixed(2));
}
