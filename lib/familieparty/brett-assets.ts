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
  | "viertel-neckarsulm-mitte"
  | "viertel-neckarsulm-sued"
  | "viertel-heilbronn"
  | "viertel-boeckingen"
  | "viertel-horkheim"
  | "shop-tresen-weindorf"
  | "finale-schleuse-horkheim"
  | "figuren-sockel"
  | "schild-neckarsteg"
  | "schild-wartberg"
  | "fluss"
  | "ufer"
  | "weg"
  | "bruecke-neckarsteg"
  | "bruecke-wartberg"
  | "sockel-01"
  | "sockel-02"
  | "sockel-03"
  | "sockel-04"
  | "sockel-05"
  | "sockel-06"
  | "sockel-07"
  | "sockel-08"
  | "figur-01"
  | "figur-02"
  | "figur-03"
  | "figur-04"
  | "kulisse-01"
  | "kulisse-02"
  | "kulisse-03"
  | "kulisse-04"
  | "kulisse-05"
  | "kulisse-06"
  | "kulisse-07"
  | "kulisse-08"
  | "kulisse-09"
  | "kulisse-10";

/** Zehn Kulissen-Typen der Welle I, je Typ ein InstancedMesh. */
export const KULISSEN_IDS = [
  "kulisse-01",
  "kulisse-02",
  "kulisse-03",
  "kulisse-04",
  "kulisse-05",
  "kulisse-06",
  "kulisse-07",
  "kulisse-08",
  "kulisse-09",
  "kulisse-10",
] as const;

export type KulissenId = (typeof KULISSEN_IDS)[number];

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
  /**
   * Bezugspunkt der Datei. `center` (Standard) zentriert die Box auf x/z = 0
   * und setzt die Unterkante auf y = 0. `origin` lässt die Koordinaten
   * unverändert: Geländeteile liegen schon in Brettkoordinaten (cm, y = 0 ist
   * die Brettfläche) und werden direkt in die Szene gesetzt.
   */
  anchor?: "center" | "origin";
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
    nativeHeight: 0.02507,
    width: 0.04068,
    depth: 0.04068,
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
    id: "viertel-neckarsulm-mitte",
    label: "Viertel-Kachel Neckarsulm Mitte",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 1004,
    materials: 5,
    meshes: 27,
  },
  {
    id: "viertel-neckarsulm-sued",
    label: "Viertel-Kachel Neckarsulm Süd",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 1220,
    materials: 5,
    meshes: 36,
  },
  {
    id: "viertel-heilbronn",
    label: "Viertel-Kachel Heilbronn",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 944,
    materials: 5,
    meshes: 29,
  },
  {
    id: "viertel-boeckingen",
    label: "Viertel-Kachel Böckingen",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 908,
    materials: 6,
    meshes: 29,
  },
  {
    id: "viertel-horkheim",
    label: "Viertel-Kachel Horkheim",
    height: 0.0076,
    nativeHeight: 0.0076,
    width: 0.042,
    depth: 0.042,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 904,
    materials: 6,
    meshes: 26,
  },
  {
    id: "shop-tresen-weindorf",
    label: "Shop-Tresen Weindorf",
    height: 0.032,
    nativeHeight: 0.032,
    width: 0.042,
    depth: 0.0238,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 1552,
    materials: 7,
    meshes: 60,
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
  {
    id: "fluss",
    label: "Fluss",
    height: 0.0013,
    nativeHeight: 0.0012946,
    width: 1.3,
    depth: 0.250035,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 768,
    materials: 1,
    meshes: 1,
    anchor: "origin",
  },
  {
    id: "ufer",
    label: "Ufer",
    height: 0.0536314,
    nativeHeight: 0.0536314,
    width: 1.3,
    depth: 0.310116,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 2016,
    materials: 1,
    meshes: 2,
    anchor: "origin",
  },
  {
    id: "weg",
    label: "Weg",
    height: 0.0788522,
    nativeHeight: 0.0788522,
    width: 1.213863,
    depth: 0.659179,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 2016,
    materials: 3,
    meshes: 3,
    anchor: "origin",
  },
  {
    id: "sockel-01",
    label: "Feld-Sockel Start",
    height: 0.0111,
    nativeHeight: 0.0111,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 336,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-02",
    label: "Feld-Sockel Taler",
    height: 0.01035,
    nativeHeight: 0.01035,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 312,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-03",
    label: "Feld-Sockel Schlüssel",
    height: 0.0101,
    nativeHeight: 0.0101,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 296,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-04",
    label: "Feld-Sockel Duell",
    height: 0.0106,
    nativeHeight: 0.0106,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 296,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-05",
    label: "Feld-Sockel Nacht",
    height: 0.0104,
    nativeHeight: 0.0104,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 320,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-06",
    label: "Feld-Sockel Ereignis",
    height: 0.0105,
    nativeHeight: 0.0105,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 212,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-07",
    label: "Feld-Sockel Handel",
    height: 0.0104,
    nativeHeight: 0.0104,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 248,
    materials: 1,
    meshes: 1,
  },
  {
    id: "sockel-08",
    label: "Feld-Sockel Weg",
    height: 0.0105,
    nativeHeight: 0.0105,
    width: 0.109956,
    depth: 0.109956,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 296,
    materials: 1,
    meshes: 1,
  },
  {
    id: "bruecke-neckarsteg",
    label: "Brücke Neckarsteg",
    height: 0.0689,
    nativeHeight: 0.0689,
    width: 0.36,
    depth: 0.102,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 4116,
    materials: 2,
    meshes: 2,
  },
  {
    id: "bruecke-wartberg",
    label: "Brücke Wartberg",
    height: 0.0624,
    nativeHeight: 0.0624,
    width: 0.3402,
    depth: 0.0765,
    fit: "footprint",
    scale: BRETT_MODEL_SCALE,
    shadow: false,
    triangles: 6200,
    materials: 2,
    meshes: 2,
  },
  {
    id: "figur-01",
    label: "Spielfigur Messing",
    height: 0.07,
    nativeHeight: 0.07,
    width: 0.036,
    depth: 0.036,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 500,
    materials: 1,
    meshes: 1,
  },
  {
    id: "figur-02",
    label: "Spielfigur Elfenbein",
    height: 0.07,
    nativeHeight: 0.07,
    width: 0.036,
    depth: 0.036,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 536,
    materials: 1,
    meshes: 1,
  },
  {
    id: "figur-03",
    label: "Spielfigur Schiefer",
    height: 0.07,
    nativeHeight: 0.07,
    width: 0.036,
    depth: 0.036,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 508,
    materials: 1,
    meshes: 1,
  },
  {
    id: "figur-04",
    label: "Spielfigur Nachtwächter",
    height: 0.07,
    nativeHeight: 0.07,
    width: 0.036,
    depth: 0.036,
    fit: "height",
    scale: BRETT_MODEL_SCALE,
    shadow: true,
    triangles: 524,
    materials: 1,
    meshes: 1,
  },
  {
    id: "kulisse-01",
    label: "Kulisse Rathaus",
    height: 0.1165, nativeHeight: 0.1165, width: 0.146, depth: 0.0971,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 308, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-02",
    label: "Kulisse Kirchturm",
    height: 0.191, nativeHeight: 0.191, width: 0.06, depth: 0.06,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 324, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-03",
    label: "Kulisse Fachwerkhaus",
    height: 0.1072, nativeHeight: 0.1072, width: 0.096, depth: 0.0821,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 372, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-04",
    label: "Kulisse Brunnen",
    height: 0.0704, nativeHeight: 0.0704, width: 0.07, depth: 0.07,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 404, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-05",
    label: "Kulisse Marktstand",
    height: 0.0586, nativeHeight: 0.0586, width: 0.0778, depth: 0.04,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 432, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-06",
    label: "Kulisse Backsteinfabrik",
    height: 0.1425, nativeHeight: 0.1425, width: 0.126, depth: 0.0938,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 300, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-07",
    label: "Kulisse Pegelhaus",
    height: 0.0729, nativeHeight: 0.0729, width: 0.062, depth: 0.0678,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 216, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-08",
    label: "Kulisse Laterne",
    height: 0.1156, nativeHeight: 0.1156, width: 0.0372, depth: 0.023,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 336, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-09",
    label: "Kulisse Bank",
    height: 0.0393, nativeHeight: 0.0393, width: 0.058, depth: 0.0222,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 180, materials: 1, meshes: 1,
  },
  {
    id: "kulisse-10",
    label: "Kulisse Uferkran",
    height: 0.166, nativeHeight: 0.166, width: 0.126, depth: 0.044,
    fit: "footprint", scale: BRETT_MODEL_SCALE, shadow: true, triangles: 400, materials: 1, meshes: 1,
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
 * Fassung je Geräteklasse: Das TV zeigt die vollen Modelle, das Handy die
 * LOD-Dateien. Die Wahl hängt nur am Profil, nie an der Dateigröße.
 */
export function brettAssetVariant(profile: "tv" | "phone"): "tv" | "lod" {
  return profile === "phone" ? "lod" : "tv";
}

/**
 * Fehlt eine Viertel-Kachel, trägt die neutrale Kachel das Feld weiter.
 * Alles andere fällt auf die 2D-Silhouette zurück.
 */
export function brettAssetFallback(id: BrettAssetId): BrettAssetId | null {
  if (id.startsWith("viertel-")) return "tile-normal";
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
