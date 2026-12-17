import {
  BOARD_EDGES,
  BOARD_NODES,
  BOARD_QUARTERS,
  boardMergeOfJunction,
  type BoardQuarterId,
} from "./board-graph";
import { BRETT_BUDGETS, BRETT_QUALITY_LADDER, type BrettBudget, type BrettProfile } from "./brett-budget";
import { brettAsset, type BrettAssetId, type KulissenId } from "./brett-assets";
import { sockelVerteilung, type SockelId } from "./feld-symbole";
import {
  BRETT_BOARD,
  BRETT_FELD_KANTE,
  BRETT_FLUSS_HALB,
  BRETT_SCHLEUSE,
  BRETT_SCHLEUSE_Y,
  BRETT_WEG_BREITE,
  abkuerzungBahn,
  bodenHoehe,
  bruecken,
  feldHoehe,
  kursFelder,
  type BrettBruecke,
  type KursFeld,
} from "./brett-kurs";

/**
 * FamilieParty – das 3D-Brett als Landschaft.
 *
 * Der Weg ist ein geschlossener Rundkurs aus einer Spline-Kurve (siehe
 * brett-kurs.ts). Nord- und Südufer steigen als Böschung aus dem Neckar, fünf
 * Viertel färben das Gelände, die Felder sind große abgeschrägte Plattformen
 * mit Typ-Farbring und Icon. Der Weg quert den Fluss auf zwei echten Brücken,
 * die Schleuse Horkheim steht am Westende des Flusses.
 *
 * Maße in Metern, Positionen relativ zur Brettmitte. Norden ist z < 0.
 */

export type BrettCameraMode = "abschnitt" | "folge" | "uebersicht";

/** Kantenlänge einer Feld-Plattform. */
export const BRETT_FIELD_SIZE = BRETT_FELD_KANTE;
/** Sichtbare Breite im Ausschnitt. */
export const BRETT_SECTION_WIDTH = 0.6;
export const BRETT_CAMERA_FOV = 30;
/** Kamera-Neigung über der Fläche: 34 Grad, flach genug für einen Horizont. */
export const BRETT_CAMERA_ELEVATION = (34 * Math.PI) / 180;
/** Breite des Weges. */
export const BRETT_PATH_WIDTH = BRETT_WEG_BREITE;
/** Höhe einer Geländestufe, nur noch für die Legende. */
export const BRETT_TERRACE_DEPTH = 0.24;

/** Gedämpfte Bodenfarben: Wiese, Schiefer, Sandstein, Acker, Flussufer. */
export const BRETT_QUARTER_COLORS: Readonly<Record<BoardQuarterId, string>> = {
  "neckarsulm-mitte": "#47614b",
  "neckarsulm-sued": "#4f5c66",
  heilbronn: "#6f5c45",
  boeckingen: "#5f5040",
  horkheim: "#41605d",
};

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
  /** Stützpunkte einer Abkürzung; beim Hauptweg leer. */
  via?: BrettPoint[];
}

export type BrettLandmarkKind =
  | "rathaus"
  | "backstein"
  | "turm"
  | "schleuse"
  | "tresen"
  | "baum"
  | "kiste"
  | "weinberg"
  | "boot"
  | "bogen"
  | "schild-neckarsteg"
  | "schild-wartberg"
  | "treffpunkt";

export interface BrettLandmark {
  kind: BrettLandmarkKind;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
  y: number;
}

export interface BrettKulisse {
  id: KulissenId;
  x: number;
  z: number;
  y: number;
  rotationY: number;
  scale: number;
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
  bridges: BrettBruecke[];
  landmarks: BrettLandmark[];
  kulissen: BrettKulisse[];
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

const kursById = new Map<string, KursFeld>(kursFelder().map((feld) => [feld.id, feld]));
const orderById = new Map(BOARD_NODES.map((node) => [node.id, node.index]));

/** Alle Felder in Laufreihenfolge; Position liegt auf der Kurskurve. */
export function brettFields(): BrettField[] {
  return kursFelder().map((feld) => ({
    id: feld.id,
    index: feld.index,
    quarter: feld.quarter,
    effect: feld.effect,
    x: feld.x,
    z: feld.z,
    y: feld.y,
  }));
}

export function brettFieldWorld(id: string): BrettPoint | null {
  const field = kursById.get(id);
  return field ? { x: field.x, z: field.z } : null;
}

export function brettStartPoint(): BrettPoint {
  const field = kursFelder()[0];
  return { x: field.x, z: field.z };
}

export function brettGoalPoint(): BrettPoint {
  const fields = kursFelder();
  const field = fields[fields.length - 1];
  return { x: field.x, z: field.z };
}

/**
 * Die fünf Viertel als zusammenhängende Flächen: Mittelpunkt und Ausdehnung
 * ergeben sich aus den Feldern des Viertels, die Höhe aus dem Gelände.
 */
export function brettTerraces(): BrettTerrace[] {
  const fields = kursFelder();
  return BOARD_QUARTERS.map((quarter) => {
    const eigene = fields.filter((feld) => feld.quarter === quarter.id);
    const xs = eigene.map((feld) => feld.x);
    const zs = eigene.map((feld) => feld.z);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minZ = Math.min(...zs);
    const maxZ = Math.max(...zs);
    const x = (minX + maxX) / 2;
    const z = (minZ + maxZ) / 2;
    const height =
      eigene.reduce((summe, feld) => summe + bodenHoehe(feld.x, feld.z), 0) / Math.max(1, eigene.length);
    return {
      id: quarter.id,
      color: BRETT_QUARTER_COLORS[quarter.id],
      x,
      z,
      width: Math.max(0.2, maxX - minX + BRETT_FIELD_SIZE),
      depth: Math.max(0.14, maxZ - minZ + BRETT_FIELD_SIZE),
      height,
    };
  });
}

/** Der Neckar als ein Band zwischen den Ufern. */
export function brettRivers(): BrettRiverBand[] {
  return [{ x: 0, z: 0, width: BRETT_BOARD.width - 0.04, depth: BRETT_FLUSS_HALB * 2 }];
}

/** Der Weg: Feld zu Feld, dazu die zwei Abkürzungen aus dem Graphen. */
export function brettPathSegments(): BrettPathSegment[] {
  const fields = kursFelder();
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
    const from = kursById.get(edge.from);
    const to = kursById.get(edge.to);
    if (from && to) {
      const via = abkuerzungBahn(from.index, to.index, 24).map((punkt) => ({
        x: punkt.x,
        z: punkt.z,
      }));
      segments.push({
        from: { x: from.x, z: from.z },
        to: { x: to.x, z: to.z },
        fromY: from.y,
        toY: to.y,
        shortcut: true,
        via,
      });
    }
  }
  return segments;
}

export function brettBridges(): BrettBruecke[] {
  return bruecken();
}

export function brettBoardSize(): { width: number; depth: number } {
  return { width: BRETT_BOARD.width, depth: BRETT_BOARD.depth };
}

/**
 * Kulisse: Heilbronner Motive direkt am Weg – Backstein-Rathaus, Kiliansturm,
 * Weindorf-Tresen, Weinberge, Wartberg, Boote am Neckar, zwei Wegweiser.
 */
export function brettLandmarks(): BrettLandmark[] {
  const landmarks: BrettLandmark[] = [
    // Innenraum am Nordufer, zwischen Weg und Fluss.
    { kind: "rathaus", x: 0.08, z: -0.195, rotationY: 0.06, scale: 1, y: bodenHoehe(0.08, -0.195) },
    { kind: "turm", x: -0.16, z: -0.19, rotationY: 0.5, scale: 1.05, y: bodenHoehe(-0.16, -0.19) },
    { kind: "tresen", x: -0.02, z: -0.2, rotationY: 0.35, scale: 1, y: bodenHoehe(-0.02, -0.2) },
    { kind: "baum", x: -0.3, z: -0.2, rotationY: 0.2, scale: 1.1, y: bodenHoehe(-0.3, -0.2) },
    { kind: "kiste", x: 0.19, z: -0.2, rotationY: 0.3, scale: 1.1, y: bodenHoehe(0.19, -0.2) },
    { kind: "baum", x: 0.3, z: -0.185, rotationY: 1.1, scale: 0.95, y: bodenHoehe(0.3, -0.185) },

    // Südufer: Weinberge in Reihen, Böckinger Kante, Boote am Wasser.
    { kind: "weinberg", x: 0.24, z: 0.155, rotationY: 0.02, scale: 1, y: bodenHoehe(0.24, 0.155) },
    { kind: "weinberg", x: 0.05, z: 0.16, rotationY: -0.03, scale: 0.92, y: bodenHoehe(0.05, 0.16) },
    { kind: "weinberg", x: -0.14, z: 0.155, rotationY: 0.04, scale: 0.98, y: bodenHoehe(-0.14, 0.155) },
    { kind: "baum", x: 0.4, z: 0.155, rotationY: 0.9, scale: 0.9, y: bodenHoehe(0.4, 0.155) },
    { kind: "boot", x: 0.3, z: 0.015, rotationY: 0.25, scale: 1, y: 0.004 },
    { kind: "boot", x: -0.16, z: -0.01, rotationY: -0.12, scale: 0.85, y: 0.004 },

    // Rückraum: Wartberg im Nordwesten, Backstein im Südwesten.
    { kind: "turm", x: -0.34, z: -0.375, rotationY: 0.9, scale: 0.8, y: bodenHoehe(-0.34, -0.375) },
    { kind: "baum", x: -0.6, z: -0.35, rotationY: 1.4, scale: 1.15, y: bodenHoehe(-0.6, -0.35) },
    { kind: "baum", x: -0.05, z: -0.365, rotationY: 2.2, scale: 1, y: bodenHoehe(-0.05, -0.365) },
    { kind: "baum", x: 0.24, z: -0.36, rotationY: 0.6, scale: 1.1, y: bodenHoehe(0.24, -0.36) },
    { kind: "baum", x: 0.52, z: -0.35, rotationY: 2.6, scale: 0.9, y: bodenHoehe(0.52, -0.35) },
    { kind: "backstein", x: -0.4, z: 0.36, rotationY: 0.1, scale: 1.1, y: bodenHoehe(-0.4, 0.36) },
    { kind: "backstein", x: 0.62, z: 0.3, rotationY: -0.4, scale: 0.9, y: bodenHoehe(0.62, 0.3) },
    { kind: "baum", x: -0.14, z: 0.37, rotationY: 1.7, scale: 1, y: bodenHoehe(-0.14, 0.37) },
  ];

  // Schleuse am Westende: das Bauwerk selbst steht im Wasser, dazu das Haus.
  landmarks.push({
    kind: "schleuse",
    x: BRETT_SCHLEUSE.x + 0.02,
    z: BRETT_SCHLEUSE.z + 0.13,
    rotationY: 0.2,
    scale: 1,
    y: bodenHoehe(BRETT_SCHLEUSE.x + 0.02, BRETT_SCHLEUSE.z + 0.13),
  });

  // Wegweiser stehen an den Gabelungen, leicht neben dem Weg.
  const gabelungen = [
    { index: 4, kind: "schild-neckarsteg" as const, seite: 0.075 },
    { index: 15, kind: "schild-wartberg" as const, seite: -0.075 },
  ];
  for (const gabelung of gabelungen) {
    const feld = kursFelder()[gabelung.index];
    landmarks.push({
      kind: gabelung.kind,
      x: feld.x + gabelung.seite,
      z: feld.z + (gabelung.seite > 0 ? 0.055 : -0.055),
      rotationY: gabelung.seite > 0 ? 0.5 : -0.5,
      scale: 1,
      y: bodenHoehe(feld.x + gabelung.seite, feld.z),
    });
  }

  // Treffpunkt: dort laufen Hauptweg und Abkürzung wieder zusammen.
  for (const junction of ["local-stadtpark", "local-bukowski"]) {
    const mergeId = boardMergeOfJunction(junction);
    const feld = mergeId ? kursFelder().find((entry) => entry.id === mergeId) : null;
    if (!feld) continue;
    const seite = junction === "local-stadtpark" ? 0.07 : -0.07;
    landmarks.push({
      kind: "treffpunkt",
      x: feld.x + seite,
      z: feld.z - 0.06,
      rotationY: 0,
      scale: 1,
      y: bodenHoehe(feld.x + seite, feld.z - 0.06),
    });
  }

  return landmarks;
}

/**
 * Zehn Kulissen-Typen der Welle I, passend zu den Viertel-Motiven:
 * Rathaus, Kirchturm, Fachwerkhaus, Brunnen, Marktstand, Backsteinfabrik,
 * Pegelhaus, Laterne, Bank und Uferkran. 18 Instanzen stehen als
 * Straßenmöbel und Gebäude am Rand und in den Rückräumen des Brettes.
 */
export function brettKulissen(): BrettKulisse[] {
  const roh: Array<[KulissenId, number, number, number, number]> = [
    // Nordufer innen: Rathaus, Kirchturm, Marktstand, Laterne, Bank.
    ["kulisse-01", 0.08, -0.2, 0.06, 0.9],
    ["kulisse-02", -0.16, -0.195, 0.5, 0.78],
    ["kulisse-05", -0.02, -0.205, 0.35, 1],
    ["kulisse-08", 0.41, -0.2, 0.2, 0.85],
    ["kulisse-09", -0.45, -0.2, 0.2, 1],
    // Südufer innen: Brunnen und zweiter Marktstand zwischen den Weinbergen.
    ["kulisse-04", -0.34, 0.155, 0, 1],
    ["kulisse-05", 0.14, 0.16, 0.1, 1],
    // Rückraum Nord: Fachwerkhaus, Backsteinfabrik, Pegelhaus.
    ["kulisse-07", -0.48, -0.37, 0.15, 1],
    ["kulisse-03", -0.3, -0.37, 0.08, 0.95],
    ["kulisse-06", 0.39, -0.355, -0.1, 0.85],
    // Rückraum Süd: Fabrik, Fachwerk, Bank, Laterne, zwei Uferkrane.
    ["kulisse-06", -0.4, 0.36, 0.1, 0.85],
    ["kulisse-07", 0.62, 0.3, -0.4, 1],
    ["kulisse-03", 0.14, 0.35, -0.08, 0.95],
    ["kulisse-04", -0.2, 0.35, 0, 1],
    ["kulisse-09", -0.02, 0.36, Math.PI, 1],
    ["kulisse-08", 0.55, 0.34, -0.3, 0.85],
    ["kulisse-10", 0.45, 0.3, 0.15, 0.85],
    ["kulisse-10", -0.52, 0.3, 2.6, 0.85],
  ];
  return roh.map(([id, x, z, rotationY, scale]) => ({
    id,
    x,
    z,
    rotationY,
    scale,
    y: bodenHoehe(x, z),
  }));
}

/**
 * Kamera: 34 Grad über der Fläche. Der Ausschnitt zielt auf das aktive Feld,
 * zieht aber zur Brettmitte, damit kein leeres Feld im Vordergrund steht.
 */
export function brettCameraPose(
  focus: BrettPoint | null,
  aspect = 16 / 9,
  mode: BrettCameraMode = "abschnitt",
  zoom = 1,
): { position: [number, number, number]; target: [number, number, number] } {
  const safeAspect = Math.max(0.4, Math.min(4, aspect));
  const vertical = (BRETT_CAMERA_FOV * Math.PI) / 180;
  const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * safeAspect);
  const board = brettBoardSize();

  let target: BrettPoint = { x: 0, z: 0 };
  if ((mode === "abschnitt" || mode === "folge") && focus) {
    // Zur Brettmitte ziehen, aber nicht ganz: die Figur bleibt nahe der
    // Bildmitte, der Rand verschwindet nicht. „folge“ zeigt mehr Umgebung.
    const pull = mode === "folge" ? 0.8 : 0.65;
    target = { x: focus.x * pull, z: focus.z * pull };
  }

  // Hochformat: die Übersicht dreht sich, damit das lange Brett in die Höhe passt.
  const portrait = safeAspect < 0.9 && mode === "uebersicht";
  const spanWidth = portrait ? board.depth / 0.74 : board.width / 0.88;
  const spanDepth = portrait ? board.width / 0.86 : board.depth / 0.78;
  const naehe = Math.max(1, Math.min(1.25, zoom));
  const width =
    (mode === "abschnitt"
      ? BRETT_SECTION_WIDTH
      : mode === "folge"
        ? board.width / 1.15
        : spanWidth) / naehe;
  const depth =
    (mode === "abschnitt" ? 0.46 : mode === "folge" ? board.depth / 1.02 : spanDepth) / naehe;
  const projectedDepth = depth * Math.cos(BRETT_CAMERA_ELEVATION);
  const distance = Math.max(
    width / 2 / Math.tan(horizontal / 2),
    projectedDepth / 2 / Math.tan(vertical / 2),
  );

  const reach = Math.cos(BRETT_CAMERA_ELEVATION) * distance;
  return {
    position: portrait
      ? [target.x + reach, Math.sin(BRETT_CAMERA_ELEVATION) * distance + 0.02, target.z]
      : [target.x, Math.sin(BRETT_CAMERA_ELEVATION) * distance + 0.02, target.z + reach],
    target: [target.x, 0.03, target.z],
  };
}

/** Ruhige Fahrt in 340 ms; am Handy und bei reduzierter Bewegung harter Schnitt. */
export const BRETT_CAMERA_MS = 340;

export function brettCameraMoveMs(profile: BrettProfile, reducedMotion: boolean): number {
  if (profile === "phone" || reducedMotion) return 0;
  return BRETT_CAMERA_MS;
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
  let drawCalls = 10; // Grundplatte, Gelände, Pfeile, Plattformen, Ringe, Icons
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

  const terrain: Array<[BrettAssetId, number]> = [
    ["fluss", 1],
    ["ufer", 1],
    ["weg", 1],
    ["bruecke-neckarsteg", 1],
    ["bruecke-wartberg", 1],
    ["schild-neckarsteg", 1],
    ["schild-wartberg", 1],
  ];
  const core: Array<[BrettAssetId, number]> =
    profile === "tv"
      ? [
          ["wuerfel", 1],
          ["finale-schleuse-horkheim", 1],
          ["shop-tresen-weindorf", 1],
          ["figuren-sockel", 4],
          ...terrain,
        ]
      : [
          ["wuerfel", 1],
          ["finale-schleuse-horkheim", 1],
          ["figuren-sockel", 4],
          ...terrain,
        ];

  for (const [id, amount] of core) add(id, amount);

  // Acht Sockel-Typen als InstancedMesh; die Anzahl je Typ ergibt zusammen 20.
  const sockel = sockelVerteilung(brettFields().map((feld) => feld.effect));
  for (const [id, amount] of Object.entries(sockel) as Array<[SockelId, number]>) {
    if (amount > 0) add(id, amount);
  }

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

  const figures: BrettFigurePlacement[] = view.players.map((player) => {
    const field = fieldById.get(player.position) ?? fields[0];
    const same = view.players.filter((entry) => entry.position === player.position);
    const position = same.findIndex((entry) => entry.id === player.id);
    const angle = (Math.PI * 2 * position) / Math.max(1, same.length) - Math.PI / 2;
    const radius = same.length > 1 ? 0.03 : 0;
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
  const startFeld = fields[0];
  const dice: BrettPlacement | null =
    (plan.counts["wuerfel"] ?? 0) > 0
      ? {
          asset: "wuerfel",
          x: start.x + 0.085,
          z: start.z - 0.075,
          rotationY: 0.4,
          y: feldHoehe(start.x + 0.085, start.z - 0.075),
        }
      : null;

  const finaleField = fieldById.get("local-schleuse-horkheim");
  const finale: BrettPlacement | null =
    finaleField && (plan.counts["finale-schleuse-horkheim"] ?? 0) > 0
      ? {
          asset: "finale-schleuse-horkheim",
          x: BRETT_SCHLEUSE.x,
          z: BRETT_SCHLEUSE.z,
          y: BRETT_SCHLEUSE_Y - 0.004,
          rotationY: 0.06,
        }
      : null;

  const coinField = fields.find((field) => field.effect === "taler") ?? fields[2];
  const coins: BrettPlacement[] = [
    { asset: "taler", x: coinField.x, z: coinField.z, y: coinField.y + 0.016, rotationY: 0.2 },
  ];

  const keyField = fields.find((field) => field.effect === "schluessel") ?? fields[1];
  const key: BrettPlacement = {
    asset: "schluessel",
    x: keyField.x,
    z: keyField.z,
    y: keyField.y + 0.016,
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
    bridges: brettBridges(),
    landmarks: brettLandmarks(),
    kulissen: brettKulissen(),
    figures,
    dice,
    coins,
    silhouettes,
    key,
    finale,
    start: { x: startFeld.x, z: startFeld.z },
    goal: brettGoalPoint(),
    board: brettBoardSize(),
  };
}

function planetX(index: number): number {
  return -0.4 + index * 0.04;
}

/** Der Feldindex eines Knotens; -1, wenn unbekannt. */
export function brettNodeIndex(id: string): number {
  return orderById.get(id) ?? -1;
}
