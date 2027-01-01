/**
 * Farbwerte der Figuren – ausschließlich aus der HausBoard-Palette und
 * verwandten Naturtönen. Kein Neon, kein Blau; Gelb #e8c34a bleibt für
 * Überfälliges reserviert.
 */

export interface Farbwahl {
  id: string;
  label: string;
  farbe: string;
}

export const HAARFARBEN: readonly Farbwahl[] = [
  { id: "schwarz", label: "Schwarz", farbe: "#1c1a18" },
  { id: "braun", label: "Braun", farbe: "#5a3d2b" },
  { id: "blond", label: "Blond", farbe: "#c9a227" },
  { id: "rot", label: "Rot", farbe: "#9c4a2f" },
  { id: "grau", label: "Grau", farbe: "#9aa3ad" },
  { id: "weiss", label: "Weiß", farbe: "#f2efe9" },
] as const;

export const KLEIDUNGSFARBEN: readonly Farbwahl[] = [
  { id: "messing", label: "Messing", farbe: "#c9a227" },
  { id: "licht", label: "Licht", farbe: "#f2efe9" },
  { id: "grau", label: "Grau", farbe: "#9aa3ad" },
  { id: "holz", label: "Holz", farbe: "#7a5a3a" },
  { id: "rost", label: "Rost", farbe: "#a2453f" },
  { id: "salbei", label: "Salbei", farbe: "#6f7a5a" },
  { id: "nacht", label: "Nacht", farbe: "#2b3036" },
] as const;

export const HOSENFARBEN: readonly Farbwahl[] = [
  { id: "dunkel", label: "Dunkel", farbe: "#22262b" },
  { id: "grau", label: "Grau", farbe: "#6f7780" },
  { id: "holz", label: "Holz", farbe: "#6b4c33" },
  { id: "hell", label: "Hell", farbe: "#c8bda9" },
] as const;

export const SCHUHFARBEN: readonly Farbwahl[] = [
  { id: "dunkel", label: "Dunkel", farbe: "#1c1a18" },
  { id: "hell", label: "Hell", farbe: "#ddd5c6" },
  { id: "holz", label: "Holz", farbe: "#6b4c33" },
  { id: "salbei", label: "Salbei", farbe: "#6f7a5a" },
] as const;

export const MUSTER: readonly { id: string; label: string }[] = [
  { id: "uni", label: "Einfarbig" },
  { id: "streifen", label: "Streifen" },
  { id: "punkte", label: "Punkte" },
  { id: "karo", label: "Karo" },
] as const;

/** Fünf Hauttöne von hell (-1) bis dunkel (+1), dazwischen wird gemischt. */
export const HAUT_VERLAUF: readonly string[] = [
  "#f2d9c2",
  "#e6bf9f",
  "#c99b75",
  "#9a6f4f",
  "#6f4d38",
] as const;

function finde(liste: readonly Farbwahl[], id: string, fallback: string): string {
  return liste.find((entry) => entry.id === id)?.farbe ?? fallback;
}

export function haarfarbe(id: string): string {
  return finde(HAARFARBEN, id, HAARFARBEN[1]!.farbe);
}

export function kleidungsfarbe(id: string): string {
  return finde(KLEIDUNGSFARBEN, id, KLEIDUNGSFARBEN[0]!.farbe);
}

export function hosenfarbe(id: string): string {
  return finde(HOSENFARBEN, id, HOSENFARBEN[0]!.farbe);
}

export function schuhfarbe(id: string): string {
  return finde(SCHUHFARBEN, id, SCHUHFARBEN[0]!.farbe);
}

function hexZuRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function rgbZuHex(r: number, g: number, b: number): string {
  const teil = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0");
  return `#${teil(r)}${teil(g)}${teil(b)}`;
}

/** Hautton-Regler (-1..1) auf einer Farbe zwischen den fünf Stufen. */
export function hautfarbenVerlauf(hautton: number): string {
  const t = Math.max(0, Math.min(1, (hautton + 1) / 2));
  const pos = t * (HAUT_VERLAUF.length - 1);
  const index = Math.min(HAUT_VERLAUF.length - 2, Math.floor(pos));
  const mix = pos - index;
  const a = hexZuRgb(HAUT_VERLAUF[index]!);
  const b = hexZuRgb(HAUT_VERLAUF[index + 1]!);
  return rgbZuHex(
    a[0] + (b[0] - a[0]) * mix,
    a[1] + (b[1] - a[1]) * mix,
    a[2] + (b[2] - a[2]) * mix,
  );
}

/** Nächster Haarfarb-Eintrag zu einem gemessenen RGB-Wert (für den Foto-Vorschlag). */
export function naechsteHaarfarbe(r: number, g: number, b: number): string {
  let bestId = HAARFARBEN[1]!.id;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const entry of HAARFARBEN) {
    const [rr, gg, bb] = hexZuRgb(entry.farbe);
    const dist = (rr - r) ** 2 + (gg - g) ** 2 + (bb - b) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      bestId = entry.id;
    }
  }
  return bestId;
}
