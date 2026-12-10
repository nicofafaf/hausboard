import { describe, expect, it } from "vitest";
import { BOARD_NODES, BOARD_SHORTCUT_COST, boardJunctions } from "./board-graph";
import {
  BOARD_STAGE_HEIGHT,
  BOARD_STAGE_POSITIONS,
  BOARD_STAGE_QUARTERS,
  BOARD_STAGE_WIDTH,
  stageCamera,
  stageEdges,
  stageIsComplete,
  stageLabel,
  stagePoint,
  tokenOffset,
} from "./board-stage";

describe("FamilieParty – Bühne", () => {
  it("hat für jeden der 20 Knoten genau eine Bühnenposition", () => {
    expect(BOARD_NODES).toHaveLength(20);
    expect(Object.keys(BOARD_STAGE_POSITIONS)).toHaveLength(20);
    expect(stageIsComplete()).toBe(true);
  });

  it("hält alle Positionen innerhalb der Bühne", () => {
    for (const node of BOARD_NODES) {
      const point = stagePoint(node.id);
      expect(point.x).toBeGreaterThan(0);
      expect(point.y).toBeGreaterThan(0);
      expect(point.x).toBeLessThan(BOARD_STAGE_WIDTH);
      expect(point.y).toBeLessThan(BOARD_STAGE_HEIGHT);
    }
  });

  it("führt jede Kante als Pfad und markiert beide Shortcuts", () => {
    const edges = stageEdges();
    expect(edges).toHaveLength(21);
    expect(edges.filter((edge) => edge.shortcut)).toHaveLength(2);
    expect(edges.filter((edge) => edge.path.startsWith("M "))).toHaveLength(21);
    expect(new Set(edges.map((edge) => `${edge.from}->${edge.to}`)).size).toBe(21);
  });

  it("kennt die beiden Gabelungen und ihre Shortcut-Kosten", () => {
    const junctions = boardJunctions().map((node) => node.id);
    expect(junctions).toEqual(["local-stadtpark", "local-bukowski"]);
    const shortcuts = stageEdges().filter((edge) => edge.shortcut);
    expect(shortcuts.map((edge) => `${edge.from}->${edge.to}`)).toEqual([
      "local-stadtpark->local-scheuerberg",
      "local-bukowski->schluesselfund-rostig",
    ]);
    expect(BOARD_SHORTCUT_COST).toBe(2);
  });

  it("verteilt fünf Viertel ohne Überlappung auf die Bühne", () => {
    expect(BOARD_STAGE_QUARTERS).toHaveLength(5);
    for (const quarter of BOARD_STAGE_QUARTERS) {
      expect(quarter.x + quarter.width).toBeLessThanOrEqual(BOARD_STAGE_WIDTH);
      expect(quarter.y + quarter.height).toBeLessThanOrEqual(BOARD_STAGE_HEIGHT);
    }
  });

  it("gibt jedem Feld einen kurzen, lesbaren Namen", () => {
    for (const node of BOARD_NODES) {
      const label = stageLabel(node.id);
      expect(label.length).toBeGreaterThan(2);
      expect(label.length).toBeLessThanOrEqual(18);
    }
  });

  it("hält die Kamera innerhalb der Bühne", () => {
    for (const node of BOARD_NODES) {
      const camera = stageCamera(node.id);
      expect(camera.x).toBeGreaterThanOrEqual(0);
      expect(camera.y).toBeGreaterThanOrEqual(0);
      expect(camera.x).toBeLessThanOrEqual(BOARD_STAGE_WIDTH);
      expect(camera.y).toBeLessThanOrEqual(BOARD_STAGE_HEIGHT);
    }
    expect(stageCamera(null)).toEqual({
      x: BOARD_STAGE_WIDTH / 2,
      y: BOARD_STAGE_HEIGHT / 2,
      zoom: 1,
    });
  });

  it("setzt Figuren auf einem Feld auseinander", () => {
    expect(tokenOffset(0, 1)).toEqual({ x: 0, y: 0 });
    const two = [tokenOffset(0, 2), tokenOffset(1, 2)];
    expect(two[0]).not.toEqual(two[1]);
    expect(Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y)).toBeGreaterThan(10);
  });
});
