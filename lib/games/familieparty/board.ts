import type { FamiliePartyKey } from "../types";

/**
 * Die Stadtkarte ist fest: 20 Felder in fünf Vierteln, keine Zufallskarte.
 * Die Reihenfolge im Array ist der Hauptweg von der Altstadt bis zur Schleuse.
 */
export type CityFieldKind = "normal" | "event" | "key" | "encounter" | "shop" | "sluice";

export type CityQuarterId = "neckarsulm" | "neckar" | "heilbronn" | "bildung" | "boeckingen";

export interface CityQuarter {
  id: CityQuarterId;
  name: string;
  short: string;
}

export interface CityField {
  id: string;
  index: number;
  name: string;
  quarter: CityQuarterId;
  kind: CityFieldKind;
  /** Nur bei kind "key" gesetzt. */
  key?: FamiliePartyKey;
  text: string;
}

export interface CityShortcut {
  from: string;
  to: string;
  label: string;
}

export interface CityPath {
  from: string;
  to: string;
  kind: "main" | "shortcut";
  label?: string;
}

export const CITY_QUARTERS: readonly CityQuarter[] = [
  { id: "neckarsulm", name: "Neckarsulm", short: "NSU" },
  { id: "neckar", name: "Neckar & Schleuse", short: "Neckar" },
  { id: "heilbronn", name: "Heilbronn Mitte", short: "Mitte" },
  { id: "bildung", name: "Bildung", short: "Bildung" },
  { id: "boeckingen", name: "Böckingen & draußen", short: "Böckingen" },
];

export const CITY_FIELDS: readonly CityField[] = [
  {
    id: "altstadt",
    index: 0,
    name: "Neckarsulm Altstadt",
    quarter: "neckarsulm",
    kind: "normal",
    text: "Start an der Altstadt. Von hier führt der Weg durch Neckarsulm und weiter an den Neckar.",
  },
  {
    id: "museum",
    index: 1,
    name: "Zweirad- und NSU-Museum",
    quarter: "neckarsulm",
    kind: "key",
    key: "haus",
    text: "Zwischen alten Motorrädern findest du einen Hausschlüssel.",
  },
  {
    id: "audi",
    index: 2,
    name: "Audi Forum",
    quarter: "neckarsulm",
    kind: "event",
    text: "Vor dem Audi Forum wartet eine kleine Aufgabe aus dem Abendprogramm.",
  },
  {
    id: "stadtkirche",
    index: 3,
    name: "Stadtkirche",
    quarter: "neckarsulm",
    kind: "key",
    key: "golden",
    text: "In der Stadtkirche glänzt ein goldener Schlüssel im Licht.",
  },
  {
    id: "neckarsteg",
    index: 4,
    name: "Neckarsteg",
    quarter: "neckar",
    kind: "normal",
    text: "Der Steg führt über den Neckar. Wer hier landet, nimmt die feste Abkürzung zum Hauptbahnhof.",
  },
  {
    id: "hafen",
    index: 5,
    name: "Hafen",
    quarter: "neckar",
    kind: "shop",
    text: "Am Hafen gibt es später Taler und Ausrüstung. In Phase 1 ist der Shop nur ein Stopp.",
  },
  {
    id: "radweg",
    index: 6,
    name: "Radweg am Kanal",
    quarter: "neckar",
    kind: "event",
    text: "Auf dem Radweg am Kanal wartet ein Ereignis.",
  },
  {
    id: "hbf",
    index: 7,
    name: "Heilbronn Hbf",
    quarter: "heilbronn",
    kind: "normal",
    text: "Am Hauptbahnhof kommst du in Heilbronn an.",
  },
  {
    id: "kilian",
    index: 8,
    name: "Kilianskirche",
    quarter: "heilbronn",
    kind: "key",
    key: "rostig",
    text: "Hinter der Kilianskirche liegt ein rostiger Schlüssel im Gebüsch.",
  },
  {
    id: "marktplatz",
    index: 9,
    name: "Marktplatz mit Rathaus",
    quarter: "heilbronn",
    kind: "encounter",
    text: "Auf dem Marktplatz begegnest du jemandem aus dem Abendprogramm.",
  },
  {
    id: "neckarturm",
    index: 10,
    name: "Neckarturm",
    quarter: "heilbronn",
    kind: "key",
    key: "golden",
    text: "Oben am Neckarturm findest du einen zweiten goldenen Schlüssel.",
  },
  {
    id: "experimenta",
    index: 11,
    name: "experimenta",
    quarter: "bildung",
    kind: "event",
    text: "Vor der experimenta wartet ein Experiment aus dem Abendprogramm.",
  },
  {
    id: "bildungscampus",
    index: 12,
    name: "Bildungscampus",
    quarter: "bildung",
    kind: "key",
    key: "haus",
    text: "Auf dem Bildungscampus steckt ein Hausschlüssel in einer Bank.",
  },
  {
    id: "deutschhof",
    index: 13,
    name: "Deutschhof",
    quarter: "bildung",
    kind: "encounter",
    text: "Im Deutschhof kreuzt du den Weg einer anderen Person.",
  },
  {
    id: "stadtgalerie",
    index: 14,
    name: "Stadtgalerie",
    quarter: "bildung",
    kind: "shop",
    text: "In der Stadtgalerie könntest du später Taler ausgeben. In Phase 1 bleibt es beim Stopp.",
  },
  {
    id: "bukowski",
    index: 15,
    name: "Bukowski Hafenstraße 36",
    quarter: "boeckingen",
    kind: "event",
    text: "Das Nachtfeld: Hier wird es später lauter und verrätselter.",
  },
  {
    id: "wartberg",
    index: 16,
    name: "Wartberg",
    quarter: "boeckingen",
    kind: "normal",
    text: "Vom Wartberg führt die feste Abkürzung hinunter zur Schleuse Horkheim.",
  },
  {
    id: "theresienwiese",
    index: 17,
    name: "Theresienwiese",
    quarter: "boeckingen",
    kind: "event",
    text: "Auf der Theresienwiese wartet ein Ereignis unter freiem Himmel.",
  },
  {
    id: "trappensee",
    index: 18,
    name: "Trappensee",
    quarter: "boeckingen",
    kind: "key",
    key: "rostig",
    text: "Am Trappensee liegt ein rostiger Schlüssel zwischen den Steinen.",
  },
  {
    id: "schleuse",
    index: 19,
    name: "Schleuse Horkheim",
    quarter: "neckar",
    kind: "sluice",
    text: "Das Finale: Hier werden am Ende alle Schlüssel in die Schleuse gesteckt.",
  },
];

/** Zwei feste Abkürzungen – kein Würfel entscheidet über den Weg. */
export const CITY_SHORTCUTS: readonly CityShortcut[] = [
  {
    from: "neckarsteg",
    to: "hbf",
    label: "Neckarsteg → Heilbronn Hbf (überspringt Hafen und Radweg)",
  },
  {
    from: "wartberg",
    to: "schleuse",
    label: "Wartberg → Schleuse Horkheim (überspringt Theresienwiese und Trappensee)",
  },
];

export const CITY_PATHS: readonly CityPath[] = [
  ...CITY_FIELDS.slice(0, -1).map((field, index) => ({
    from: field.id,
    to: CITY_FIELDS[index + 1].id,
    kind: "main" as const,
  })),
  ...CITY_SHORTCUTS.map((shortcut) => ({
    from: shortcut.from,
    to: shortcut.to,
    kind: "shortcut" as const,
    label: shortcut.label,
  })),
];

export const CITY_START_INDEX = 0;
export const CITY_FINAL_INDEX = CITY_FIELDS.length - 1;

export function cityFieldByIndex(index: number): CityField | null {
  return CITY_FIELDS[index] ?? null;
}

export function cityFieldById(id: string): CityField | null {
  return CITY_FIELDS.find((field) => field.id === id) ?? null;
}

export function cityFieldIndex(id: string): number {
  return CITY_FIELDS.findIndex((field) => field.id === id);
}

export function cityFieldName(id: string): string {
  return cityFieldById(id)?.name ?? "Unbekanntes Feld";
}

export function shortcutFromIndex(index: number): CityShortcut | null {
  const field = cityFieldByIndex(index);
  if (!field) return null;
  return CITY_SHORTCUTS.find((shortcut) => shortcut.from === field.id) ?? null;
}

export function shortcutForField(id: string): CityShortcut | null {
  return CITY_SHORTCUTS.find((shortcut) => shortcut.from === id) ?? null;
}

export function quarterOf(id: string): CityQuarter | null {
  const field = cityFieldById(id);
  return field ? (CITY_QUARTERS.find((quarter) => quarter.id === field.quarter) ?? null) : null;
}

export function fieldKindLabel(kind: CityFieldKind): string {
  if (kind === "key") return "Schlüssel";
  if (kind === "event") return "Ereignis";
  if (kind === "encounter") return "Begegnung";
  if (kind === "shop") return "Shop";
  if (kind === "sluice") return "Schleuse";
  return "Ort";
}

export function keyName(key: FamiliePartyKey): string {
  if (key === "haus") return "Hausschlüssel";
  if (key === "golden") return "goldener Schlüssel";
  return "rostiger Schlüssel";
}
