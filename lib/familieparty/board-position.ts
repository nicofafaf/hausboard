import { BOARD_START_ID, boardNode, boardNodeAt } from "./board-graph";

/**
 * Übersetzung zwischen alten linearen Indizes (0–19) und Knoten-IDs.
 *
 * Neue Räume speichern Knoten-IDs. Alte Spielstände und Tests mit Zahlen
 * bleiben lesbar: `index → node` läuft über die stabile `index`-Eigenschaft
 * des Graphen, `node → index` über denselben Wert.
 */
export type StoredPosition = string | number | null | undefined;

export function positionNodeId(position: StoredPosition): string {
  if (typeof position === "string") {
    return boardNode(position)?.id ?? BOARD_START_ID;
  }
  if (typeof position === "number" && Number.isFinite(position)) {
    return boardNodeAt(Math.trunc(position))?.id ?? BOARD_START_ID;
  }
  return BOARD_START_ID;
}

export function positionIndex(position: StoredPosition): number {
  return boardNode(positionNodeId(position))?.index ?? 0;
}

export function isNodePosition(position: StoredPosition): position is string {
  return typeof position === "string" && boardNode(position) !== null;
}
