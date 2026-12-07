/**
 * Das Brett des Partymodus: 44 Felder rund um Heilbronn.
 * Reine Daten – keine Bewegung, keine Effekte. Die stehen in `game.ts`.
 */

export type SectionId = "neckarsulm" | "neckar" | "weinberge" | "heilbronn";

export type TileKind =
  | "muenze"
  | "ereignis"
  | "stern"
  | "shop"
  | "minispiel-duell"
  | "falle"
  | "schleuse"
  | "ruhe"
  | "duell"
  | "geist"
  | "abkuerzung"
  | "sackgasse"
  | "kreuzung";

export interface Tile {
  id: number;
  kind: TileKind;
  section: SectionId;
  name: string;
  /** Münzen bei Münz- und Fallenfeldern (Fallen negativ). */
  coins?: number;
  /** Ziel bei Abkürzung und Sackgasse. */
  to?: number;
}

export const BOARD_SIZE = 44;

export const SECTION_LABEL: Record<SectionId, string> = {
  neckarsulm: "Neckarsulm",
  neckar: "Neckar & Schleuse",
  weinberge: "Weinberge",
  heilbronn: "Heilbronn",
};

export const SECTION_RANGES: { id: SectionId; from: number; to: number }[] = [
  { id: "neckarsulm", from: 0, to: 10 },
  { id: "neckar", from: 11, to: 21 },
  { id: "weinberge", from: 22, to: 32 },
  { id: "heilbronn", from: 33, to: 43 },
];

export const STAR_PRICE = 20;

export const BOARD: Tile[] = [
  { id: 0, kind: "ruhe", section: "neckarsulm", name: "Am Marktplatz" },
  { id: 1, kind: "muenze", section: "neckarsulm", name: "Bäckerei", coins: 10 },
  { id: 2, kind: "ereignis", section: "neckarsulm", name: "Bushaltestelle" },
  { id: 3, kind: "muenze", section: "neckarsulm", name: "Fundbüro", coins: 5 },
  { id: 4, kind: "shop", section: "neckarsulm", name: "Kiosk am Rathaus" },
  { id: 5, kind: "falle", section: "neckarsulm", name: "Baustelle", coins: -10 },
  { id: 6, kind: "muenze", section: "neckarsulm", name: "Wochenmarkt", coins: 10 },
  { id: 7, kind: "abkuerzung", section: "neckarsulm", name: "Radweg", to: 12 },
  { id: 8, kind: "ereignis", section: "neckarsulm", name: "Telefonzelle" },
  { id: 9, kind: "stern", section: "neckarsulm", name: "Sternwarte" },
  { id: 10, kind: "muenze", section: "neckarsulm", name: "Spielplatz", coins: 15 },

  { id: 11, kind: "kreuzung", section: "neckar", name: "Schleusenkreuzung" },
  { id: 12, kind: "muenze", section: "neckar", name: "Anlegestelle", coins: 10 },
  { id: 13, kind: "minispiel-duell", section: "neckar", name: "Bootssteg" },
  { id: 14, kind: "ruhe", section: "neckar", name: "Schleusenbank" },
  { id: 15, kind: "shop", section: "neckar", name: "Schleusenladen" },
  { id: 16, kind: "muenze", section: "neckar", name: "Fischtreppe", coins: 5 },
  { id: 17, kind: "ereignis", section: "neckar", name: "Pegelhaus" },
  { id: 18, kind: "sackgasse", section: "neckar", name: "Tote Kammer", to: 14 },
  { id: 19, kind: "muenze", section: "neckar", name: "Kahnverleih", coins: 10 },
  { id: 20, kind: "stern", section: "neckar", name: "Stern am Kai" },
  { id: 21, kind: "schleuse", section: "neckar", name: "Schleusentor" },

  { id: 22, kind: "kreuzung", section: "weinberge", name: "Weinbergkreuz" },
  { id: 23, kind: "muenze", section: "weinberge", name: "Kelter", coins: 10 },
  { id: 24, kind: "falle", section: "weinberge", name: "Rebsturz", coins: -15 },
  { id: 25, kind: "shop", section: "weinberge", name: "Winzerhäusle" },
  { id: 26, kind: "abkuerzung", section: "weinberge", name: "Hohlweg", to: 31 },
  { id: 27, kind: "ereignis", section: "weinberge", name: "Aussichtspunkt" },
  { id: 28, kind: "muenze", section: "weinberge", name: "Weinfest", coins: 10 },
  { id: 29, kind: "geist", section: "weinberge", name: "Alter Keller" },
  { id: 30, kind: "stern", section: "weinberge", name: "Stern über den Reben" },
  { id: 31, kind: "muenze", section: "weinberge", name: "Traubenpresse", coins: 5 },
  { id: 32, kind: "duell", section: "weinberge", name: "Winzerduell" },

  { id: 33, kind: "ruhe", section: "heilbronn", name: "Bahnhofsvorplatz" },
  { id: 34, kind: "muenze", section: "heilbronn", name: "Kilianskirche", coins: 10 },
  { id: 35, kind: "minispiel-duell", section: "heilbronn", name: "Rathausplatz" },
  { id: 36, kind: "shop", section: "heilbronn", name: "Souvenirladen" },
  { id: 37, kind: "sackgasse", section: "heilbronn", name: "Hinterhof", to: 34 },
  { id: 38, kind: "ereignis", section: "heilbronn", name: "Stadtbibliothek" },
  { id: 39, kind: "muenze", section: "heilbronn", name: "Hafenpromenade", coins: 15 },
  { id: 40, kind: "falle", section: "heilbronn", name: "Pflasterloch", coins: -10 },
  { id: 41, kind: "stern", section: "heilbronn", name: "Stern am Turm" },
  { id: 42, kind: "geist", section: "heilbronn", name: "Turmgeist" },
  { id: 43, kind: "ereignis", section: "heilbronn", name: "Neckarbogen" },
];

export function tileAt(index: number): Tile {
  const tile = BOARD[((index % BOARD_SIZE) + BOARD_SIZE) % BOARD_SIZE];
  if (!tile) throw new Error(`Kein Feld an Position ${index}.`);
  return tile;
}

/** Rundkurs: nach 44 Schritten ist man wieder am Anfang. */
export function step(from: number, steps: number): number {
  return ((from + steps) % BOARD_SIZE + BOARD_SIZE) % BOARD_SIZE;
}

export function shortcutTiles(): Tile[] {
  return BOARD.filter((tile) => tile.kind === "abkuerzung");
}

export function deadEndTiles(): Tile[] {
  return BOARD.filter((tile) => tile.kind === "sackgasse");
}

export function crossingTiles(): Tile[] {
  return BOARD.filter((tile) => tile.kind === "kreuzung");
}

export function shopTiles(): Tile[] {
  return BOARD.filter((tile) => tile.kind === "shop");
}

export function starTiles(): Tile[] {
  return BOARD.filter((tile) => tile.kind === "stern");
}
