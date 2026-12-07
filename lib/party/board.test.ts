import { describe, expect, it } from "vitest";
import {
  BOARD,
  BOARD_SIZE,
  SECTION_RANGES,
  step,
  tileAt,
  crossingTiles,
  deadEndTiles,
  shortcutTiles,
  shopTiles,
  starTiles,
} from "./board";
import type { Tile } from "./board";

/** Alle Felder, die man von `from` aus mit Würfen 1–10 erreicht – inklusive Umleitungen. */
function reachableFrom(from: number): Set<number> {
  const seen = new Set<number>([from]);
  const queue = [from];
  while (queue.length > 0) {
    const position = queue.shift()!;
    for (let roll = 1; roll <= 10; roll += 1) {
      const landing = step(position, roll);
      if (!seen.has(landing)) {
        seen.add(landing);
        queue.push(landing);
      }
      const tile = tileAt(landing);
      if ((tile.kind === "abkuerzung" || tile.kind === "sackgasse") && tile.to !== undefined) {
        const after = tile.to;
        if (!seen.has(after)) {
          seen.add(after);
          queue.push(after);
        }
      }
    }
  }
  return seen;
}

describe("Brett", () => {
  it("hat 44 Felder ohne Lücke", () => {
    expect(BOARD).toHaveLength(BOARD_SIZE);
    expect(BOARD_SIZE).toBe(44);
    BOARD.forEach((tile, index) => expect(tile.id).toBe(index));
  });

  it("hat vier Abschnitte mit je einem Sternfeld und einem Shop", () => {
    expect(SECTION_RANGES).toHaveLength(4);
    for (const range of SECTION_RANGES) {
      const tiles = BOARD.filter((tile) => tile.section === range.id);
      expect(tiles).toHaveLength(11);
      expect(tiles.filter((tile) => tile.kind === "stern")).toHaveLength(1);
      expect(tiles.filter((tile) => tile.kind === "shop")).toHaveLength(1);
    }
    expect(starTiles()).toHaveLength(4);
    expect(shopTiles()).toHaveLength(4);
  });

  it("hat zwei Abkürzungen, zwei Sackgassen und zwei Kreuzungen", () => {
    expect(shortcutTiles()).toHaveLength(2);
    expect(deadEndTiles()).toHaveLength(2);
    expect(crossingTiles()).toHaveLength(2);
  });

  it("lässt Abkürzungen nur vorwärts gehen und Sackgassen nur zurück", () => {
    for (const tile of shortcutTiles()) {
      expect(tile.to).toBeDefined();
      expect(tile.to!).toBeGreaterThan(tile.id);
      expect(tile.to! - tile.id).toBeGreaterThanOrEqual(2);
    }
    for (const tile of deadEndTiles()) {
      expect(tile.to).toBeDefined();
      expect(tile.to!).toBeLessThan(tile.id);
    }
  });

  it("führt nicht in eine Endlosschleife über Abkürzungen", () => {
    // Jede Abkürzung landet auf einem normalen Feld, nicht wieder auf einer Abkürzung.
    for (const tile of [...shortcutTiles(), ...deadEndTiles()]) {
      const target = tileAt(tile.to!);
      expect(target.kind).not.toBe("abkuerzung");
      expect(target.kind).not.toBe("sackgasse");
    }
    const reached = reachableFrom(0);
    expect(reached.size).toBe(BOARD_SIZE);
  });

  it("schließt den Rundkurs nach 44 Schritten", () => {
    let position = 0;
    for (let index = 0; index < BOARD_SIZE; index += 1) position = step(position, 1);
    expect(position).toBe(0);
    expect(step(0, BOARD_SIZE)).toBe(0);
    expect(step(43, 1)).toBe(0);
  });

  it("lässt jede Figur jedes Feld erreichen", () => {
    for (let seat = 0; seat < 8; seat += 1) {
      const start = (seat * 5) % BOARD_SIZE;
      const reached = reachableFrom(start);
      expect(reached.size).toBe(BOARD_SIZE);
      for (let field = 0; field < BOARD_SIZE; field += 1) {
        expect(reached.has(field)).toBe(true);
      }
    }
  });

  it("kennt alle geforderten Feldtypen", () => {
    const kinds = new Set<Tile["kind"]>(BOARD.map((tile) => tile.kind));
    for (const kind of [
      "muenze",
      "ereignis",
      "stern",
      "shop",
      "minispiel-duell",
      "falle",
      "schleuse",
      "ruhe",
      "duell",
      "geist",
    ] as const) {
      expect(kinds.has(kind)).toBe(true);
    }
  });
});
