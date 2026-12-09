import {
  BOARD_STAGE_POSITIONS,
  BOARD_STAGE_QUARTERS,
  stagePoint,
  tokenOffset,
} from "./board-stage";
import { BOARD_NODES, BOARD_QUARTERS, type BoardQuarterId } from "./board-graph";
import { BRETT_ASSETS, brettAsset, type BrettAssetId } from "./brett-assets";
import {
  BRETT_BUDGETS,
  BRETT_QUALITY_LADDER,
  type BrettBudget,
  type BrettProfile,
} from "./brett-budget";

/**
 * FamilieParty – Layout des 3D-Bretts in Metern.
 *
 * Das 2D-Brett denkt in Pixeln auf 1200 × 760. Hier wird dieselbe Bühne in
 * Metern gedacht: 1 px = 1 mm, Mitte bei (600, 380). Damit ist das Brett
 * 1,20 m × 0,76 m groß und eine 4,2-cm-Kachel passt auf ein Feld.
 */

export const BRETT_PX_TO_METER = 0.001;
export const BRETT_STAGE_CENTER = { x: 600, y: 380 } as const;
export const BRETT_WORLD_WIDTH = 1200 * BRETT_PX_TO_METER;
export const BRETT_WORLD_DEPTH = 760 * BRETT_PX_TO_METER;

export interface BrettPoint {
  x: number;
  z: number;
}

/** Bühnenpunkt in Metern, Mitte auf (0, 0), +z zeigt nach Süden (unten). */
export function stageToWorld(point: { x: number; y: number }): BrettPoint {
  return {
    x: (point.x - BRETT_STAGE_CENTER.x) * BRETT_PX_TO_METER,
    z: (point.y - BRETT_STAGE_CENTER.y) * BRETT_PX_TO_METER,
  };
}

export function worldToStage(point: BrettPoint): { x: number; y: number } {
  return {
    x: point.x / BRETT_PX_TO_METER + BRETT_STAGE_CENTER.x,
    y: point.z / BRETT_PX_TO_METER + BRETT_STAGE_CENTER.y,
  };
}

/** Blickwinkel 30°, leicht von oben. */
export const BRETT_CAMERA_FOV = 30;

export interface BrettCameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

/**
 * Zwei Zustände: Übersicht und Fokus aufs aktive Feld. Der Abstand folgt dem
 * Seitenverhältnis der Fläche, damit das Brett nicht an den Rändern abschneidet.
 */
export function brettCameraPose(focus: BrettPoint | null, aspect = 16 / 9): BrettCameraPose {
  const safeAspect = Math.max(0.4, Math.min(4, aspect));
  const vertical = (BRETT_CAMERA_FOV * Math.PI) / 180;
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * safeAspect);
  const margin = 1.16;
  const distance = Math.max(
    ((BRETT_WORLD_DEPTH / 2) * margin) / Math.tan(vertical / 2),
    ((BRETT_WORLD_WIDTH / 2) * margin) / Math.tan(horizontal / 2),
  );
  // Leicht von oben: rund 54° über der Fläche.
  const elevation = 0.95;
  if (!focus) {
    return {
      position: [0, Math.sin(elevation) * distance, Math.cos(elevation) * distance],
      target: [0, 0, 0],
    };
  }
  const close = Math.max(0.42, distance * 0.44);
  return {
    position: [
      focus.x,
      Math.sin(elevation) * close + 0.04,
      focus.z + Math.cos(elevation) * close,
    ],
    target: [focus.x, 0.015, focus.z],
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
  /** Vorausberechnete Dreiecke aus der Registry. */
  triangles: number;
  /** Vorausberechnete Draw Calls: ein Draw Call je Mesh-Art, nicht je Instanz. */
  drawCalls: number;
  budget: BrettBudget;
  /** Viertel-Kacheln sind eingeplant (Dateien liegen vor). */
  quarterTiles: boolean;
  /** Requisiten, die als 2D-Silhouette gezeichnet werden (Budget). */
  silhouettes: BrettAssetId[];
}

export interface BrettPlanOptions {
  /** Erst einschalten, wenn die fünf Viertel-Kacheln auf main liegen. */
  quarterTiles?: boolean;
  /** Anteil der Requisiten nach einer Sparstufe. */
  propFactor?: number;
}

/** Wie viel vom Budget die Vorausplanung nutzen darf (Rest ist Puffer). */
const PLAN_HEADROOM = 0.95;

/**
 * Füllt das Budget in fester Reihenfolge. Jede Requisite kommt einzeln dazu;
 * wird das Budget gerissen, fällt sie weg. So bleibt die Bildrate vorhersagbar.
 */
export function planBrett(profile: BrettProfile, options: BrettPlanOptions = {}): BrettPlan {
  const budget = BRETT_BUDGETS[profile];
  const limit = budget.maxTriangles * PLAN_HEADROOM;
  const propFactor = options.propFactor ?? 1;
  const counts: Partial<Record<BrettAssetId, number>> = {};
  let triangles = 0;
  let drawCalls = 2; // 20 Feld-Scheiben als zwei Instanzgruppen

  const types = new Set<BrettAssetId>();

  function add(id: BrettAssetId, amount: number, force = false): boolean {
    const asset = brettAsset(id);
    const nextTriangles = triangles + asset.triangles * amount;
    // Nach dem Zusammenlegen je Material bleibt ein Draw Call pro Material.
    const nextDrawCalls = types.has(id) ? drawCalls : drawCalls + asset.materials;
    const overBudget = nextTriangles > limit || nextDrawCalls > budget.maxDrawCalls;
    if (overBudget && !force) return false;
    counts[id] = (counts[id] ?? 0) + amount;
    triangles = nextTriangles;
    drawCalls = nextDrawCalls;
    types.add(id);
    return true;
  }

  const quarterTiles = options.quarterTiles !== false;
  const silhouettes: BrettAssetId[] = [];

  // Kernrequisiten: Würfel, Taler, Schlüssel, Schleuse und Sockel.
  // Sie bleiben auch in der kleinsten Sparstufe, damit das Brett lesbar ist.
  const core: Array<[BrettAssetId, number]> =
    profile === "tv"
      ? [
          ["wuerfel", 1],
          ["taler", 1],
          ["schluessel", 1],
          ["finale-schleuse-horkheim", 1],
          ["figuren-sockel", 4],
        ]
      : [
          ["wuerfel", 1],
          ["finale-schleuse-horkheim", 1],
          ["schluessel", 1],
          ["figuren-sockel", 4],
        ];
  // Zusatz: darf als Erstes wegfallen.
  const extras: Array<[BrettAssetId, number]> = [
    ["schild-neckarsteg", 1],
    ["schild-wartberg", 1],
    ["shop-tresen-weindorf", 1],
    ["taler-stapel", 1],
  ];

  for (const [id, amount] of core) {
    add(id, amount);
  }

  // Kacheln: ein InstancedMesh je Viertel über dessen Felder, kein Mesh je Feld.
  if (quarterTiles) {
    for (const quarter of BOARD_QUARTERS) {
      const fields = BOARD_NODES.filter((node) => node.quarter === quarter.id).length;
      add(BRETT_QUARTER_TILE[quarter.id], fields);
    }
  } else {
    add("tile-normal", 5);
  }

  for (const [id, amount] of extras) {
    const scaled = Math.round(amount * propFactor);
    if (scaled > 0) add(id, scaled);
  }

  // Am Handy reicht das Dreiecksbudget nicht für die Münze: Sie bleibt als
  // Silhouette sichtbar, damit das Feld lesbar ist.
  if (profile === "phone" && !counts["taler"]) {
    silhouettes.push("taler");
  }

  return { profile, counts, triangles, drawCalls, budget, quarterTiles, silhouettes };
}

/** Sparstufe anwenden: weniger Requisiten, Schatten kommen aus der Stufe. */
export function planForQualityStep(plan: BrettPlan, step: number): BrettPlan {
  const quality = BRETT_QUALITY_LADDER[Math.min(Math.max(step, 0), BRETT_QUALITY_LADDER.length - 1)];
  if (quality.propFactor === 1) return plan;
  return planBrett(plan.profile, {
    quarterTiles: plan.quarterTiles,
    propFactor: quality.propFactor,
  });
}

export interface BrettPlacement {
  asset: BrettAssetId;
  x: number;
  z: number;
  rotationY: number;
}

export interface BrettField {
  id: string;
  quarter: BoardQuarterId;
  x: number;
  z: number;
  effect: string;
}

export interface BrettFigurePlacement {
  id: string;
  name: string;
  x: number;
  z: number;
  nodeId: string;
  active: boolean;
}

export interface BrettBoardView {
  players: readonly { id: string; name: string; position: string }[];
  goal: string;
  activeId: string | null;
  die: number | null;
}

export interface BrettTileGroup {
  asset: BrettAssetId;
  placements: BrettPlacement[];
}

export interface BrettLayout {
  fields: BrettField[];
  tiles: BrettTileGroup[];
  props: BrettPlacement[];
  figures: BrettFigurePlacement[];
  dice: BrettPlacement | null;
  coins: BrettPlacement[];
  silhouettes: BrettTileGroup[];
  key: BrettPlacement | null;
  finale: BrettPlacement | null;
  quarters: { id: string; name: string; x: number; z: number }[];
}

const TALER_NODES = BOARD_NODES.filter((node) => node.effect.kind === "taler").map((node) => node.id);
const KEY_NODES = BOARD_NODES.filter((node) => node.effect.kind === "schluessel").map((node) => node.id);
const SHOP_NODES = BOARD_NODES.filter((node) => node.effect.kind === "shop").map((node) => node.id);

/** Deterministische Drehung, damit nichts gleichgerichtet wirkt. */
function rotationFor(seed: number): number {
  return ((seed * 0.6180339887) % 1) * Math.PI * 2;
}

export function brettLayout(view: BrettBoardView, plan: BrettPlan): BrettLayout {
  const fields: BrettField[] = BOARD_NODES.map((node) => {
    const point = stageToWorld(stagePoint(node.id));
    return { id: node.id, quarter: node.quarter, x: point.x, z: point.z, effect: node.effect.kind };
  });
  const byId = new Map(fields.map((field) => [field.id, field]));

  const quarters = BOARD_STAGE_QUARTERS.map((quarter) => {
    const point = stageToWorld({
      x: quarter.x + quarter.width / 2,
      y: quarter.y + quarter.height / 2,
    });
    return { id: quarter.id, name: quarter.name, x: point.x, z: point.z };
  });

  const tiles: BrettTileGroup[] = [];
  if (plan.quarterTiles) {
    // Ein InstancedMesh je Viertel: alle Felder dieses Viertels teilen die Kachel.
    for (const quarter of BOARD_QUARTERS) {
      const asset = BRETT_QUARTER_TILE[quarter.id];
      const count = plan.counts[asset] ?? 0;
      if (count <= 0) continue;
      const placements: BrettPlacement[] = fields
        .filter((field) => field.quarter === quarter.id)
        .slice(0, count)
        .map((field, index) => ({ asset, x: field.x, z: field.z, rotationY: rotationFor(index + 1) }));
      if (placements.length > 0) tiles.push({ asset, placements });
    }
  } else {
    const count = plan.counts["tile-normal"] ?? 0;
    if (count > 0) {
      tiles.push({
        asset: "tile-normal",
        placements: quarters.slice(0, count).map((quarter, index) => ({
          asset: "tile-normal",
          x: quarter.x,
          z: quarter.z,
          rotationY: rotationFor(index + 1),
        })),
      });
    }
  }

  const props: BrettPlacement[] = [];
  const signNodes = ["duell-neckar", "local-scheuerberg"];
  if ((plan.counts["schild-neckarsteg"] ?? 0) > 0 && byId.get(signNodes[0])) {
    const field = byId.get(signNodes[0]) as BrettField;
    props.push({ asset: "schild-neckarsteg", x: field.x - 0.028, z: field.z + 0.018, rotationY: 0 });
  }
  if ((plan.counts["schild-wartberg"] ?? 0) > 0 && byId.get(signNodes[1])) {
    const field = byId.get(signNodes[1]) as BrettField;
    props.push({ asset: "schild-wartberg", x: field.x + 0.026, z: field.z - 0.016, rotationY: Math.PI });
  }
  const shops = SHOP_NODES.slice(0, plan.counts["shop-tresen-weindorf"] ?? 0);
  for (const shopId of shops) {
    const field = byId.get(shopId);
    if (field) props.push({ asset: "shop-tresen-weindorf", x: field.x + 0.026, z: field.z + 0.02, rotationY: Math.PI });
  }

  const figures: BrettFigurePlacement[] = view.players.map((player) => {
    const field = byId.get(player.position) ?? fields[0];
    const same = view.players.filter((entry) => entry.position === player.position);
    const index = same.findIndex((entry) => entry.id === player.id);
    const offset = tokenOffset(index, Math.max(1, same.length));
    return {
      id: player.id,
      name: player.name,
      nodeId: player.position,
      x: field.x + offset.x * BRETT_PX_TO_METER,
      z: field.z + offset.y * BRETT_PX_TO_METER,
      active: player.id === view.activeId,
    };
  });

  const start = byId.get("local-marktplatz") as BrettField;
  const dice: BrettPlacement | null =
    (plan.counts["wuerfel"] ?? 0) > 0
      ? { asset: "wuerfel", x: start.x + 0.03, z: start.z + 0.028, rotationY: 0.4 }
      : null;

  const coinFields = TALER_NODES.map((id) => byId.get(id)).filter((field): field is BrettField => Boolean(field));
  const coins: BrettPlacement[] = [];
  if ((plan.counts["taler"] ?? 0) > 0 && coinFields[0]) {
    coins.push({ asset: "taler", x: coinFields[0].x + 0.012, z: coinFields[0].z + 0.01, rotationY: 0.2 });
  }
  if ((plan.counts["taler-stapel"] ?? 0) > 0 && coinFields[1]) {
    coins.push({
      asset: "taler-stapel",
      x: coinFields[1].x + 0.014,
      z: coinFields[1].z - 0.012,
      rotationY: -0.35,
    });
  }

  const silhouettes: BrettTileGroup[] = [];
  if (plan.silhouettes.includes("taler") && coinFields[0]) {
    silhouettes.push({
      asset: "taler",
      placements: [
        {
          asset: "taler",
          x: coinFields[0].x + 0.012,
          z: coinFields[0].z + 0.01,
          rotationY: 0.2,
        },
      ],
    });
  }

  const keyField = byId.get(KEY_NODES[0] ?? "");
  const key: BrettPlacement | null =
    (plan.counts["schluessel"] ?? 0) > 0 && keyField
      ? { asset: "schluessel", x: keyField.x, z: keyField.z + 0.012, rotationY: 0.15 }
      : null;

  const finaleField = byId.get("local-schleuse-horkheim");
  const finale: BrettPlacement | null =
    (plan.counts["finale-schleuse-horkheim"] ?? 0) > 0 && finaleField
      ? { asset: "finale-schleuse-horkheim", x: finaleField.x, z: finaleField.z - 0.02, rotationY: -0.2 }
      : null;

  return { fields, tiles, props, figures, dice, coins, silhouettes, key, finale, quarters };
}

/** Übersicht aller Modelle mit Sollmaß – für die Textliste und die Messung. */
export function brettAssetCatalogue(): Array<{ id: BrettAssetId; label: string; height: number }> {
  return BRETT_ASSETS.map((asset) => ({ id: asset.id, label: asset.label, height: asset.height }));
}

/** Positionsliste der Felder als Text (gleiche Kontur wie die 2D-Bühne). */
export function brettFieldList(): Array<{ id: string; x: number; z: number }> {
  return Object.keys(BOARD_STAGE_POSITIONS).map((id) => {
    const point = stageToWorld(stagePoint(id));
    return { id, x: point.x, z: point.z };
  });
}
