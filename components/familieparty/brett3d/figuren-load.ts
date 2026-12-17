"use client";

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { BRETT_MODEL_SCALE, brettAssetPath } from "@/lib/familieparty/brett-assets";
import type { BrettProfile } from "@/lib/familieparty/brett-budget";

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
    const draco = new DRACOLoader();
    draco.setDecoderPath("/vendor/draco/");
    draco.setDecoderConfig({ type: "wasm" });
    draco.preload();
    loader = new GLTFLoader();
    loader.setDRACOLoader(draco);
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
  const url = brettAssetPath(id, profile === "phone" ? "lod" : "tv");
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
