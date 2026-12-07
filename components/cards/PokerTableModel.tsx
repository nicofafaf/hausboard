"use client";

import { useGLTF } from "@react-three/drei";
import { Component, useEffect, useMemo } from "react";
import type { ReactNode } from "react";
import * as THREE from "three";

/**
 * Der gekaufte Pokertisch. Die Datei bleibt auf dem Server und wird nur in die
 * Szene geladen – kein Download-Ordner, keine Weiter­gabe der Einzeldateien.
 */
export const POKER_TABLE_URL = "/3d/table/poker_table.glb";

/** Breite, auf die das Modell gebracht wird; die Karten sind darauf abgestimmt. */
export const TABLE_WIDTH = 5.6;

/** Ausmaße der Spielfläche, sobald das Modell vermessen ist. */
export interface TableBounds {
  halfWidth: number;
  halfDepth: number;
}

export const DEFAULT_BOUNDS: TableBounds = { halfWidth: 2.5, halfDepth: 2.5 };

function normalizeTable(scene: THREE.Object3D): { object: THREE.Object3D; bounds: TableBounds } {
  const root = scene.clone(true);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });

  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  box.getSize(size);
  const span = Math.max(size.x, size.z) || 1;
  root.scale.setScalar(TABLE_WIDTH / span);
  root.updateMatrixWorld(true);

  const fitted = new THREE.Box3().setFromObject(root);
  root.position.x -= (fitted.min.x + fitted.max.x) / 2;
  root.position.z -= (fitted.min.z + fitted.max.z) / 2;
  // Spielfläche auf Höhe 0: Karten liegen direkt auf dem Filz.
  root.position.y -= fitted.max.y;

  const span2 = new THREE.Vector3();
  fitted.getSize(span2);
  return { object: root, bounds: { halfWidth: span2.x / 2, halfDepth: span2.z / 2 } };
}

export function PokerTableModel({ onBounds }: { onBounds?: (bounds: TableBounds) => void }) {
  const { scene } = useGLTF(POKER_TABLE_URL);
  const { object, bounds } = useMemo(() => normalizeTable(scene), [scene]);

  useEffect(() => {
    onBounds?.(bounds);
  }, [bounds, onBounds]);

  return <primitive object={object} />;
}

/** Gezeichneter Tisch als Rückfallebene, wenn das Modell nicht lädt. */
export function DrawnTable({ felt = "#21382c", rail = "#b08d3a" }: { felt?: string; rail?: string }) {
  return (
    <group>
      <mesh position={[0, -0.07, 0]} receiveShadow>
        <cylinderGeometry args={[2.5, 2.5, 0.14, 64]} />
        <meshStandardMaterial color={felt} roughness={0.92} metalness={0.03} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.5, 0.045, 16, 96]} />
        <meshStandardMaterial color={rail} roughness={0.35} metalness={0.75} />
      </mesh>
    </group>
  );
}

interface BoundaryState {
  failed: boolean;
}

/** Ohne Modell bleibt der Tisch gezeichnet – nie eine Fehlermeldung im Bild. */
export class TableBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

useGLTF.preload(POKER_TABLE_URL);
