import { describe, expect, it } from "vitest";
import {
  BRETT_CAMERA_ELEVATION,
  BRETT_CAMERA_FOV,
  BRETT_FIELD_SIZE,
  BRETT_QUARTER_TILE,
  brettBoardSize,
  brettBridges,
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
import { BRETT_WASSER_Y, kursBahn } from "./brett-kurs";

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
    // Kein Raster: kein Feld teilt sich eine Reihe oder Spalte mit dem Nachbarn.
    expect(new Set(fields.map((field) => `${field.x.toFixed(2)}|${field.z.toFixed(2)}`)).size).toBe(20);
  });

  it("gibt jedem Viertel eine Fläche mit eigener Höhe und Farbe", () => {
    const terraces = brettTerraces();
    expect(terraces).toHaveLength(5);
    const heights = terraces.map((terrace) => terrace.height);
    expect(Math.min(...heights)).toBeGreaterThan(BRETT_WASSER_Y);
    expect(Math.max(...heights)).toBeLessThan(0.08);
    expect(new Set(terraces.map((terrace) => terrace.color)).size).toBe(5);
  });

  it("führt den Weg ohne Lücke von Start bis Finale", () => {
    const segments = brettPathSegments();
    expect(segments.filter((segment) => !segment.shortcut)).toHaveLength(19);
    expect(segments.filter((segment) => segment.shortcut)).toHaveLength(2);
    const bahn = kursBahn(400);
    for (const segment of segments.filter((entry) => !entry.shortcut)) {
      const mitte = { x: (segment.from.x + segment.to.x) / 2, z: (segment.from.z + segment.to.z) / 2 };
      const nah = bahn.some((punkt) => Math.hypot(punkt.x - mitte.x, punkt.z - mitte.z) < 0.07);
      expect(nah).toBe(true);
    }
  });

  it("quert den Neckar auf zwei Brücken", () => {
    const rivers = brettRivers();
    expect(rivers.length).toBeGreaterThanOrEqual(1);
    expect(rivers[0].width).toBeGreaterThan(0.9);
    const bridges = brettBridges();
    expect(bridges).toHaveLength(2);
    for (const bridge of bridges) {
      expect(bridge.deckY).toBeGreaterThan(BRETT_WASSER_Y);
      expect(bridge.laenge).toBeGreaterThan(0.2);
    }
  });

  it("stellt Heilbronner Motive am Weg und zwei Wegweiser auf", () => {
    const landmarks = brettLandmarks();
    const kinds = landmarks.map((landmark) => landmark.kind);
    expect(kinds).toContain("rathaus");
    expect(kinds).toContain("backstein");
    expect(kinds).toContain("turm");
    expect(kinds).toContain("schleuse");
    expect(kinds).toContain("tresen");
    expect(kinds).toContain("weinberg");
    expect(kinds.filter((kind) => kind === "baum").length).toBeGreaterThanOrEqual(4);
    expect(kinds.filter((kind) => kind === "schild-neckarsteg")).toHaveLength(1);
    expect(kinds.filter((kind) => kind === "schild-wartberg")).toHaveLength(1);

    // Jedes Motiv liegt am Weg, die meisten direkt daneben; nur der Wartberg
    // und der Rückraum stehen bewusst hinter der Weglinie.
    const felder = brettFields();
    const abstaende = landmarks.map((landmark) =>
      Math.min(...felder.map((feld) => Math.hypot(feld.x - landmark.x, feld.z - landmark.z))),
    );
    expect(Math.max(...abstaende)).toBeLessThan(0.3);
    expect(abstaende.filter((abstand) => abstand < 0.16).length).toBeGreaterThanOrEqual(12);
  });

  it("zeigt eine Plattform groß genug und hält den Horizont flach", () => {
    const canvasWidth = 1118;
    const aspect = canvasWidth / 461;
    const overview = brettCameraPose(null, aspect, "uebersicht");
    const distance = Math.hypot(overview.position[1], overview.position[2]);
    const halfFov = Math.atan(Math.tan((BRETT_CAMERA_FOV * Math.PI) / 180 / 2) * aspect);
    const visibleWidth = 2 * Math.tan(halfFov) * distance;
    expect((BRETT_FIELD_SIZE / visibleWidth) * canvasWidth).toBeGreaterThanOrEqual(60);
    expect((BRETT_FIELD_SIZE / visibleWidth) * canvasWidth).toBeLessThanOrEqual(95);

    const section = brettCameraPose({ x: 0.1, z: 0 }, aspect, "abschnitt");
    const nah = brettCameraPose({ x: 0.1, z: 0 }, aspect, "abschnitt", 1.12);
    expect(Math.hypot(section.position[1], section.position[2])).toBeLessThan(distance);
    expect(Math.hypot(nah.position[1], nah.position[2])).toBeLessThan(
      Math.hypot(section.position[1], section.position[2]),
    );
    // 32 bis 36 Grad: flacher als vorher, der Horizont ist sichtbar.
    const grad = (BRETT_CAMERA_ELEVATION * 180) / Math.PI;
    expect(grad).toBeGreaterThanOrEqual(32);
    expect(grad).toBeLessThanOrEqual(36);
  });

  it("zeigt das ganze Brett bei 1280×720 und 1920×1080", () => {
    const board = brettBoardSize();
    for (const [width, height] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const aspect = width / height;
      const pose = brettCameraPose(null, aspect, "uebersicht");
      const distance = Math.hypot(pose.position[1], pose.position[2]);
      const vertical = (BRETT_CAMERA_FOV * Math.PI) / 180;
      const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
      const visibleWidth = 2 * Math.tan(horizontal / 2) * distance;
      const visibleDepth =
        (2 * Math.tan(vertical / 2) * distance) / Math.cos(BRETT_CAMERA_ELEVATION);
      expect(visibleWidth).toBeGreaterThanOrEqual(board.width);
      expect(visibleDepth).toBeGreaterThanOrEqual(board.depth);
    }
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
    expect(brettCameraMoveMs("tv", false)).toBe(340);
    expect(brettCameraMoveMs("phone", false)).toBe(0);
  });

  it("setzt Figuren auf ihr Feld", () => {
    const layout = brettLayout(view, planBrett("tv"));
    expect(layout.fields).toHaveLength(20);
    expect(layout.figures).toHaveLength(3);
    expect(layout.figures[0].nodeId).toBe("local-marktplatz");
    expect(layout.figures[1].active).toBe(true);
    expect(layout.figures[0].y).toBeGreaterThan(BRETT_WASSER_Y);
    expect(layout.path).toHaveLength(21);
    expect(layout.bridges).toHaveLength(2);
    expect(layout.finale?.asset).toBe("finale-schleuse-horkheim");
    expect(BRETT_QUARTER_TILE["neckarsulm-mitte"]).toBe("viertel-neckarsulm-mitte");
  });
});
