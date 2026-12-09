import type { FamiliePartyKey } from "../games/types";
import {
  BOARD_EFFECT_LABELS,
  BOARD_EDGES,
  BOARD_FINAL_ID,
  BOARD_NODES,
  BOARD_QUARTERS,
  BOARD_START_ID,
  boardNode,
  boardNodeAt,
  boardNodeLabel,
  type BoardEffectKind,
  type BoardQuarterId,
} from "./board-graph";

/**
 * Kompatibilitätsschicht für die alte Stadtkarte.
 *
 * `CITY_FIELDS` ist keine zweite Ortsliste mehr: Jedes Feld wird aus einem
 * Knoten des Graphen abgeleitet. Die numerischen Indizes bleiben als stabile
 * Brücke für alte Spielstände erhalten (`index → Knoten`, `Knoten → index`).
 */
export type CityFieldKind =
  | "normal"
  | "event"
  | "key"
  | "encounter"
  | "shop"
  | "sluice"
  | "night"
  | "zoll";

export type CityQuarterId = BoardQuarterId;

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
  /** Primärrolle aus dem Graphen (taler, nacht, gabelung …). */
  effect: BoardEffectKind;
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

function kindOf(effect: (typeof BOARD_NODES)[number]["effect"]): CityFieldKind {
  switch (effect.kind) {
    case "schluessel":
      return "key";
    case "shop":
      return "shop";
    case "duell":
      return "encounter";
    case "nacht":
      return "night";
    case "finale":
      return "sluice";
    case "ereignis":
      return "event";
    case "zoll":
      return "zoll";
    default:
      return "normal";
  }
}

export const CITY_QUARTERS: readonly CityQuarter[] = BOARD_QUARTERS.map((quarter) => ({
  id: quarter.id,
  name: quarter.name,
  short: quarter.name.replace("Neckarsulm ", "NSU ").replace("Heilbronn", "Mitte"),
}));

export const CITY_FIELDS: readonly CityField[] = BOARD_NODES.map((node) => ({
  id: node.id,
  index: node.index,
  name: boardNodeLabel(node.id),
  quarter: node.quarter,
  kind: kindOf(node.effect),
  effect: node.effect.kind,
  key: node.effect.key,
  text: `${BOARD_EFFECT_LABELS[node.effect.kind]}${node.event ? ` · ${node.event}` : ""}`,
}));

export const CITY_SHORTCUTS: readonly CityShortcut[] = BOARD_EDGES.filter(
  (edge) => edge.shortcut,
).map((edge) => ({
  from: edge.from,
  to: edge.to,
  label: edge.label ?? `${boardNodeLabel(edge.from)} → ${boardNodeLabel(edge.to)}`,
}));

export const CITY_PATHS: readonly CityPath[] = BOARD_EDGES.map((edge) => ({
  from: edge.from,
  to: edge.to,
  kind: edge.shortcut ? "shortcut" : "main",
  label: edge.label,
}));

export const CITY_START_INDEX = 0;
export const CITY_FINAL_INDEX = BOARD_NODES.length - 1;

export const CITY_START_NODE = BOARD_START_ID;
export const CITY_FINAL_NODE = BOARD_FINAL_ID;

export function cityFieldByIndex(index: number): CityField | null {
  const node = boardNodeAt(index);
  return (node && CITY_FIELDS.find((field) => field.id === node.id)) ?? null;
}

export function cityFieldById(id: string): CityField | null {
  return CITY_FIELDS.find((field) => field.id === id) ?? null;
}

export function cityFieldByNode(id: string): CityField | null {
  return boardNode(id) ? cityFieldById(id) : null;
}

export function cityFieldIndex(id: string): number {
  return cityFieldById(id)?.index ?? -1;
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

/**
 * Feldarten im Bild: ein Zeichen, ein Wort, eine Farbe. Das Brett liest nur,
 * was der Kern hier sagt; die Bühne erfindet keine eigene Legende.
 */
export interface CityFieldMark {
  symbol: string;
  word: string;
  color: string;
}

export const CITY_EFFECT_MARKS: Readonly<Record<BoardEffectKind, CityFieldMark>> = {
  start: { symbol: "▶", word: "Start", color: "#c9a227" },
  taler: { symbol: "●", word: "Taler", color: "#f6c453" },
  schluessel: { symbol: "◆", word: "Schlüssel", color: "#f2d98a" },
  ereignis: { symbol: "▲", word: "Ereignis", color: "#7fa8d8" },
  shop: { symbol: "■", word: "Shop", color: "#7fc47f" },
  duell: { symbol: "✕", word: "Duell", color: "#ef8f7a" },
  zoll: { symbol: "⇄", word: "Zoll", color: "#c9a227" },
  nacht: { symbol: "☾", word: "Nacht", color: "#9aa3ad" },
  gabelung: { symbol: "⑂", word: "Gabelung", color: "#f2efe9" },
  finale: { symbol: "⚑", word: "Schleuse", color: "#f2d98a" },
};

export function fieldKindLabel(kind: CityFieldKind): string {
  if (kind === "key") return "Schlüssel";
  if (kind === "event") return "Ereignis";
  if (kind === "encounter") return "Duell";
  if (kind === "shop") return "Shop";
  if (kind === "sluice") return "Schleuse";
  if (kind === "night") return "Nachtfeld";
  if (kind === "zoll") return "Zoll";
  return "Ort";
}

export function keyName(key: FamiliePartyKey): string {
  if (key === "haus") return "Hausschlüssel";
  if (key === "golden") return "goldener Schlüssel";
  return "rostiger Schlüssel";
}
