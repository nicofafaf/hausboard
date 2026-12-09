import { describe, expect, it } from "vitest";
import {
  BRETT_CAMERA_ELEVATION,
  BRETT_CAMERA_FOV,
  BRETT_FIELD_SIZE,
  BRETT_QUARTER_TILE,
  brettCameraMoveMs,
  brettCameraPose,
  brettFields,
  brettGoalPoint,
  brettLandmarks,
  brettLayout,
  brettPathSegments,
  brettRivers,
  brettStartPoint,
  brettTerraces,
  planBrett,
  planForQualityStep,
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
  it("legt 20 Felder auf fünf Viertel", () => {
    const fields = brettFields();
    expect(fields).toHaveLength(20);
    for (const quarter of BOARD_QUARTERS) {
      expect(fields.filter((field) => field.quarter === quarter.id)).toHaveLength(4);
    }
    expect(brettStartPoint()).not.toEqual(brettGoalPoint());
  });

  it("gibt jedem Viertel eine Terrasse mit eigener Höhe und Farbe", () => {
    const terraces = brettTerraces();
    expect(terraces).toHaveLength(5);
    const heights = terraces.map((terrace) => terrace.height);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0.002);
    expect(Math.max(...heights)).toBeLessThanOrEqual(0.006);
    expect(new Set(terraces.map((terrace) => terrace.color)).size).toBe(5);
  });

  it("führt den Weg ohne Lücke von Start bis Finale", () => {
    const segments = brettPathSegments();
    expect(segments.filter((segment) => !segment.shortcut)).toHaveLength(19);
    expect(segments.filter((segment) => segment.shortcut)).toHaveLength(2);
    const fields = brettFields();
    for (let index = 0; index < fields.length - 1; index += 1) {
      const edge = segments.find(
        (segment) => !segment.shortcut && segment.from.x === fields[index].x && segment.from.z === fields[index].z,
      );
      expect(edge).toBeTruthy();
    }
  });

  it("trennt die Hälften mit einem Fluss", () => {
    const rivers = brettRivers();
    expect(rivers.length).toBeGreaterThanOrEqual(1);
    expect(rivers[0].width).toBeGreaterThan(0.9);
  });

  it("stellt Gebäude und zwei Wegweiser als Kulisse", () => {
    const kinds = brettLandmarks().map((landmark) => landmark.kind);
    expect(kinds).toContain("rathaus");
    expect(kinds).toContain("turm");
    expect(kinds).toContain("schleuse");
    expect(kinds).toContain("tresen");
    expect(kinds.filter((kind) => kind === "baum").length).toBeGreaterThanOrEqual(4);
    expect(kinds.filter((kind) => kind === "schild-neckarsteg")).toHaveLength(1);
    expect(kinds.filter((kind) => kind === "schild-wartberg")).toHaveLength(1);
  });

  it("zeigt eine Plattform groß genug und füllt die Fläche", () => {
    const canvasWidth = 1118;
    const aspect = canvasWidth / 461;
    const overview = brettCameraPose(null, aspect, "uebersicht");
    const distance = Math.hypot(overview.position[1], overview.position[2]);
    const halfFov = Math.atan(Math.tan((BRETT_CAMERA_FOV * Math.PI) / 180 / 2) * aspect);
    const visibleWidth = 2 * Math.tan(halfFov) * distance;
    expect((BRETT_FIELD_SIZE / visibleWidth) * canvasWidth).toBeGreaterThanOrEqual(70);
    expect((BRETT_FIELD_SIZE / visibleWidth) * canvasWidth).toBeLessThanOrEqual(95);

    const section = brettCameraPose({ x: 0.1, z: 0 }, aspect, "abschnitt");
    expect(Math.hypot(section.position[1], section.position[2])).toBeLessThan(distance);
    expect(BRETT_CAMERA_ELEVATION).toBeCloseTo((40 * Math.PI) / 180, 6);
  });

  it("plant im TV-Budget", () => {
    const tv = planBrett("tv");
    expect(tv.triangles).toBeLessThan(140000);
    expect(tv.drawCalls).toBeLessThan(90);
    expect(tv.counts.wuerfel).toBe(1);
    expect(tv.counts["viertel-heilbronn"]).toBeUndefined();
    expect(tv.counts["finale-schleuse-horkheim"]).toBe(1);
    expect(tv.counts["shop-tresen-weindorf"]).toBe(1);
    expect(tv.counts["taler"]).toBeUndefined();
  });

  it("lässt die Sparstufe wirklich Requisiten weg", () => {
    const full = planBrett("tv");
    const lean = planForQualityStep(full, 3);
    expect(lean.triangles).toBeLessThan(full.triangles);
    const count = (plan: typeof full) =>
      Object.values(plan.counts).reduce((total, value) => total + (value ?? 0), 0);
    expect(count(lean)).toBeLessThan(count(full));
    expect(brettCameraMoveMs("tv", false)).toBe(500);
    expect(brettCameraMoveMs("phone", false)).toBe(0);
  });

  it("setzt Figuren auf ihr Feld", () => {
    const layout = brettLayout(view, planBrett("tv"));
    expect(layout.fields).toHaveLength(20);
    expect(layout.figures).toHaveLength(3);
    expect(layout.figures[0].nodeId).toBe("local-marktplatz");
    expect(layout.figures[1].active).toBe(true);
    expect(layout.figures[0].y).toBeGreaterThanOrEqual(0.002);
    expect(layout.path).toHaveLength(21);
    expect(BRETT_QUARTER_TILE["neckarsulm-mitte"]).toBe("viertel-neckarsulm-mitte");
  });
});
