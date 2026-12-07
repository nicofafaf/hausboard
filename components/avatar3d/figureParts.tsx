"use client";

/**
 * Gemeinsame Bausteine für jede 3D-Figur: Basis-Körper auf feste Höhe
 * bringen und die echten Teile (Frisur, Bart, Augenbrauen) an denselben
 * Ursprung hängen. Teile kommen in denselben Originalmaßen wie der Körper –
 * sie erben dessen Skalierung, ohne eigene Rechnerei.
 */
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

/** Auf diese Höhe wird jeder Körper gebracht, egal was der Export liefert. */
export const FIGURE_UNITS = 1.75;

/**
 * Modelle kommen in fremden Einheiten und mit beliebigem Ursprung. Hier wird
 * jedes Modell auf eine feste Höhe gebracht und mit den Füßen auf den Boden
 * gestellt – sonst steht die Figur halb im Haus.
 */
export function normalizeFigure(root: THREE.Object3D, units = FIGURE_UNITS) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const factor = units / (size.y || units);
  root.scale.multiplyScalar(factor);
  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root);
  root.position.y -= fitted.min.y;
  root.position.x -= (fitted.min.x + fitted.max.x) / 2;
  root.position.z -= (fitted.min.z + fitted.max.z) / 2;
  return root;
}

/** Ein Körper als Klon, schon auf Figurhöhe gebracht. */
export function useBodyModel(url: string) {
  const { scene } = useGLTF(url);
  return useMemo(() => normalizeFigure(cloneSkinned(scene)), [scene, url]);
}

/**
 * Ein echtes Teil an einen vorhandenen Körper hängen. Die Materialien bleiben
 * die des Pakets (WebP-Texturen), damit die Vorschau genau das zeigt, was
 * später am TV steht.
 */
export function PartAttachment({
  parent,
  path,
}: {
  parent: THREE.Object3D | null;
  path: string | null | undefined;
}) {
  if (!path) return null;
  return <AttachmentModel parent={parent} path={path} />;
}

function AttachmentModel({ parent, path }: { parent: THREE.Object3D | null; path: string }) {
  const { scene } = useGLTF(path);
  useEffect(() => {
    if (!parent) return;
    const copy = cloneSkinned(scene);
    copy.traverse((node) => {
      const mesh = node as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
    });
    parent.add(copy);
    return () => {
      parent.remove(copy);
    };
  }, [parent, path, scene]);
  return null;
}
