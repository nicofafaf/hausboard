"use client";

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { BRETT_MODEL_SCALE, brettAssetPath, brettAssetVariant } from "@/lib/familieparty/brett-assets";
import type { BrettProfile } from "@/lib/familieparty/brett-budget";
import { getDraco } from "./brett-load";

/**
 * Laden der Spielfiguren (Welle H).
 *
 * Die GLBs sind skinned Meshes mit PBR-Material und den Clips „Idle" und
 * „Walk". Der Decoder liegt lokal unter /vendor/draco. Jede Figur wird einmal
 * pro Fassung geladen und im Modul-Cache gehalten; jede Person bekommt eine
 * eigene Kopie mit eigenem Skelett, damit die Animationen unabhängig laufen.
 */

export const FIGUREN_IDS = ["figur-01", "figur-02", "figur-03", "figur-04"] as const;
export type FigurId = (typeof FIGUREN_IDS)[number];

let loader: GLTFLoader | null = null;

function getLoader(): GLTFLoader {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setDRACOLoader(getDraco());
  }
  return loader;
}

export interface FigurVorlage {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
}

const settled = new Map<string, FigurVorlage>();
const pending = new Map<string, Promise<FigurVorlage>>();

function loadOnce(id: FigurId, profile: BrettProfile): Promise<FigurVorlage> {
  const url = brettAssetPath(id, brettAssetVariant(profile));
  return getLoader()
    .loadAsync(url)
    .then((gltf) => {
      gltf.scene.scale.setScalar(BRETT_MODEL_SCALE);
      gltf.scene.updateMatrixWorld(true);
      const vorlage: FigurVorlage = { scene: gltf.scene, clips: gltf.animations ?? [] };
      settled.set(`${id}:${profile}`, vorlage);
      pending.delete(`${id}:${profile}`);
      return vorlage;
    })
    .catch((error) => {
      pending.delete(`${id}:${profile}`);
      console.warn(`[familieparty3d] Spielfigur ${id} nicht ladbar (${url}): ${String(error)}`);
      throw error;
    });
}

/** Synchroner Blick in den Cache, sonst Ladeversprechen werfen (Suspense). */
export function useFigurVorlage(id: FigurId, profile: BrettProfile): FigurVorlage {
  const key = `${id}:${profile}`;
  const done = settled.get(key);
  if (done) return done;
  let running = pending.get(key);
  if (!running) {
    running = loadOnce(id, profile);
    pending.set(key, running);
  }
  throw running;
}

/** Lädt alle vier Figuren im Voraus, parallel zum Aufbau der Szene. */
export function figurenVorwaermen(profile: BrettProfile): void {
  for (const id of FIGUREN_IDS) {
    const key = `${id}:${profile}`;
    if (settled.has(key) || pending.has(key)) continue;
    const running = loadOnce(id, profile);
    // Der Fehler wird beim Suspense-Wurf erneut gemeldet; hier nur auffangen.
    running.catch(() => undefined);
    pending.set(key, running);
  }
}

/** Eigene Kopie einer Figur mit eigenem Skelett. */
export function kloneFigur(vorlage: FigurVorlage): THREE.Group {
  const copy = cloneSkinned(vorlage.scene) as THREE.Group;
  copy.traverse((node) => {
    const mesh = node as THREE.SkinnedMesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    }
  });
  return copy;
}
