import {
  BOARD_EDGES,
  BOARD_NODES,
  boardNode,
  boardNodeLabel,
  type BoardNode,
} from "./board-graph";

/**
 * Schematische Bühnenpositionen für das Brett.
 *
 * Das sind ausdrücklich *keine* echten Koordinaten: Die Karte ist eine Bühne
 * aus fünf Vierteln, keine Geodatenkarte. Echte Koordinaten liefert nur
 * `boardNodePosition` aus places.json.
 */
export interface StagePoint {
  x: number;
  y: number;
}

export const BOARD_STAGE_WIDTH = 1200;
export const BOARD_STAGE_HEIGHT = 760;

export const BOARD_STAGE_POSITIONS: Readonly<Record<string, StagePoint>> = {
  "local-marktplatz": { x: 120, y: 150 },
  "local-museum": { x: 215, y: 105 },
  "local-audi-forum": { x: 315, y: 115 },
  "local-weindorf": { x: 400, y: 165 },
  "local-stadtpark": { x: 445, y: 255 },
  "local-ballei": { x: 400, y: 340 },
  "duell-neckar": { x: 305, y: 365 },
  "local-laube": { x: 220, y: 335 },
  "ereignis-neckar": { x: 150, y: 415 },
  "local-scheuerberg": { x: 225, y: 490 },
  "local-scala": { x: 325, y: 480 },
  "nacht-neckar": { x: 405, y: 435 },
  "ereignis-boeckingen": { x: 485, y: 505 },
  "taler-runde-weg": { x: 580, y: 520 },
  "schluesselfund-golden": { x: 670, y: 475 },
  "local-bukowski": { x: 710, y: 380 },
  "taler-runde-horkheim": { x: 805, y: 350 },
  "duell-horkheim": { x: 875, y: 405 },
  "schluesselfund-rostig": { x: 945, y: 345 },
  "local-schleuse-horkheim": { x: 1050, y: 265 },
};

export const BOARD_STAGE_QUARTERS: readonly {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}[] = [
  { id: "neckarsulm-mitte", name: "Neckarsulm Mitte", x: 55, y: 55, width: 405, height: 155 },
  { id: "neckarsulm-sued", name: "Neckarsulm Süd", x: 95, y: 225, width: 390, height: 200 },
  { id: "heilbronn", name: "Heilbronn", x: 90, y: 405, width: 400, height: 150 },
  { id: "boeckingen", name: "Böckingen", x: 455, y: 410, width: 330, height: 165 },
  { id: "horkheim", name: "Horkheim", x: 745, y: 245, width: 370, height: 245 },
];

const SHORT_LABELS: Record<string, string> = {
  "local-marktplatz": "Marktplatz",
  "local-museum": "NSU-Museum",
  "local-audi-forum": "Audi Forum",
  "local-weindorf": "Weindorf",
  "local-stadtpark": "Stadtpark",
  "local-ballei": "Ballei",
  "duell-neckar": "Duell am Neckar",
  "local-laube": "Laube",
  "ereignis-neckar": "Ereignis Neckar",
  "local-scheuerberg": "Scheuerberg",
  "local-scala": "Scala",
  "nacht-neckar": "Nacht am Neckar",
  "ereignis-boeckingen": "Ereignis Böckingen",
  "taler-runde-weg": "Taler-Runde",
  "schluesselfund-golden": "Goldener Fund",
  "local-bukowski": "Bukowski",
  "taler-runde-horkheim": "Taler Horkheim",
  "duell-horkheim": "Duell Horkheim",
  "schluesselfund-rostig": "Rostiger Fund",
  "local-schleuse-horkheim": "Schleuse Horkheim",
};

export function stagePoint(nodeId: string): StagePoint {
  const point = BOARD_STAGE_POSITIONS[nodeId];
  if (!point) throw new Error(`Keine Bühnenposition für ${nodeId}.`);
  return point;
}

export function stageLabel(nodeId: string): string {
  return SHORT_LABELS[nodeId] ?? boardNodeLabel(nodeId);
}

export function stageNode(nodeId: string): BoardNode {
  const node = boardNode(nodeId);
  if (!node) throw new Error(`Unbekanntes Feld: ${nodeId}`);
  return node;
}

/** Alle Knoten müssen eine Bühnenposition besitzen; keine Lücke, kein Extra. */
export function stageIsComplete(): boolean {
  return BOARD_NODES.every((node) => Boolean(BOARD_STAGE_POSITIONS[node.id]));
}

export interface StageEdge {
  from: string;
  to: string;
  shortcut: boolean;
  path: string;
}

function shortcutPath(from: StagePoint, to: StagePoint): string {
  const mx = (from.x + to.x) / 2;
  const my = (from.y + to.y) / 2;
  const dx = to.y - from.y;
  const dy = from.x - to.x;
  const length = Math.hypot(dx, dy) || 1;
  const bend = 62;
  return `M ${from.x} ${from.y} Q ${mx + (dx / length) * bend} ${my + (dy / length) * bend} ${to.x} ${to.y}`;
}

/** Kanten als SVG-Pfade; Shortcuts werden sichtbar als Bogen geführt. */
export function stageEdges(): StageEdge[] {
  return BOARD_EDGES.map((edge) => {
    const from = stagePoint(edge.from);
    const to = stagePoint(edge.to);
    return {
      from: edge.from,
      to: edge.to,
      shortcut: edge.shortcut,
      path: edge.shortcut
        ? shortcutPath(from, to)
        : `M ${from.x} ${from.y} L ${to.x} ${to.y}`,
    };
  });
}

export function stageCamera(nodeId: string | null): { x: number; y: number; zoom: number } {
  if (!nodeId) return { x: BOARD_STAGE_WIDTH / 2, y: BOARD_STAGE_HEIGHT / 2, zoom: 1 };
  const point = stagePoint(nodeId);
  const zoom = 1.08;
  const halfWidth = BOARD_STAGE_WIDTH / 2;
  const halfHeight = BOARD_STAGE_HEIGHT / 2;
  return {
    x: Math.max(halfWidth - (BOARD_STAGE_WIDTH - halfWidth) / zoom, Math.min(halfWidth + (BOARD_STAGE_WIDTH - halfWidth) / zoom, point.x)),
    y: Math.max(halfHeight - (BOARD_STAGE_HEIGHT - halfHeight) / zoom, Math.min(halfHeight + (BOARD_STAGE_HEIGHT - halfHeight) / zoom, point.y)),
    zoom,
  };
}

/** Kleine Verschiebung, damit mehrere Figuren auf einem Feld lesbar bleiben. */
export function tokenOffset(index: number, count: number): StagePoint {
  if (count <= 1) return { x: 0, y: 0 };
  const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
  const radius = count === 2 ? 15 : 18;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}
