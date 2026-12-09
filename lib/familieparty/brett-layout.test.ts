import { describe, expect, it } from "vitest";
import {
  BRETT_CAMERA_FOV,
  BRETT_QUARTER_TILE,
  brettCameraMoveMs,
  brettCameraPose,
  brettLayout,
  planBrett,
  planForQualityStep,
  stageToWorld,
  worldToStage,
  type BrettBoardView,
} from "./brett-layout";
import { BOARD_QUARTERS } from "./board-graph";

const view: BrettBoardView = {
  players: [
    { id: "p:1", name: "Ada", position: "local-marktplatz" },
    { id: "p:2", name: "Bo", position: "local-marktplatz" },
    { id: "p:3", name: "Cleo", position: "local-museum" },
  ],
  goal: "local-schleuse-horkheim",
  activeId: "p:2",
  die: 4,
};

describe("brett-layout", () => {
  it("rechnet Bühnenpixel in Meter um", () => {
    expect(stageToWorld({ x: 600, y: 380 })).toEqual({ x: 0, z: 0 });
    const corner = stageToWorld({ x: 1200, y: 760 });
    expect(corner.x).toBeCloseTo(0.6, 6);
    expect(corner.z).toBeCloseTo(0.38, 6);
    const back = worldToStage(corner);
    expect(back.x).toBeCloseTo(1200, 6);
    expect(back.y).toBeCloseTo(760, 6);
  });

  it("plant im TV-Budget und im Handy-Budget", () => {
    const tv = planBrett("tv");
    expect(tv.triangles).toBeLessThanOrEqual(tv.budget.maxTriangles);
    expect(tv.drawCalls).toBeLessThanOrEqual(tv.budget.maxDrawCalls);
    expect(tv.counts.wuerfel).toBe(1);
    expect(tv.counts.taler).toBe(1);
    expect(tv.counts.schluessel).toBe(1);
    expect(tv.counts["finale-schleuse-horkheim"]).toBe(1);

    const phone = planBrett("phone");
    expect(phone.silhouettes).toContain("taler");
    expect(tv.silhouettes).toHaveLength(0);
    expect(phone.triangles).toBeLessThanOrEqual(phone.budget.maxTriangles);
    expect(phone.drawCalls).toBeLessThanOrEqual(phone.budget.maxDrawCalls);
    expect(phone.counts.wuerfel).toBe(1);
  });

  it("reduziert Requisiten bei einer Sparstufe", () => {
    const full = planBrett("tv");
    const lean = planForQualityStep(full, 2);
    const sum = (plan: typeof full) =>
      Object.values(plan.counts).reduce((total, count) => total + (count ?? 0), 0);
    expect(sum(lean)).toBeLessThanOrEqual(sum(full));
  });

  it("kennt für jedes Viertel eine Kachel", () => {
    for (const quarter of BOARD_QUARTERS) {
      expect(BRETT_QUARTER_TILE[quarter.id]).toBeTruthy();
    }
  });

  it("setzt die zwanzig Felder und die Figuren", () => {
    const layout = brettLayout(view, planBrett("tv"));
    expect(layout.fields).toHaveLength(20);
    expect(layout.quarters).toHaveLength(5);
    expect(layout.figures).toHaveLength(3);
    expect(layout.figures[0].nodeId).toBe("local-marktplatz");
    expect(layout.figures[0].active).toBe(false);
    expect(layout.figures[1].active).toBe(true);
    // Zwei Figuren auf einem Feld stehen versetzt.
    const distance = Math.hypot(
      layout.figures[0].x - layout.figures[1].x,
      layout.figures[0].z - layout.figures[1].z,
    );
    expect(distance).toBeGreaterThan(0.01);
    expect(layout.dice?.asset).toBe("wuerfel");
    expect(layout.silhouettes).toHaveLength(0);
    expect(layout.coins[0]?.asset).toBe("taler");
    expect(layout.key?.asset).toBe("schluessel");
    expect(layout.finale?.asset).toBe("finale-schleuse-horkheim");
    // Ein InstancedMesh je Viertel, zusammen alle 20 Felder.
    expect(layout.tiles).toHaveLength(5);
    expect(layout.tiles.flatMap((group) => group.placements)).toHaveLength(20);
    expect(new Set(layout.tiles.map((group) => group.asset)).size).toBe(5);
  });

  it("hält die Kamera bei 30° und ohne Dauerbewegung", () => {
    expect(BRETT_CAMERA_FOV).toBe(30);
    const overview = brettCameraPose(null);
    expect(overview.position[1]).toBeGreaterThan(0);
    // Schmale Fläche: weiter weg, damit das Brett nicht abschneidet.
    const narrow = brettCameraPose(null, 1);
    const wide = brettCameraPose(null, 1.9);
    expect(narrow.position[2]).toBeGreaterThan(wide.position[2]);
    const focus = brettCameraPose({ x: 0.2, z: -0.1 });
    expect(focus.target[0]).toBeCloseTo(0.2, 6);
    expect(focus.position[2]).toBeGreaterThan(focus.target[2]);
    expect(brettCameraMoveMs("tv", false)).toBe(500);
    expect(brettCameraMoveMs("phone", false)).toBe(0);
    expect(brettCameraMoveMs("tv", true)).toBe(0);
  });
});
