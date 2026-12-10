import type { FamiliePartyKey } from "../games/types";
import { WORLD_PLACES, type WorldPlace } from "../welt/places";

/**
 * FamilieParty – das Brett als Weg-Graph.
 *
 * Keine UI, keine Rundenlogik: nur Knoten, Kanten, Gabelungen, Effekte und das
 * wandernde Ziel. Jeder Knoten verweist entweder auf einen Ort aus
 * `data/world/places.json` oder auf ein ausdrücklich benanntes Ereignis.
 * Ereignisfelder tragen bewusst keine Koordinate – sie wären erfunden.
 *
 * Verbindliche Beschreibung: docs/FAMILIEPARTY-PLAN.md
 */

export type BoardQuarterId =
  | "neckarsulm-mitte"
  | "neckarsulm-sued"
  | "heilbronn"
  | "boeckingen"
  | "horkheim";

export interface BoardQuarter {
  id: BoardQuarterId;
  name: string;
}

export const BOARD_QUARTERS: readonly BoardQuarter[] = [
  { id: "neckarsulm-mitte", name: "Neckarsulm Mitte" },
  { id: "neckarsulm-sued", name: "Neckarsulm Süd" },
  { id: "heilbronn", name: "Heilbronn" },
  { id: "boeckingen", name: "Böckingen" },
  { id: "horkheim", name: "Horkheim" },
];

export type BoardEffectKind =
  | "start"
  | "taler"
  | "schluessel"
  | "duell"
  | "ereignis"
  | "shop"
  | "nacht"
  | "gabelung"
  | "finale"
  | "zoll";

export interface BoardEffect {
  kind: BoardEffectKind;
  /** Nur bei kind "schluessel" gesetzt. */
  key?: FamiliePartyKey;
}

export const BOARD_EFFECT_LABELS: Record<BoardEffectKind, string> = {
  start: "Start",
  taler: "Taler",
  schluessel: "Schlüssel",
  duell: "Duell",
  ereignis: "Ereignis",
  shop: "Shop",
  nacht: "Nachtfeld",
  gabelung: "Gabelung: du wählst den Weg",
  finale: "Finale",
  zoll: "Zoll: Brücke öffnen oder schließen",
};

export interface BoardNode {
  id: string;
  index: number;
  quarter: BoardQuarterId;
  /** Ort aus data/world/places.json – oder null bei einem Ereignisfeld. */
  placeId: string | null;
  /** Bewusst benanntes Ereignis – oder null bei einem Ortsfeld. */
  event: string | null;
  effect: BoardEffect;
  /** Nachtfeld, unabhängig von der Primärrolle (Bukowski ist Gabelung + Nacht). */
  night?: boolean;
}

export interface BoardEdge {
  from: string;
  to: string;
  /** Abkürzung: eine Kante wie jede andere, aber eine Wahl an der Gabelung. */
  shortcut: boolean;
  /** Taler, die diese Kante beim Nehmen kostet. */
  cost: number;
  label?: string;
  /** Name der Route an der Gabelung, z. B. „Neckarsteg“. */
  route?: string;
  /** Kurze Folge für die Wegwahl, höchstens fünf Wörter. */
  consequence?: string;
}

export const BOARD_START_ID = "local-marktplatz";
export const BOARD_FINAL_ID = "local-schleuse-horkheim";
export const BOARD_SHORTCUT_COST = 2;

export const BOARD_NODES: readonly BoardNode[] = [
  {
    id: "local-marktplatz",
    index: 0,
    quarter: "neckarsulm-mitte",
    placeId: "local-marktplatz",
    event: null,
    effect: { kind: "start" },
  },
  {
    id: "local-museum",
    index: 1,
    quarter: "neckarsulm-mitte",
    placeId: "local-museum",
    event: null,
    effect: { kind: "schluessel", key: "haus" },
  },
  {
    id: "local-audi-forum",
    index: 2,
    quarter: "neckarsulm-mitte",
    placeId: "local-audi-forum",
    event: null,
    effect: { kind: "taler" },
  },
  {
    id: "local-weindorf",
    index: 3,
    quarter: "neckarsulm-mitte",
    placeId: "local-weindorf",
    event: null,
    effect: { kind: "shop" },
  },
  {
    id: "local-stadtpark",
    index: 4,
    quarter: "neckarsulm-sued",
    placeId: "local-stadtpark",
    event: null,
    effect: { kind: "gabelung" },
  },
  {
    id: "local-ballei",
    index: 5,
    quarter: "neckarsulm-sued",
    placeId: "local-ballei",
    event: null,
    effect: { kind: "shop" },
  },
  {
    id: "duell-neckar",
    index: 6,
    quarter: "neckarsulm-sued",
    placeId: null,
    event: "Duell am Neckar",
    effect: { kind: "duell" },
  },
  {
    id: "local-laube",
    index: 7,
    quarter: "neckarsulm-sued",
    placeId: "local-laube",
    event: null,
    effect: { kind: "nacht" },
    night: true,
  },
  {
    id: "ereignis-neckar",
    index: 8,
    quarter: "heilbronn",
    placeId: null,
    event: "Ereignis am Neckar",
    effect: { kind: "ereignis" },
  },
  {
    id: "local-scheuerberg",
    index: 9,
    quarter: "heilbronn",
    placeId: null,
    event: "Neckarsteg-Zoll",
    effect: { kind: "zoll" },
  },
  {
    id: "local-scala",
    index: 10,
    quarter: "heilbronn",
    placeId: "local-scala",
    event: null,
    effect: { kind: "shop" },
  },
  {
    id: "nacht-neckar",
    index: 11,
    quarter: "heilbronn",
    placeId: null,
    event: "Nacht am Neckar",
    effect: { kind: "nacht" },
    night: true,
  },
  {
    id: "ereignis-boeckingen",
    index: 12,
    quarter: "boeckingen",
    placeId: null,
    event: "Ereignis vor Böckingen",
    effect: { kind: "ereignis" },
  },
  {
    id: "taler-runde-weg",
    index: 13,
    quarter: "boeckingen",
    placeId: null,
    event: "Taler-Runde am Weg",
    effect: { kind: "taler" },
  },
  {
    id: "schluesselfund-golden",
    index: 14,
    quarter: "boeckingen",
    placeId: null,
    event: "Goldener Schlüsselfund",
    effect: { kind: "schluessel", key: "golden" },
  },
  {
    id: "local-bukowski",
    index: 15,
    quarter: "boeckingen",
    placeId: "local-bukowski",
    event: null,
    effect: { kind: "gabelung" },
    night: true,
  },
  {
    id: "taler-runde-horkheim",
    index: 16,
    quarter: "horkheim",
    placeId: null,
    event: "Rostiger Schlüsselfund am Steg",
    effect: { kind: "schluessel", key: "rostig" },
  },
  {
    id: "duell-horkheim",
    index: 17,
    quarter: "horkheim",
    placeId: null,
    event: "Duell vor Horkheim",
    effect: { kind: "duell" },
  },
  {
    id: "schluesselfund-rostig",
    index: 18,
    quarter: "horkheim",
    placeId: null,
    event: "Taler-Runde an der Schleuse",
    effect: { kind: "taler" },
  },
  {
    id: "local-schleuse-horkheim",
    index: 19,
    quarter: "horkheim",
    placeId: "local-schleuse-horkheim",
    event: null,
    effect: { kind: "finale" },
  },
];

export const BOARD_EDGES: readonly BoardEdge[] = [
  { from: "local-marktplatz", to: "local-museum", shortcut: false, cost: 0 },
  { from: "local-museum", to: "local-audi-forum", shortcut: false, cost: 0 },
  { from: "local-audi-forum", to: "local-weindorf", shortcut: false, cost: 0 },
  { from: "local-weindorf", to: "local-stadtpark", shortcut: false, cost: 0 },
  {
    from: "local-stadtpark",
    to: "local-ballei",
    shortcut: false,
    cost: 0,
    route: "Hauptweg",
    consequence: "Shop, Duell, Nacht",
  },
  {
    from: "local-stadtpark",
    to: "local-scheuerberg",
    shortcut: true,
    cost: BOARD_SHORTCUT_COST,
    route: "Neckarsteg",
    consequence: "Zoll, kein Shop",
    label: "Neckarsteg: kurz über den Fluss",
  },
  { from: "local-ballei", to: "duell-neckar", shortcut: false, cost: 0 },
  { from: "duell-neckar", to: "local-laube", shortcut: false, cost: 0 },
  { from: "local-laube", to: "ereignis-neckar", shortcut: false, cost: 0 },
  { from: "ereignis-neckar", to: "local-scheuerberg", shortcut: false, cost: 0 },
  { from: "local-scheuerberg", to: "local-scala", shortcut: false, cost: 0 },
  { from: "local-scala", to: "nacht-neckar", shortcut: false, cost: 0 },
  { from: "nacht-neckar", to: "ereignis-boeckingen", shortcut: false, cost: 0 },
  { from: "ereignis-boeckingen", to: "taler-runde-weg", shortcut: false, cost: 0 },
  { from: "taler-runde-weg", to: "schluesselfund-golden", shortcut: false, cost: 0 },
  { from: "schluesselfund-golden", to: "local-bukowski", shortcut: false, cost: 0 },
  {
    from: "local-bukowski",
    to: "taler-runde-horkheim",
    shortcut: false,
    cost: 0,
    route: "Hauptweg",
    consequence: "Taler, Duell",
  },
  {
    from: "local-bukowski",
    to: "schluesselfund-rostig",
    shortcut: true,
    cost: BOARD_SHORTCUT_COST,
    route: "Wartberg",
    consequence: "kein Taler, kein Duell",
    label: "Wartberg: steiler Pfad über den Hügel",
  },
  { from: "taler-runde-horkheim", to: "duell-horkheim", shortcut: false, cost: 0 },
  { from: "duell-horkheim", to: "schluesselfund-rostig", shortcut: false, cost: 0 },
  { from: "schluesselfund-rostig", to: "local-schleuse-horkheim", shortcut: false, cost: 0 },
];

/**
 * Das wandernde Ziel „Horkheim-Schleuse" ist eine Marke, kein zweiter Ort.
 * Reihenfolge = Wanderrichtung; Position 0 ist der Start auf dem Finale.
 * Die Route enthält bewusst keine Gabelung.
 */
export const BOARD_GOAL_POSITIONS: readonly string[] = [
  "local-schleuse-horkheim",
  "local-museum",
  "local-laube",
  "local-scala",
  "taler-runde-weg",
  "schluesselfund-rostig",
];

const nodesById = new Map<string, BoardNode>(BOARD_NODES.map((node) => [node.id, node]));
const edgesFrom = new Map<string, BoardEdge[]>();
const edgesTo = new Map<string, BoardEdge[]>();

for (const edge of BOARD_EDGES) {
  const from = edgesFrom.get(edge.from) ?? [];
  from.push(edge);
  edgesFrom.set(edge.from, from);
  const to = edgesTo.get(edge.to) ?? [];
  to.push(edge);
  edgesTo.set(edge.to, to);
}

export function boardNode(id: string): BoardNode | null {
  return nodesById.get(id) ?? null;
}

export function boardNodeAt(index: number): BoardNode | null {
  return BOARD_NODES.find((node) => node.index === index) ?? null;
}

export function boardPlace(id: string): WorldPlace | null {
  const placeId = boardNode(id)?.placeId;
  if (!placeId) return null;
  return WORLD_PLACES.find((place) => place.id === placeId) ?? null;
}

/** Ortsnamen kommen aus places.json; Ereignisfelder tragen ihren eigenen Namen. */
export function boardNodeLabel(id: string): string {
  const node = boardNode(id);
  if (!node) return "Unbekanntes Feld";
  if (node.placeId) return boardPlace(node.placeId)?.name ?? "Unbekannter Ort";
  return node.event ?? "Unbenanntes Ereignis";
}

/** Koordinaten ausschließlich aus places.json – sonst null, nie erfunden. */
export function boardNodePosition(id: string): { lat: number; lon: number } | null {
  const place = boardPlace(id);
  if (!place) return null;
  if (typeof place.lat !== "number" || typeof place.lon !== "number") return null;
  return { lat: place.lat, lon: place.lon };
}

export function boardOutgoingEdges(id: string): readonly BoardEdge[] {
  return edgesFrom.get(id) ?? [];
}

export function boardIncomingEdges(id: string): readonly BoardEdge[] {
  return edgesTo.get(id) ?? [];
}

export function boardJunctions(): readonly BoardNode[] {
  return BOARD_NODES.filter((node) => boardOutgoingEdges(node.id).length === 2);
}

/** Genau an einer Gabelung gibt es zwei gültige Ziele; sonst null. */
export function boardJunctionOptions(id: string): readonly BoardEdge[] | null {
  const edges = boardOutgoingEdges(id);
  return edges.length === 2 ? edges : null;
}

/** Der Name der Wegwahl, nicht des Feldes: „Neckarsteg“ oder „Wartberg“. */
export function boardJunctionName(id: string): string {
  const options = boardJunctionOptions(id);
  if (!options) return boardNodeLabel(id);
  return options.find((edge) => edge.shortcut)?.route ?? boardNodeLabel(id);
}

/** Kurzer Zielname für die Wegwahl: ein bis zwei Wörter statt eines Satzes. */
export function boardChoiceLabel(id: string): string {
  const node = boardNode(id);
  if (!node) return boardNodeLabel(id);
  if (node.effect.kind === "schluessel") return "Schlüsselfund";
  if (node.effect.kind === "taler") return "Taler-Runde";
  if (node.effect.kind === "zoll") return "Neckarsteg-Zoll";
  return boardNodeLabel(id);
}

export function boardNightNodes(): readonly BoardNode[] {
  return BOARD_NODES.filter((node) => node.night === true);
}

/**
 * Ein Schritt auf dem Brett. An einer Gabelung ist die Zielwahl Pflicht:
 * Es gibt bewusst keinen automatischen Sprung auf die Abkürzung.
 */
export function boardAdvance(id: string, choiceTo?: string): string {
  const node = boardNode(id);
  if (!node) throw new Error(`Unbekanntes Feld: ${id}`);

  const edges = boardOutgoingEdges(id);
  if (edges.length === 0) {
    throw new Error(`${boardNodeLabel(id)} ist das Finale; von hier führt kein Weg weiter.`);
  }

  if (edges.length === 1) {
    const edge = edges[0];
    if (choiceTo !== undefined && choiceTo !== edge.to) {
      throw new Error(`Von ${boardNodeLabel(id)} führt nur ein Weg nach ${boardNodeLabel(edge.to)}.`);
    }
    return edge.to;
  }

  if (choiceTo === undefined) {
    const options = edges.map((edge) => boardNodeLabel(edge.to)).join(" oder ");
    throw new Error(`Gabelung ${boardNodeLabel(id)}: Ziel wählen (${options}).`);
  }
  const edge = edges.find((entry) => entry.to === choiceTo);
  if (!edge) throw new Error(`Kein Weg von ${boardNodeLabel(id)} nach ${boardNodeLabel(choiceTo)}.`);
  return edge.to;
}

/** Erster Knoten, den beide Gabelungsäste wieder gemeinsam erreichen. */
export function boardMergeOfJunction(id: string): string | null {
  const options = boardJunctionOptions(id);
  if (!options) return null;
  const [first, second] = options;
  const fromFirst = boardReachableFrom(first.to);
  const fromSecond = boardReachableFrom(second.to);
  const common = [...fromFirst].filter((nodeId) => fromSecond.has(nodeId));
  if (common.length === 0) return null;
  common.sort((a, b) => (boardNode(a)?.index ?? -1) - (boardNode(b)?.index ?? -1));
  return common[0];
}

export function boardReachableFrom(startId: string): ReadonlySet<string> {
  const seen = new Set<string>();
  if (!boardNode(startId)) return seen;
  const queue = [startId];
  while (queue.length > 0) {
    const current = queue.shift() as string;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const edge of boardOutgoingEdges(current)) {
      if (!seen.has(edge.to)) queue.push(edge.to);
    }
  }
  return seen;
}

export function boardIsConnected(): boolean {
  return boardReachableFrom(BOARD_START_ID).size === BOARD_NODES.length;
}

export function boardGoalNode(): string {
  return BOARD_GOAL_POSITIONS[0];
}

/** Nächste Zielposition nach dem Erreichen; nach der letzten wieder von vorn. */
export function nextBoardGoal(current: string): string {
  const index = BOARD_GOAL_POSITIONS.indexOf(current);
  if (index === -1) throw new Error(`Keine Zielposition: ${current}`);
  return BOARD_GOAL_POSITIONS[(index + 1) % BOARD_GOAL_POSITIONS.length];
}

/**
 * Erreicht eine Figur das wandernde Ziel, zieht die Marke weiter. Die Figur
 * muss auf der aktuellen Zielposition stehen; die Funktion gibt die nächste
 * Position zurück.
 */
export function claimBoardGoal(current: string, nodeId: string): string {
  if (nodeId !== current) {
    throw new Error(`Das Ziel steht auf ${boardNodeLabel(current)}, nicht auf ${boardNodeLabel(nodeId)}.`);
  }
  return nextBoardGoal(current);
}

export function boardGoalPositionsOnJunctions(): readonly string[] {
  return BOARD_GOAL_POSITIONS.filter((id) => boardJunctionOptions(id) !== null);
}
