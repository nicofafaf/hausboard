/**
 * FamilieParty – Asset-Registry fürs 3D-Brett.
 *
 * Reine Daten, kein Three.js: Pfade, Sollmaße, Grundfläche, Skalierung und
 * Schattenwunsch. Die GLB-Dateien sind intern in Zentimetern gebaut, deshalb
 * gilt überall der Faktor 0,01. Nach dem Laden wird die gemessene Box gegen
 * diese Werte geprüft; eine Abweichung über 5 % wird gemeldet und das Modell
 * nicht still passend skaliert.
 */

/** Die Dateien sind in Zentimetern gebaut: 1,5 heißt 1,5 cm. */
export const BRETT_MODEL_SCALE = 0.01;

/** Erlaubte Abweichung zwischen Datei und Registry. */
export const BRETT_TOLERANCE = 0.05;

const BASE_PATH = "/assets/familieparty3d";

export type BrettAssetId =
  | "taler"
  | "taler-stapel"
  | "wuerfel"
  | "schluessel"
  | "tile-normal"
  | "tile-neckarsulm-mitte"
  | "tile-neckarsulm-sued"
  | "tile-heilbronn"
  | "tile-boeckingen"
  | "tile-horkheim"
  | "shop-tresen"
  | "finale-schleuse-horkheim"
  | "figuren-sockel"
  | "schild-neckarsteg"
  | "schild-wartberg";

/** Woran das Modell ausgerichtet wird: an der Höhe oder an der Grundfläche. */
export type BrettFitMode = "height" | "footprint";

export interface BrettAsset {
  id: BrettAssetId;
  label: string;
  /** Sollhöhe auf dem Brett in Metern. */
  height: number;
  /** Gemessene Höhe der Datei in Metern (Soll-Ist-Prüfung). */
  nativeHeight: number;
  /** Sollbreite (x) in Metern. */
  width: number;
  /** Solltiefe (z) in Metern. */
  depth: number;
  fit: BrettFitMode;
  /** Faktor auf alle Werte aus der Datei. */
  scale: number;
  shadow: boolean;
  /** Dreiecke je Datei laut README – nur für die Vorausplanung. */
  triangles: number;
  /** Meshes je Datei – ein Mesh ergibt einen Draw Call je Instanzgruppe. */
  meshes: number;
  /** Materialien je Datei: so viele Draw Calls bleiben nach dem Zusammenlegen. */
  materials: number;
  /** Noch nicht auf main: Werte sind geschätzt, die Prüfung vergleicht nur die Grundfläche. */
  estimated?: boolean;
}

export const BRETT_ASSETS: readonly BrettAsset[] = [
  {
    id: "taler",
    label: "Taler",
    height: 0.0028,
    nativeHeight: 0.0028,
    width: 0.0337,
    depth: 0.0337,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 69442,
    materials: 2,
    meshes: 9,
  },
  {
    id: "taler-stapel",
    label: "Talerstapel",
    height: 0.025,
    nativeHeight: 0.025,
    width: 0.0341,
    depth: 0.0343,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 70206,
    materials: 3,
    meshes: 14,
  },
  {
    id: "wuerfel",
    label: "Würfel",
    height: 0.0104,
    nativeHeight: 0.0104,
    width: 0.0104,
    depth: 0.0104,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 30204,
    materials: 3,
    meshes: 43,
  },
  {
    id: "schluessel",
    label: "Schlüssel",
    height: 0.0047,
    nativeHeight: 0.0047,
    width: 0.0419,
    depth: 0.017,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 16896,
    materials: 2,
    meshes: 6,
  },
  {
    id: "tile-normal",
    label: "Kachel",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 9796,
    materials: 3,
    meshes: 6,
  },
  {
    id: "tile-neckarsulm-mitte",
    label: "Viertel-Kachel Neckarsulm Mitte",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 9800,
    materials: 3,
    meshes: 6,
    estimated: true,
  },
  {
    id: "tile-neckarsulm-sued",
    label: "Viertel-Kachel Neckarsulm Süd",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 9800,
    materials: 3,
    meshes: 6,
    estimated: true,
  },
  {
    id: "tile-heilbronn",
    label: "Viertel-Kachel Heilbronn",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 9800,
    materials: 3,
    meshes: 6,
    estimated: true,
  },
  {
    id: "tile-boeckingen",
    label: "Viertel-Kachel Böckingen",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 9800,
    materials: 3,
    meshes: 6,
    estimated: true,
  },
  {
    id: "tile-horkheim",
    label: "Viertel-Kachel Horkheim",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 9800,
    materials: 3,
    meshes: 6,
    estimated: true,
  },
  {
    id: "shop-tresen",
    label: "Shop-Tresen",
    height: 0.014,
    nativeHeight: 0.014,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 9800,
    materials: 3,
    meshes: 8,
    estimated: true,
  },
  {
    id: "finale-schleuse-horkheim",
    label: "Schleuse Horkheim",
    height: 0.06,
    nativeHeight: 0.0456,
    width: 0.06,
    depth: 0.044,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 25274,
    materials: 4,
    meshes: 19,
  },
  {
    id: "figuren-sockel",
    label: "Figurensockel",
    height: 0.015,
    nativeHeight: 0.015,
    width: 0.011,
    depth: 0.011,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 720,
    materials: 2,
    meshes: 2,
  },
  {
    id: "schild-neckarsteg",
    label: "Wegweiser Neckarsteg",
    height: 0.03,
    nativeHeight: 0.03,
    width: 0.022,
    depth: 0.004,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 436,
    materials: 3,
    meshes: 4,
  },
  {
    id: "schild-wartberg",
    label: "Wegweiser Wartberg",
    height: 0.03,
    nativeHeight: 0.03,
    width: 0.022,
    depth: 0.004,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 468,
    materials: 3,
    meshes: 8,
  },
];

const byId = new Map<BrettAssetId, BrettAsset>(BRETT_ASSETS.map((asset) => [asset.id, asset]));

export function brettAsset(id: BrettAssetId): BrettAsset {
  const asset = byId.get(id);
  if (!asset) throw new Error(`Unbekanntes Brett-Asset: ${id}`);
  return asset;
}

export function isBrettAssetId(id: string): id is BrettAssetId {
  return byId.has(id as BrettAssetId);
}

/** Pfad der vollen Fassung (TV) oder der leichten Fassung (Handy). */
export function brettAssetPath(id: BrettAssetId, variant: "tv" | "lod" = "tv"): string {
  const suffix = variant === "lod" ? "-lod" : "";
  return `${BASE_PATH}/${id}${suffix}.glb`;
}

/**
 * Fehlt eine Viertel-Kachel, trägt die neutrale Kachel das Feld weiter.
 * Alles andere fällt auf die 2D-Silhouette zurück.
 */
export function brettAssetFallback(id: BrettAssetId): BrettAssetId | null {
  if (id.startsWith("tile-") && id !== "tile-normal") return "tile-normal";
  return null;
}

export interface BrettMeasureInput {
  width: number;
  height: number;
  depth: number;
}

export interface BrettMeasurement {
  id: BrettAssetId;
  label: string;
  /** Sollhöhe in Metern. */
  targetHeight: number;
  /** Gemessene Höhe in Metern, vor dem Ausrichten. */
  measuredHeight: number;
  targetWidth: number;
  measuredWidth: number;
  targetDepth: number;
  measuredDepth: number;
  /** Faktor, der auf die bereits mit 0,01 skalierte Datei angewendet wird. */
  factor: number;
  /** Größte relative Abweichung gegen die Datei-Sollwerte. */
  worstDeviation: number;
  ok: boolean;
  warning: string | null;
}

/**
 * Vergleicht die gemessene Welt-Box (Meter) mit den Sollwerten. Die Höhe wird
 * ausgerichtet; die Prüfung gilt der Grundfläche und – bei Dateien mit
 * bekannten Maßen – der nativen Höhe, damit ein fremdes Modell auffällt.
 */
export function measureBrettAsset(
  asset: BrettAsset,
  size: BrettMeasureInput,
  tolerance: number = BRETT_TOLERANCE,
): BrettMeasurement {
  const measuredHeight = Math.max(size.height, 0.000001);
  const measuredWidth = Math.max(size.width, 0.000001);
  const measuredDepth = Math.max(size.depth, 0.000001);

  const widthDeviation = Math.abs(measuredWidth / asset.width - 1);
  const depthDeviation = Math.abs(measuredDepth / asset.depth - 1);
  const heightDeviation = asset.estimated ? 0 : Math.abs(measuredHeight / asset.nativeHeight - 1);
  const worstDeviation = Math.max(widthDeviation, depthDeviation, heightDeviation);

  const factor =
    asset.fit === "footprint" ? asset.width / measuredWidth : asset.height / measuredHeight;

  const ok = worstDeviation <= tolerance;
  const warning = ok
    ? null
    : `[familieparty3d] ${asset.label}: Abweichung ${(worstDeviation * 100).toFixed(1)} % ` +
      `(gemessen ${measuredWidth.toFixed(4)} × ${measuredHeight.toFixed(4)} × ${measuredDepth.toFixed(4)} m, ` +
      `Soll ${asset.width} × ${asset.nativeHeight} × ${asset.depth} m). 2D-Silhouette statt Modell.`;

  return {
    id: asset.id,
    label: asset.label,
    targetHeight: asset.height,
    measuredHeight,
    targetWidth: asset.width,
    measuredWidth,
    targetDepth: asset.depth,
    measuredDepth,
    factor,
    worstDeviation,
    ok,
    warning,
  };
}
