import { BOARD_EDGES, BOARD_NODES, BOARD_QUARTERS, type BoardQuarterId } from "./board-graph";
import { BRETT_BUDGETS, BRETT_QUALITY_LADDER, type BrettBudget, type BrettProfile } from "./brett-budget";
import { brettAsset, type BrettAssetId } from "./brett-assets";

/**
 * FamilieParty – das 3D-Brett als kleine Landschaft.
 *
 * Nord- und Südufer liegen als Terrassen am Neckar, der als Band in der Mitte
 * durchläuft. Jedes der fünf Viertel hat eigene Höhe und Bodenfarbe. Der Weg
 * führt als Messingband von Start bis Finale, mit Trittsteinen an jedem Feld
 * und zwei Abkürzungen mit Wegweiser.
 *
 * Maße in Metern, Positionen relativ zur Brettmitte.
 */

export type BrettCameraMode = "abschnitt" | "uebersicht";

/** Kantenlänge einer Feld-Plattform. */
export const BRETT_FIELD_SIZE = 0.09;
/** Sichtbare Breite im Ausschnitt. */
export const BRETT_SECTION_WIDTH = 0.6;
export const BRETT_CAMERA_FOV = 30;
/** Kamera-Neigung über der Fläche: 40 Grad. */
export const BRETT_CAMERA_ELEVATION = (40 * Math.PI) / 180;
export const BRETT_PATH_WIDTH = 0.011;
/** Dicke der Terrassen-Platte; die Höhen staffeln sich von 2 bis 6 mm. */
export const BRETT_TERRACE_DEPTH = 0.24;

/** Gedämpfte Bodenfarben: Wiese, Schiefer, Sandstein, Acker, Flussufer. */
export const BRETT_QUARTER_COLORS: Readonly<Record<BoardQuarterId, string>> = {
  "neckarsulm-mitte": "#3f5a48",
  "neckarsulm-sued": "#4a5763",
  heilbronn: "#6a5741",
  boeckingen: "#5a4a3a",
  horkheim: "#3d5a58",
};

interface QuarterBlock {
  col: number;
  row: number;
  height: number;
  order: ReadonlyArray<readonly [number, number]>;
}

/** Blockraster: drei Viertel am Nordufer, zwei am Südufer. Höhe 2 bis 6 mm. */
const QUARTER_BLOCK: Readonly<Record<BoardQuarterId, QuarterBlock>> = {
  "neckarsulm-mitte": { col: 0, row: 0, height: 0.002, order: [[-1, -1], [-1, 1], [1, 1], [1, -1]] },
  "neckarsulm-sued": { col: 1, row: 0, height: 0.003, order: [[-1, -1], [-1, 1], [1, 1], [1, -1]] },
  heilbronn: { col: 2, row: 0, height: 0.004, order: [[-1, -1], [-1, 1], [1, 1], [1, -1]] },
  boeckingen: { col: 2, row: 1, height: 0.005, order: [[1, -1], [1, 1], [-1, 1], [-1, -1]] },
  horkheim: { col: 1, row: 1, height: 0.006, order: [[1, -1], [1, 1], [-1, 1], [-1, -1]] },
};

const BLOCK_X = 0.3;
const BLOCK_Z = 0.165;
const FIELD_DX = 0.072;
const FIELD_DZ = 0.06;
const TERRACE_WIDTH = 0.285;

export interface BrettPoint {
  x: number;
  z: number;
}

export interface BrettField {
  id: string;
  index: number;
  quarter: BoardQuarterId;
  effect: string;
  x: number;
  z: number;
  y: number;
}

export interface BrettTerrace {
  id: BoardQuarterId;
  color: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
}

export interface BrettRiverBand {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface BrettPathSegment {
  from: BrettPoint;
  to: BrettPoint;
  fromY: number;
  toY: number;
  shortcut: boolean;
}

export type BrettLandmarkKind =
  | "rathaus"
  | "turm"
  | "schleuse"
  | "tresen"
  | "baum"
  | "kiste"
  | "schild-neckarsteg"
  | "schild-wartberg";

export interface BrettLandmark {
  kind: BrettLandmarkKind;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
  y: number;
}

export interface BrettPlacement {
  asset: BrettAssetId;
  x: number;
  z: number;
  rotationY: number;
  y?: number;
}

export interface BrettFigurePlacement {
  id: string;
  name: string;
  x: number;
  z: number;
  y: number;
  nodeId: string;
  active: boolean;
}

export interface BrettBoardView {
  players: readonly { id: string; name: string; position: string }[];
  goal: string;
  activeId: string | null;
  die: number | null;
}

export interface BrettLayout {
  fields: BrettField[];
  terraces: BrettTerrace[];
  rivers: BrettRiverBand[];
  path: BrettPathSegment[];
  landmarks: BrettLandmark[];
  figures: BrettFigurePlacement[];
  dice: BrettPlacement | null;
  coins: BrettPlacement[];
  silhouettes: BrettPlacement[];
  key: BrettPlacement | null;
  finale: BrettPlacement | null;
  start: BrettPoint;
  goal: BrettPoint;
  board: { width: number; depth: number };
}

const byNodeId = new Map(BOARD_NODES.map((node) => [node.id, node]));
const ORDER = new Map(
  BOARD_QUARTERS.map((quarter) => [
    quarter.id,
    BOARD_NODES.filter((node) => node.quarter === quarter.id).map((node) => node.id),
  ]),
);

function blockCenter(quarter: BoardQuarterId): BrettPoint {
  const block = QUARTER_BLOCK[quarter];
  return {
    x: (block.col - 1) * BLOCK_X,
    z: (block.row === 0 ? -1 : 1) * BLOCK_Z,
  };
}

/** Alle Felder in Laufreihenfolge; Position aus Block und Ecke. */
export function brettFields(): BrettField[] {
  return BOARD_NODES.map((node) => {
    const block = QUARTER_BLOCK[node.quarter];
    const center = blockCenter(node.quarter);
    const indexInQuarter = ORDER.get(node.quarter)?.indexOf(node.id) ?? 0;
    const corner = block.order[indexInQuarter] ?? [0, 0];
    return {
      id: node.id,
      index: node.index,
      quarter: node.quarter,
      effect: node.effect.kind,
      x: center.x + corner[0] * FIELD_DX,
      z: center.z + corner[1] * FIELD_DZ,
      y: block.height,
    };
  });
}

export function brettFieldWorld(id: string): BrettPoint | null {
  const field = brettFields().find((entry) => entry.id === id);
  return field ? { x: field.x, z: field.z } : null;
}

export function brettStartPoint(): BrettPoint {
  const field = brettFields()[0];
  return { x: field.x, z: field.z };
}

export function brettGoalPoint(): BrettPoint {
  const fields = brettFields();
  const field = fields[fields.length - 1];
  return { x: field.x, z: field.z };
}

export function brettTerraces(): BrettTerrace[] {
  return BOARD_QUARTERS.map((quarter) => {
    const block = QUARTER_BLOCK[quarter.id];
    const center = blockCenter(quarter.id);
    return {
      id: quarter.id,
      color: BRETT_QUARTER_COLORS[quarter.id],
      x: center.x,
      z: center.z,
      width: TERRACE_WIDTH,
      depth: BRETT_TERRACE_DEPTH,
      height: block.height,
    };
  });
}

/** Der Neckar: ein durchgehendes Band zwischen den Ufern. */
export function brettRivers(): BrettRiverBand[] {
  return [{ x: 0, z: 0, width: 1.06, depth: 0.085 }];
}

/** Der Weg: Feld zu Feld, dazu die zwei Abkürzungen aus dem Graphen. */
export function brettPathSegments(): BrettPathSegment[] {
  const fields = brettFields();
  const byId = new Map(fields.map((field) => [field.id, field]));
  const segments: BrettPathSegment[] = [];
  for (let index = 0; index < fields.length - 1; index += 1) {
    segments.push({
      from: { x: fields[index].x, z: fields[index].z },
      to: { x: fields[index + 1].x, z: fields[index + 1].z },
      fromY: fields[index].y,
      toY: fields[index + 1].y,
      shortcut: false,
    });
  }
  for (const edge of BOARD_EDGES.filter((entry) => entry.shortcut)) {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (from && to) {
      segments.push({
        from: { x: from.x, z: from.z },
        to: { x: to.x, z: to.z },
        fromY: from.y,
        toY: to.y,
        shortcut: true,
      });
    }
  }
  return segments;
}

export function brettBoardSize(): { width: number; depth: number } {
  return { width: 0.94, depth: 0.62 };
}

/** Kulisse: Bauten am Ufer, Bäume, Kisten und die zwei Wegweiser. */
export function brettLandmarks(): BrettLandmark[] {
  const landmarks: BrettLandmark[] = [
    { kind: "rathaus", x: -0.29, z: -0.3, rotationY: 0.05, scale: 1, y: 0 },
    { kind: "turm", x: 0.42, z: -0.3, rotationY: 0.4, scale: 1, y: 0 },
    { kind: "turm", x: 0.14, z: -0.3, rotationY: 1.2, scale: 0.72, y: 0 },
    { kind: "tresen", x: 0.32, z: 0.29, rotationY: -0.5, scale: 1, y: 0 },
    { kind: "schleuse", x: -0.04, z: 0.29, rotationY: 0.15, scale: 1, y: 0 },
    { kind: "baum", x: -0.45, z: -0.24, rotationY: 0.2, scale: 1.25, y: 0 },
    { kind: "baum", x: -0.45, z: 0.18, rotationY: 1.1, scale: 1.1, y: 0 },
    { kind: "baum", x: -0.19, z: -0.3, rotationY: 2.2, scale: 0.9, y: 0 },
    { kind: "baum", x: 0.45, z: 0.15, rotationY: 0.6, scale: 1, y: 0 },
    { kind: "baum", x: -0.31, z: 0.283, rotationY: 1.7, scale: 0.85, y: 0 },
    { kind: "kiste", x: -0.23, z: -0.295, rotationY: 0.3, scale: 1.2, y: 0 },
    { kind: "kiste", x: -0.2, z: -0.27, rotationY: -0.4, scale: 0.9, y: 0 },
    { kind: "kiste", x: 0.38, z: 0.27, rotationY: 0.9, scale: 1.1, y: 0 },
  ];

  brettPathSegments()
    .filter((segment) => segment.shortcut)
    .forEach((segment, index) => {
      landmarks.push({
        kind: index === 0 ? "schild-neckarsteg" : "schild-wartberg",
        x: (segment.from.x + segment.to.x) / 2,
        z: (segment.from.z + segment.to.z) / 2 + (index === 0 ? -0.045 : 0.045),
        rotationY: 0,
        scale: 1,
        y: 0,
      });
    });

  return landmarks;
}

/**
 * Kamera: 40 Grad über der Fläche. Der Ausschnitt zielt auf das aktive Feld,
 * zieht aber zur Brettmitte, damit kein leeres Feld im Vordergrund steht.
 */
export function brettCameraPose(
  focus: BrettPoint | null,
  aspect = 16 / 9,
  mode: BrettCameraMode = "abschnitt",
): { position: [number, number, number]; target: [number, number, number] } {
  const safeAspect = Math.max(0.4, Math.min(4, aspect));
  const vertical = (BRETT_CAMERA_FOV * Math.PI) / 180;
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * safeAspect);
  const board = brettBoardSize();
  const center: BrettPoint = { x: 0, z: 0 };

  let target = center;
  if (mode === "abschnitt" && focus) {
    // 35 % zur Brettmitte: das Feld bleibt Bildmitte, der Rand verschwindet nicht.
    target = { x: focus.x * 0.65, z: focus.z * 0.65 };
  }

  // Hochformat: die Übersicht dreht sich, damit das lange Brett in die Höhe passt.
  const portrait = safeAspect < 0.9 && mode === "uebersicht";
  const spanWidth = portrait ? board.depth / 0.74 : board.width / 0.95;
  const spanDepth = portrait ? board.width / 0.92 : board.depth / 0.86;
  const width = mode === "abschnitt" ? BRETT_SECTION_WIDTH : spanWidth;
  const depth = mode === "abschnitt" ? 0.46 : spanDepth;
  const projectedDepth = depth * Math.cos(BRETT_CAMERA_ELEVATION);
  const distance = Math.max(
    width / 2 / Math.tan(horizontal / 2),
    projectedDepth / 2 / Math.tan(vertical / 2),
  );

  const reach = Math.cos(BRETT_CAMERA_ELEVATION) * distance;
  return {
    position: portrait
      ? [
          target.x + reach,
          Math.sin(BRETT_CAMERA_ELEVATION) * distance + 0.02,
          target.z,
        ]
      : [
          target.x,
          Math.sin(BRETT_CAMERA_ELEVATION) * distance + 0.02,
          target.z + reach,
        ],
    target: [target.x, 0.012, target.z],
  };
}

/** Wechsel 400 bis 600 ms; am Handy und bei reduzierter Bewegung harter Schnitt. */
export function brettCameraMoveMs(profile: BrettProfile, reducedMotion: boolean): number {
  if (profile === "phone" || reducedMotion) return 0;
  return 500;
}

export const BRETT_QUARTER_TILE: Readonly<Record<BoardQuarterId, BrettAssetId>> = {
  "neckarsulm-mitte": "viertel-neckarsulm-mitte",
  "neckarsulm-sued": "viertel-neckarsulm-sued",
  heilbronn: "viertel-heilbronn",
  boeckingen: "viertel-boeckingen",
  horkheim: "viertel-horkheim",
};

export interface BrettPlan {
  profile: BrettProfile;
  counts: Partial<Record<BrettAssetId, number>>;
  triangles: number;
  drawCalls: number;
  budget: BrettBudget;
  silhouettes: BrettAssetId[];
}

export interface BrettPlanOptions {
  propFactor?: number;
}

const PLAN_HEADROOM = 0.95;

/**
 * Füllt das Budget in fester Reihenfolge. Kernrequisiten bleiben immer,
 * Zusatz fällt zuerst weg. Münze und Schlüssel werden nur bei ihrem Ereignis
 * eingeblendet und zählen deshalb nicht zum Dauerbudget.
 */
export function planBrett(profile: BrettProfile, _options: BrettPlanOptions = {}): BrettPlan {
  const budget = BRETT_BUDGETS[profile];
  const limit = budget.maxTriangles * PLAN_HEADROOM;
  const counts: Partial<Record<BrettAssetId, number>> = {};
  let triangles = 0;
  let drawCalls = 8; // Grundplatte, Terrassen, Böden, Rahmen, Fluss, Weg, Plattformen, Ringe
  const types = new Set<BrettAssetId>();
  const silhouettes: BrettAssetId[] = [];

  function add(id: BrettAssetId, amount: number): boolean {
    const asset = brettAsset(id);
    const nextTriangles = triangles + asset.triangles * amount;
    const nextDrawCalls = types.has(id) ? drawCalls : drawCalls + asset.materials;
    if (nextTriangles > limit || nextDrawCalls > budget.maxDrawCalls) return false;
    counts[id] = (counts[id] ?? 0) + amount;
    triangles = nextTriangles;
    drawCalls = nextDrawCalls;
    types.add(id);
    return true;
  }

  const core: Array<[BrettAssetId, number]> =
    profile === "tv"
      ? [
          ["wuerfel", 1],
          ["finale-schleuse-horkheim", 1],
          ["shop-tresen-weindorf", 1],
          ["figuren-sockel", 4],
          ["schild-neckarsteg", 1],
          ["schild-wartberg", 1],
        ]
      : [
          ["wuerfel", 1],
          ["finale-schleuse-horkheim", 1],
          ["figuren-sockel", 4],
        ];

  for (const [id, amount] of core) add(id, amount);

  if (profile === "phone" && !counts["taler"]) silhouettes.push("taler");

  return { profile, counts, triangles, drawCalls, budget, silhouettes };
}

export function planForQualityStep(plan: BrettPlan, step: number): BrettPlan {
  const quality = BRETT_QUALITY_LADDER[Math.min(Math.max(step, 0), BRETT_QUALITY_LADDER.length - 1)];
  if (quality.propFactor >= 1) return plan;
  const lean: BrettPlan = { ...plan, counts: { ...plan.counts } };
  if (quality.propFactor < 1) {
    lean.counts["schild-wartberg"] = 0;
  }
  if (quality.propFactor < 0.7) {
    lean.counts["shop-tresen-weindorf"] = 0;
    lean.counts["figuren-sockel"] = 3;
  }
  lean.triangles = Object.entries(lean.counts).reduce(
    (total, [id, amount]) => total + brettAsset(id as BrettAssetId).triangles * (amount ?? 0),
    0,
  );
  lean.drawCalls = plan.drawCalls;
  return lean;
}

export function brettLayout(view: BrettBoardView, plan: BrettPlan): BrettLayout {
  const fields = brettFields();
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  void byNodeId;

  const figures: BrettFigurePlacement[] = view.players.map((player) => {
    const field = fieldById.get(player.position) ?? fields[0];
    const same = view.players.filter((entry) => entry.position === player.position);
    const position = same.findIndex((entry) => entry.id === player.id);
    const angle = (Math.PI * 2 * position) / Math.max(1, same.length) - Math.PI / 2;
    const radius = same.length > 1 ? 0.034 : 0;
    return {
      id: player.id,
      name: player.name,
      nodeId: player.position,
      x: field.x + Math.cos(angle) * radius,
      z: field.z + Math.sin(angle) * radius,
      y: field.y,
      active: player.id === view.activeId,
    };
  });

  const start = brettStartPoint();
  const dice: BrettPlacement | null =
    (plan.counts["wuerfel"] ?? 0) > 0
      ? { asset: "wuerfel", x: start.x + 0.075, z: start.z + 0.075, rotationY: 0.4, y: 0 }
      : null;

  const finaleField = fieldById.get("local-schleuse-horkheim");
  const finale: BrettPlacement | null =
    finaleField && (plan.counts["finale-schleuse-horkheim"] ?? 0) > 0
      ? {
          asset: "finale-schleuse-horkheim",
          x: finaleField.x + 0.005,
          z: finaleField.z + 0.05,
          y: finaleField.y,
          rotationY: -0.2,
        }
      : null;

  const coinField = fields.find((field) => field.effect === "taler") ?? fields[2];
  const coins: BrettPlacement[] = [
    { asset: "taler", x: coinField.x, z: coinField.z, y: coinField.y + 0.014, rotationY: 0.2 },
  ];

  const keyField = fields.find((field) => field.effect === "schluessel") ?? fields[1];
  const key: BrettPlacement = {
    asset: "schluessel",
    x: keyField.x,
    z: keyField.z,
    y: keyField.y + 0.014,
    rotationY: 0,
  };

  const silhouettes: BrettPlacement[] = plan.silhouettes.map((asset, index) => ({
    asset,
    x: planetX(index),
    z: 0.05,
    rotationY: 0,
    y: 0.01,
  }));

  return {
    fields,
    terraces: brettTerraces(),
    rivers: brettRivers(),
    path: brettPathSegments(),
    landmarks: brettLandmarks(),
    figures,
    dice,
    coins,
    silhouettes,
    key,
    finale,
    start,
    goal: brettGoalPoint(),
    board: brettBoardSize(),
  };
}

function planetX(index: number): number {
  return -0.4 + index * 0.04;
}
