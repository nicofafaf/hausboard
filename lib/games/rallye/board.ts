/**
 * Hausrallye-Brett als reine Daten. Kein Zufall, keine Zeit, kein Netzwerk –
 * damit lässt sich der Rundweg prüfen, ohne ein Spiel zu starten.
 *
 * Der Weg führt einmal durchs echte Haus: Flur → Küche → Wohnen → Garten →
 * Hobbyraum → Bad → zurück zum Start. Stationen sind die einzigen Kacheln mit
 * Bereichsbezug, und jede Area kommt höchstens einmal vor.
 */

export type RallyeTileType =
  | "start"
  | "aufgabe"
  | "ereignis"
  | "tausch"
  | "bonus"
  | "minispiel"
  | "ziel";

export interface RallyeTile {
  index: number;
  type: RallyeTileType;
  /** Kurzer Name für das Brett am TV. */
  name: string;
  /** Nur Stationen tragen einen Bereich aus dem Katalog. */
  areaId?: string;
}

export const RALLYE_COLUMNS = 11;
export const RALLYE_ROWS = 7;

/** Wirkungstexte – freundlich, ohne Bloßstellung. */
export const RALLYE_EFFECTS: Record<RallyeTileType, string> = {
  start: "Nochmal Glück gehabt: hier passiert nichts.",
  aufgabe: "Du darfst eine Aufgabe deiner Wahl abhaken – nur zum Spaß.",
  ereignis: "Ein Gast kommt: alle rücken eine Kachel vor.",
  tausch: "Tausche die Plätze mit dem Letzten.",
  bonus: "+3 Rallyepunkte.",
  minispiel: "Minispiel kommt bald.",
  ziel: "Ziel erreicht.",
};

/** Feste Figurenfarben; jede Figur trägt zusätzlich ihre Initiale. */
export const RALLYE_COLORS = [
  { key: "amber", hex: "#e3bb72" },
  { key: "salbei", hex: "#93bfa9" },
  { key: "schiefer", hex: "#93aed6" },
  { key: "rose", hex: "#cfa0b4" },
] as const;

const T = (
  index: number,
  type: RallyeTileType,
  name: string,
  areaId?: string,
): RallyeTile => (areaId ? { index, type, name, areaId } : { index, type, name });

export const RALLYE_TILES: RallyeTile[] = [
  T(0, "start", "Start", "flur"),
  T(1, "ereignis", "Klingel"),
  T(2, "bonus", "Bonus"),
  T(3, "minispiel", "Spiel"),
  T(4, "aufgabe", "Mäntel"),
  T(5, "aufgabe", "Küche", "kueche"),
  T(6, "ereignis", "Kühl"),
  T(7, "tausch", "Tausch"),
  T(8, "bonus", "Bonus"),
  T(9, "aufgabe", "Tisch"),
  T(10, "aufgabe", "Wohnen", "wohnzimmer"),
  T(11, "ereignis", "Besuch"),
  T(12, "minispiel", "Spiel"),
  T(13, "bonus", "Bonus"),
  T(14, "aufgabe", "Kissen"),
  T(15, "ereignis", "Sonne"),
  T(16, "aufgabe", "Garten", "garten"),
  T(17, "tausch", "Tausch"),
  T(18, "bonus", "Bonus"),
  T(19, "minispiel", "Spiel"),
  T(20, "aufgabe", "Gießen"),
  T(21, "ereignis", "Zugluft"),
  T(22, "aufgabe", "Hobby", "hobbyraum"),
  T(23, "bonus", "Bonus"),
  T(24, "aufgabe", "Werkzeug"),
  T(25, "ereignis", "Akku"),
  T(26, "tausch", "Tausch"),
  T(27, "aufgabe", "Bad", "bad_sn"),
  T(28, "minispiel", "Spiel"),
  T(29, "aufgabe", "Handtuch"),
  T(30, "ereignis", "Warmwasser"),
  T(31, "ziel", "Ziel"),
];

/** Kurze Anzeige auf der Kachel, voller Name im Ereignistext am TV. */
export const RALLYE_FULL_NAMES: Record<string, string> = {
  Klingel: "Es klingelt an der Tür",
  Spiel: "Minispielkachel",
  Mäntel: "Mäntel aufhängen",
  Kühl: "Kühlschrank prüfen",
  Tisch: "Tisch decken",
  Besuch: "Besuch kommt",
  Kissen: "Kissen aufschütteln",
  Sonne: "Die Sonne kommt raus",
  Gießen: "Gießkanne füllen",
  Zugluft: "Es zieht durchs Haus",
  Werkzeug: "Werkzeug sortieren",
  Akku: "Akkuschrauber laden",
  Handtuch: "Handtücher wechseln",
  Warmwasser: "Warmwasser ist knapp",
};

export function tileFullName(tile: RallyeTile): string {
  return RALLYE_FULL_NAMES[tile.name] ?? tile.name;
}

export const RALLYE_START_INDEX = 0;
export const RALLYE_GOAL_INDEX = RALLYE_TILES.length - 1;

export function tileAt(index: number): RallyeTile | null {
  return RALLYE_TILES[index] ?? null;
}

/** Stationen in Laufrichtung – für Tests und die Anzeige am TV. */
export function rallyeStations(): { areaId: string; name: string; index: number }[] {
  return RALLYE_TILES.filter((tile) => tile.areaId).map((tile) => ({
    areaId: tile.areaId as string,
    name: tile.name,
    index: tile.index,
  }));
}

export interface RingCell {
  index: number;
  row: number;
  col: number;
}

/**
 * Ringförmige Anordnung im Raster: oben von links nach rechts, dann rechts
 * hinunter, unten zurück, links hinauf. Ergibt 2·(Spalten+Zeilen)−4 Felder.
 */
export function ringCells(
  count: number,
  columns: number = RALLYE_COLUMNS,
  rows: number = RALLYE_ROWS,
): RingCell[] {
  const cells: RingCell[] = [];
  const push = (row: number, col: number) => {
    if (cells.length < count) cells.push({ index: cells.length, row, col });
  };

  for (let col = 0; col < columns; col += 1) push(0, col);
  for (let row = 1; row < rows; row += 1) push(row, columns - 1);
  for (let col = columns - 2; col >= 0; col -= 1) push(rows - 1, col);
  for (let row = rows - 2; row >= 1; row -= 1) push(row, 0);
  return cells;
}

/** Mittelpunkt einer Kachel in Prozent der Brettfläche (für die Lichtpunkte). */
export function cellCenter(cell: RingCell): { left: number; top: number } {
  return {
    left: ((cell.col + 0.5) / RALLYE_COLUMNS) * 100,
    top: ((cell.row + 0.5) / RALLYE_ROWS) * 100,
  };
}
