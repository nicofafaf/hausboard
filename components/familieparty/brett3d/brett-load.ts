"use client";

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { SimplifyModifier } from "three/examples/jsm/modifiers/SimplifyModifier.js";
import {
  brettAsset,
  brettAssetFallback,
  brettAssetPath,
  brettAssetVariant,
  measureBrettAsset,
  type BrettAsset,
  type BrettAssetId,
  type BrettMeasurement,
} from "@/lib/familieparty/brett-assets";
import type { BrettProfile } from "@/lib/familieparty/brett-budget";

/**
 * Laden der Brett-Modelle.
 *
 * Der Decoder liegt lokal unter /vendor/draco (kein CDN). Jedes Asset wird
 * einmal pro Fassung geladen und im Modul-Cache gehalten; die Geometrie wird
 * auf das Sollmaß gebracht, die Mitte auf x/z = 0 gesetzt und die Unterkante
 * auf y = 0. Fehlt eine Datei oder weicht sie über 5 % ab, gibt es keine
 * Ausnahme, sondern einen Datensatz mit `fallback` – die Szene zeichnet dann
 * eine Silhouette und das Spiel läuft weiter.
 */

/** Decoder lokal, aus public/vendor/draco. */
const DRACO_PATH = "/vendor/draco/";

let gltfLoader: GLTFLoader | null = null;
let dracoLoader: DRACOLoader | null = null;

/** Gemeinsamer Draco-Decoder für Brett-Assets und Figuren (nur ein Download). */
export function getDraco(): DRACOLoader {
  if (!dracoLoader) {
    dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath(DRACO_PATH);
    dracoLoader.setDecoderConfig({ type: "wasm" });
    dracoLoader.preload();
  }
  return dracoLoader;
}

function getLoader(): GLTFLoader {
  if (!gltfLoader) {
    gltfLoader = new GLTFLoader();
    gltfLoader.setDRACOLoader(getDraco());
  }
  return gltfLoader;
}

export interface BrettSubmesh {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Position des Meshes im normalisierten Asset-Raum. */
  matrix: THREE.Matrix4;
}

export type BrettFallbackKind = "none" | "ersatzmodell" | "silhouette";

export interface LoadedBrettAsset {
  /** Angefragte id. */
  requestedId: BrettAssetId;
  /** Tatsächlich geladene id (bei Ersatzmodell abweichend). */
  id: BrettAssetId;
  label: string;
  asset: BrettAsset;
  submeshes: BrettSubmesh[];
  measurement: BrettMeasurement | null;
  triangles: number;
  fallback: BrettFallbackKind;
  note: string | null;
  loadMs: number;
}

const settled = new Map<string, LoadedBrettAsset>();
const pending = new Map<string, Promise<LoadedBrettAsset>>();

function triangleCount(geometry: THREE.BufferGeometry): number {
  const index = geometry.getIndex();
  if (index) return index.count / 3;
  const position = geometry.getAttribute("position");
  return position ? position.count / 3 : 0;
}

/**
 * Aus jedem Standard-Material wird eine matte Lambert-Fläche: nur Farbe und
 * Textur, keine Normal-Map, kein Metall, keine Rauheit. Das ist billiger zu
 * rechnen und passt zum flachen Brett-Look.
 */
const surfaces = new Map<string, THREE.MeshLambertMaterial>();

function matteSurface(source: THREE.Material, vertexColors: boolean): THREE.Material {
  const standard = source as THREE.MeshStandardMaterial;
  const cached = surfaces.get(source.uuid);
  if (cached) return cached;
  const matte = new THREE.MeshLambertMaterial({
    color: standard.color ?? new THREE.Color(0xffffff),
    map: standard.map ?? null,
    transparent: standard.transparent === true,
    opacity: standard.opacity ?? 1,
    side: standard.side ?? THREE.FrontSide,
    vertexColors,
  });
  surfaces.set(source.uuid, matte);
  return matte;
}

/**
 * Alle Meshes mit demselben Material werden zu einer Geometrie zusammengelegt.
 * Aus 43 Würfel-Meshes werden so drei Draw Calls statt 43 – wichtig fürs Handy.
 */
function collectSubmeshes(root: THREE.Object3D): BrettSubmesh[] {
  root.updateMatrixWorld(true);
  const groups = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const source = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!source) return;
    const key = (source as THREE.Material).uuid;
    const group = groups.get(key) ?? {
      material: source as THREE.Material,
      geometries: [],
    };
    group.geometries.push(mesh.geometry.clone().applyMatrix4(mesh.matrixWorld));
    groups.set(key, group);
  });

  const identity = new THREE.Matrix4();
  const merged: BrettSubmesh[] = [];
  const withColor = (geometry: THREE.BufferGeometry) => geometry.getAttribute("color") !== undefined;
  for (const group of groups.values()) {
    const vertexColors = group.geometries.some(withColor);
    const material = matteSurface(group.material, vertexColors);
    if (group.geometries.length === 1) {
      merged.push({ geometry: group.geometries[0], material, matrix: identity });
      continue;
    }
    try {
      const geometry = mergeGeometries(group.geometries, false);
      if (!geometry) throw new Error("merge fehlgeschlagen");
      merged.push({ geometry, material, matrix: identity });
      for (const part of group.geometries) part.dispose();
    } catch {
      // Kein Zusammenlegen möglich (verschiedene Attribute): einzeln zeichnen.
      for (const part of group.geometries) {
        merged.push({ geometry: part, material, matrix: identity });
      }
    }
  }
  return merged;
}

/**
 * Große Modelle werden beim Laden vereinfacht. Die Form bleibt, die Zahl der
 * Dreiecke sinkt; kleine Modelle bleiben unangetastet.
 */
const SIMPLIFY_RATIO: Partial<Record<BrettAssetId, number>> = {
  taler: 0.25,
  schluessel: 0.35,
};

function simplifySubmeshes(
  submeshes: BrettSubmesh[],
  id: BrettAssetId,
): BrettSubmesh[] {
  const ratio = SIMPLIFY_RATIO[id];
  if (!ratio) return submeshes;
  const modifier = new SimplifyModifier();
  return submeshes.map((sub) => {
    const triangles = triangleCount(sub.geometry);
    if (triangles < 2_000) return sub;
    try {
      const vertices = sub.geometry.getAttribute("position").count;
      const simple = modifier.modify(sub.geometry, Math.floor(vertices * (1 - ratio)));
      simple.computeVertexNormals();
      sub.geometry.dispose();
      return { ...sub, geometry: simple };
    } catch {
      return sub;
    }
  });
}

function emptyRecord(
  requestedId: BrettAssetId,
  fallback: BrettFallbackKind,
  note: string,
  loadMs: number,
  measurement: BrettMeasurement | null = null,
): LoadedBrettAsset {
  const asset = brettAsset(requestedId);
  return {
    requestedId,
    id: requestedId,
    label: asset.label,
    asset,
    submeshes: [],
    measurement,
    triangles: 0,
    fallback,
    note,
    loadMs,
  };
}

/**
 * Normalisieren: mit 0,01 skalieren, Box messen, auf Sollmaß bringen, Mitte
 * auf x/z = 0, Unterkante auf y = 0.
 */
function normalize(root: THREE.Object3D, asset: BrettAsset): BrettMeasurement {
  root.scale.setScalar(asset.scale);
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);

  const first = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  const measurement = measureBrettAsset(asset, {
    width: first.x,
    height: first.y,
    depth: first.z,
  });
  if (!measurement.ok) return measurement;

  root.scale.multiplyScalar(measurement.factor);
  root.updateMatrixWorld(true);

  // Geländeteile stehen schon in Brettkoordinaten; ihr Ursprung ist die
  // Brettmitte, nicht die Mitte der eigenen Box.
  if (asset.anchor !== "origin") {
    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    root.position.x -= center.x;
    root.position.z -= center.z;
    root.position.y -= box.min.y;
    root.updateMatrixWorld(true);
  }
  return measurement;
}

async function loadOnce(requestedId: BrettAssetId, profile: BrettProfile): Promise<LoadedBrettAsset> {
  const started = performance.now();
  const asset = brettAsset(requestedId);
  // TV lädt die vollen Modelle, das Handy die LOD-Dateien.
  const variant = brettAssetVariant(profile);
  const url = brettAssetPath(requestedId, variant);

  try {
    const gltf = await getLoader().loadAsync(url);
    const measurement = normalize(gltf.scene, asset);

    if (!measurement.ok) {
      if (measurement.warning) console.warn(measurement.warning);
      return emptyRecord(
        requestedId,
        "silhouette",
        "Modell weicht über 5 % ab",
        performance.now() - started,
        measurement,
      );
    }

    const submeshes = simplifySubmeshes(collectSubmeshes(gltf.scene), requestedId);
    const triangles = submeshes.reduce((total, sub) => total + triangleCount(sub.geometry), 0);

    return {
      requestedId,
      id: requestedId,
      label: asset.label,
      asset,
      submeshes,
      measurement,
      triangles,
      fallback: "none",
      note: null,
      loadMs: performance.now() - started,
    };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    const alternative = brettAssetFallback(requestedId);
    if (alternative) {
      const replaced = await loadBrettAsset(alternative, profile);
      console.warn(
        `[familieparty3d] ${asset.label} fehlt (${url}): ${reason}. Ersatz: ${brettAsset(alternative).label}.`,
      );
      return {
        ...replaced,
        requestedId,
        fallback: "ersatzmodell",
        note: `Datei fehlt, ${brettAsset(alternative).label} steht ein`,
        loadMs: performance.now() - started,
      };
    }
    console.warn(
      `[familieparty3d] ${asset.label} fehlt (${url}): ${reason}. 2D-Silhouette, das Spiel läuft weiter.`,
    );
    return emptyRecord(
      requestedId,
      "silhouette",
      "Datei fehlt oder ist nicht lesbar",
      performance.now() - started,
    );
  }
}

/** Einmal laden, im Modul-Cache halten. */
export function loadBrettAsset(
  requestedId: BrettAssetId,
  profile: BrettProfile,
): Promise<LoadedBrettAsset> {
  const key = `${requestedId}:${profile}`;
  const done = settled.get(key);
  if (done) return Promise.resolve(done);
  const running = pending.get(key);
  if (running) return running;

  const promise = loadOnce(requestedId, profile).then((record) => {
    settled.set(key, record);
    pending.delete(key);
    return record;
  });
  pending.set(key, promise);
  return promise;
}

/** Synchroner Blick auf den Cache – für Messwerte und die Textliste. */
export function brettLoadReport(): LoadedBrettAsset[] {
  return [...settled.values()];
}

/**
 * Die Assets, die die Bühne in jedem Fall zeigt: Gelände, Wege, Brücken,
 * Sockel, Kulissen, Wegweiser und Finale. Sie werden beim Einhängen der
 * Szene sofort angestoßen, damit die Downloads parallel zum Aufbau laufen.
 * Taler und Schlüssel bleiben absichtlich draußen: sie kommen nur beim
 * jeweiligen Ereignis dazu und würden das Ladegewicht unnötig erhöhen.
 */
export const BRETT_KERN_ASSETS: readonly BrettAssetId[] = [
  "fluss",
  "ufer",
  "weg",
  "bruecke-neckarsteg",
  "bruecke-wartberg",
  "schild-neckarsteg",
  "schild-wartberg",
  "finale-schleuse-horkheim",
  "sockel-01",
  "sockel-02",
  "sockel-03",
  "sockel-04",
  "sockel-05",
  "sockel-06",
  "sockel-07",
  "sockel-08",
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
];

/** Lädt die Kern-Assets im Voraus; Fehler landen wie beim normalen Laden im Cache. */
export function brettVorwaermen(profile: BrettProfile): void {
  for (const id of BRETT_KERN_ASSETS) void loadBrettAsset(id, profile);
}

/**
 * Suspense-Haken: würfelt das Ladeversprechen, bis das Asset bereit ist.
 * `loadBrettAsset` wirft nie, deshalb braucht die Szene keine Fehlergrenze.
 */
export function useBrettAsset(id: BrettAssetId, profile: BrettProfile): LoadedBrettAsset {
  const key = `${id}:${profile}`;
  const done = settled.get(key);
  if (done) return done;
  throw loadBrettAsset(id, profile);
}
