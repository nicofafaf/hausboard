import { describe, expect, it } from "vitest";
import {
  RALLYE_COLUMNS,
  RALLYE_GOAL_INDEX,
  RALLYE_ROWS,
  RALLYE_TILES,
  cellCenter,
  rallyeStations,
  ringCells,
  tileAt,
} from "./board";
import { AREA_ARCHETYPE } from "../../house";

const TYPES = ["start", "aufgabe", "ereignis", "tausch", "bonus", "minispiel", "ziel"];

describe("Hausrallye-Brett", () => {
  it("hat 30 bis 40 Kacheln", () => {
    expect(RALLYE_TILES.length).toBeGreaterThanOrEqual(30);
    expect(RALLYE_TILES.length).toBeLessThanOrEqual(40);
  });

  it("hat keine Lücke in der Nummerierung", () => {
    expect(RALLYE_TILES.map((tile) => tile.index)).toEqual(
      RALLYE_TILES.map((_, index) => index),
    );
  });

  it("hat genau eine Start- und eine Zielkachel, am Anfang und am Ende", () => {
    const starts = RALLYE_TILES.filter((tile) => tile.type === "start");
    const goals = RALLYE_TILES.filter((tile) => tile.type === "ziel");
    expect(starts).toHaveLength(1);
    expect(goals).toHaveLength(1);
    expect(starts[0].index).toBe(0);
    expect(goals[0].index).toBe(RALLYE_TILES.length - 1);
    expect(RALLYE_GOAL_INDEX).toBe(RALLYE_TILES.length - 1);
  });

  it("gibt jeder Kachel einen Namen und einen gültigen Typ", () => {
    for (const tile of RALLYE_TILES) {
      expect(tile.name.trim().length).toBeGreaterThan(2);
      expect(TYPES).toContain(tile.type);
    }
  });

  it("zeigt jeden Bereich höchstens einmal als Station", () => {
    const areas = RALLYE_TILES.filter((tile) => tile.areaId).map((tile) => tile.areaId!);
    expect(new Set(areas).size).toBe(areas.length);
  });

  it("nennt nur bekannte Bereiche aus dem Hauskatalog", () => {
    for (const tile of RALLYE_TILES) {
      if (!tile.areaId) continue;
      expect(Object.keys(AREA_ARCHETYPE)).toContain(tile.areaId);
    }
  });

  it("führt in der Reihenfolge Flur → Küche → Wohnen → Garten → Hobby → Bad", () => {
    expect(rallyeStations().map((station) => station.areaId)).toEqual([
      "flur",
      "kueche",
      "wohnzimmer",
      "garten",
      "hobbyraum",
      "bad_sn",
    ]);
  });

  it("verteilt die Kacheltypen auf das ganze Brett", () => {
    const counts = RALLYE_TILES.reduce<Record<string, number>>((sum, tile) => {
      sum[tile.type] = (sum[tile.type] ?? 0) + 1;
      return sum;
    }, {});
    for (const type of TYPES) {
      expect(counts[type] ?? 0).toBeGreaterThan(0);
    }
  });

  it("legt den Rundweg ohne Überlappung ins Raster", () => {
    const cells = ringCells(RALLYE_TILES.length);
    expect(cells).toHaveLength(RALLYE_TILES.length);
    const seen = new Set(cells.map((cell) => `${cell.row}:${cell.col}`));
    expect(seen.size).toBe(cells.length);
    for (const cell of cells) {
      expect(cell.row).toBeGreaterThanOrEqual(0);
      expect(cell.row).toBeLessThan(RALLYE_ROWS);
      expect(cell.col).toBeGreaterThanOrEqual(0);
      expect(cell.col).toBeLessThan(RALLYE_COLUMNS);
    }
  });

  it("rechnet Mittelpunkte in Prozent der Brettfläche", () => {
    const [first] = ringCells(1);
    const center = cellCenter(first);
    expect(center.left).toBeGreaterThan(0);
    expect(center.left).toBeLessThan(100);
    expect(center.top).toBeGreaterThan(0);
    expect(center.top).toBeLessThan(100);
  });

  it("liefert für unbekannte Indizes nichts", () => {
    expect(tileAt(999)).toBeNull();
    expect(tileAt(0)?.type).toBe("start");
  });
});
