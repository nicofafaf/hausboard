"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, memo, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { BrettAssetId } from "@/lib/familieparty/brett-assets";
import { useBrettAsset } from "./brett-load";
import type { BrettProfile } from "@/lib/familieparty/brett-budget";
import {
  BRETT_CAMERA_FOV,
  BRETT_FIELD_SIZE,
  BRETT_PATH_WIDTH,
  brettBoardSize,
  brettCameraPose,
  brettFields,
  brettLandmarks,
  brettPathSegments,
  brettRivers,
  brettTerraces,
  type BrettCameraMode,
  type BrettLayout,
  type BrettPlacement,
  type BrettPoint,
} from "@/lib/familieparty/brett-layout";

/**
 * Das 3D-Brett als Landschaft: Grundplatte, Terrassen am Neckar, Messingweg,
 * Plattformen mit Farbring und Kulisse. Farben: Hintergrund #0b0d10, Fläche
 * #14181d, Text #f2efe9, Messing #c9a227, gedämpft #9aa3ad, Linie #262c34.
 */

export type BrettFeedbackKind = "wurf" | "taler" | "schluessel" | "schleuse" | "shop";

export interface BrettFeedback {
  kind: BrettFeedbackKind;
  token: number;
  die?: number | null;
}

export interface BrettSceneStats {
  fps: number;
  drawCalls: number;
  triangles: number;
}

export interface BrettSceneProps {
  profile: BrettProfile;
  layout: BrettLayout;
  focus: BrettPoint | null;
  reducedMotion: boolean;
  feedback: BrettFeedback | null;
  shadows: boolean;
  shadowMapSize: number;
  cameraMode: BrettCameraMode;
  renderScale: number;
  /** Wahr, solange sich eine Figur wirklich bewegt; sonst steht das Bild. */
  moving?: boolean;
  onStats?: (stats: BrettSceneStats) => void;
  onReady?: () => void;
}

const BRASS = "#c9a227";
const MUTED = "#9aa3ad";
const PLATFORM_HEIGHT = 0.006;

/** Farbe je Feldtyp: Gold, Rot, Blau, Grün, Messing. */
const EFFECT_COLOR: Record<string, string> = {
  start: "#f6c453",
  taler: "#f6c453",
  schluessel: "#f6c453",
  duell: "#ef8f7a",
  nacht: "#ef8f7a",
  ereignis: "#7fa8d8",
  gabelung: "#7fa8d8",
  shop: "#7fc47f",
  finale: "#f2d98a",
};

/** Die Zählerfläche; dorthin springt der Taler. */
export const BRETT_COUNTER_POSITION: BrettPoint = { x: 0.4, z: 0.24 };

interface ColorBox {
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  y: number;
  color: string;
}

/** Mehrere Kästen mit Vertexfarben: eine Terrappe kostet einen Draw Call. */
function mergedBoxes(boxes: ColorBox[]): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  for (const box of boxes) {
    const geometry = new THREE.BoxGeometry(box.width, box.height, box.depth);
    geometry.translate(box.x, box.y, box.z);
    const color = new THREE.Color(box.color);
    const count = geometry.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return merged;
}

interface RibbonStrip {
  from: BrettPoint;
  to: BrettPoint;
  width: number;
  color: THREE.Color;
  fromY: number;
  toY: number;
}

/** Bänder als eine Geometrie: Weg, Viertelrahmen und Uferlinien zusammen. */
function ribbonGeometry(strips: RibbonStrip[]): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  for (const strip of strips) {
    const dx = strip.to.x - strip.from.x;
    const dz = strip.to.z - strip.from.z;
    const length = Math.hypot(dx, dz) || 1;
    const nx = (-dz / length) * (strip.width / 2);
    const nz = (dx / length) * (strip.width / 2);
    const base = positions.length / 3;
    const corners: Array<[number, number]> = [
      [strip.from.x + nx, strip.from.z + nz],
      [strip.from.x - nx, strip.from.z - nz],
      [strip.to.x - nx, strip.to.z - nz],
      [strip.to.x + nx, strip.to.z + nz],
    ];
    corners.forEach(([x, z], corner) => {
      positions.push(x, corner < 2 ? strip.fromY : strip.toY, z);
      colors.push(strip.color.r, strip.color.g, strip.color.b);
    });
    indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function ModelMeshes({ loaded, shadows }: { loaded: ReturnType<typeof useBrettAsset>; shadows: boolean }) {
  const meshes = useMemo(
    () =>
      loaded.submeshes.map((sub) => {
        const mesh = new THREE.Mesh(sub.geometry, sub.material);
        mesh.applyMatrix4(sub.matrix);
        mesh.castShadow = shadows && loaded.asset.shadow;
        mesh.receiveShadow = false;
        return mesh;
      }),
    [loaded, shadows],
  );
  return (
    <>
      {meshes.map((mesh, index) => (
        <primitive key={index} object={mesh} />
      ))}
    </>
  );
}

function InstancedModel({
  id,
  placements,
  profile,
  shadows,
}: {
  id: BrettAssetId;
  placements: BrettPlacement[];
  profile: BrettProfile;
  shadows: boolean;
}) {
  const loaded = useBrettAsset(id, profile);
  const objects = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const matrix = new THREE.Matrix4();
    return loaded.submeshes.map((sub) => {
      const mesh = new THREE.InstancedMesh(sub.geometry, sub.material, placements.length);
      placements.forEach((placement, index) => {
        position.set(placement.x, placement.y ?? 0, placement.z);
        quaternion.setFromAxisAngle(up, placement.rotationY);
        matrix.compose(position, quaternion, scale).multiply(sub.matrix);
        mesh.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = shadows && loaded.asset.shadow;
      return mesh;
    });
  }, [loaded, placements, shadows]);

  useEffect(() => () => objects.forEach((object) => object.dispose()), [objects]);

  if (loaded.fallback === "silhouette" || placements.length === 0) return null;
  return (
    <>
      {objects.map((object, index) => (
        <primitive key={index} object={object} />
      ))}
    </>
  );
}

/** Grundplatte: der Tisch, auf dem die Landschaft liegt. */
function Ground() {
  const band = useMemo(() => {
    const brass = new THREE.Color("#6b5a1c");
    const { width, depth } = brettBoardSize();
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    const corners: BrettPoint[] = [
      { x: -halfWidth, z: -halfDepth },
      { x: halfWidth, z: -halfDepth },
      { x: halfWidth, z: halfDepth },
      { x: -halfWidth, z: halfDepth },
    ];
    const strips: RibbonStrip[] = [];
    for (let index = 0; index < 4; index += 1) {
      strips.push({
        from: corners[index],
        to: corners[(index + 1) % 4],
        width: 0.004,
        color: brass,
        fromY: 0.0016,
        toY: 0.0016,
      });
    }
    return ribbonGeometry(strips);
  }, []);

  const board = brettBoardSize();
  return (
    <>
      <mesh position={[0, -0.006, 0]} receiveShadow>
        <boxGeometry args={[board.width + 0.1, 0.012, board.depth + 0.08]} />
        <meshLambertMaterial color="#10151a" />
      </mesh>
      <mesh geometry={band}>
        <meshBasicMaterial vertexColors transparent opacity={0.75} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Terrassen: eigene Höhe, eigener Boden, dunkle Einfassung, Messingkante. */
function Terraces() {
  const terraces = useMemo(() => brettTerraces(), []);
  const bodies = useMemo(
    () =>
      mergedBoxes(
        terraces.map((terrace) => ({
          x: terrace.x,
          z: terrace.z,
          width: terrace.width,
          depth: terrace.depth,
          height: terrace.height,
          y: terrace.height / 2,
          color: "#0b0d10",
        })),
      ),
    [terraces],
  );

  const floors = useMemo(
    () =>
      mergedBoxes(
        terraces.map((terrace) => ({
          x: terrace.x,
          z: terrace.z,
          width: terrace.width - 0.01,
          depth: terrace.depth - 0.01,
          height: 0.0018,
          y: terrace.height + 0.0006,
          color: terrace.color,
        })),
      ),
    [terraces],
  );

  const frames = useMemo(() => {
    const strips: RibbonStrip[] = [];
    const brass = new THREE.Color(BRASS);
    for (const terrace of terraces) {
      const halfWidth = (terrace.width - 0.006) / 2;
      const halfDepth = (terrace.depth - 0.006) / 2;
      const corners: BrettPoint[] = [
        { x: terrace.x - halfWidth, z: terrace.z - halfDepth },
        { x: terrace.x + halfWidth, z: terrace.z - halfDepth },
        { x: terrace.x + halfWidth, z: terrace.z + halfDepth },
        { x: terrace.x - halfWidth, z: terrace.z + halfDepth },
      ];
      for (let index = 0; index < 4; index += 1) {
        strips.push({
          from: corners[index],
          to: corners[(index + 1) % 4],
          width: 0.0035,
          color: brass,
          fromY: terrace.height + 0.0022,
          toY: terrace.height + 0.0022,
        });
      }
    }
    return ribbonGeometry(strips);
  }, [terraces]);

  return (
    <>
      {bodies ? (
        <mesh geometry={bodies} receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
      ) : null}
      {floors ? (
        <mesh geometry={floors} receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
      ) : null}
      <mesh geometry={frames}>
        <meshBasicMaterial vertexColors transparent opacity={0.7} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Der Neckar: ruhige Fläche, Wellen über Vertexfarben, kein Glanz. */
function River() {
  const rivers = useMemo(() => brettRivers(), []);
  const geometries = useMemo(
    () =>
      rivers.map((band) => {
        const geometry = new THREE.PlaneGeometry(band.width, band.depth, 48, 8);
        geometry.rotateX(-Math.PI / 2);
        geometry.translate(band.x, 0.0012, band.z);
        const base = new THREE.Color("#1b5b60");
        const light = new THREE.Color("#31908c");
        const position = geometry.attributes.position;
        const colors = new Float32Array(position.count * 3);
        for (let index = 0; index < position.count; index += 1) {
          const wave =
            (Math.sin(position.getX(index) * 42 + position.getZ(index) * 70) +
              Math.sin(position.getX(index) * 17 - 1.2)) /
            4 +
            0.5;
          const color = base.clone().lerp(light, Math.max(0, Math.min(1, wave)) * 0.6);
          colors[index * 3] = color.r;
          colors[index * 3 + 1] = color.g;
          colors[index * 3 + 2] = color.b;
        }
        geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
        return geometry;
      }),
    [rivers],
  );

  useEffect(() => () => geometries.forEach((geometry) => geometry.dispose()), [geometries]);

  return (
    <>
      {geometries.map((geometry, index) => (
        <mesh key={index} geometry={geometry} receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
      ))}
    </>
  );
}

/** Der Weg: durchgehendes Messingband über den Plattformen. */
function PathBand() {
  const path = useMemo(() => brettPathSegments(), []);
  const geometry = useMemo(() => {
    const brass = new THREE.Color("#e5c25a");
    const shortcut = new THREE.Color("#9c8a5f");
    const strips: RibbonStrip[] = path.map((segment) => ({
      from: segment.from,
      to: segment.to,
      width: segment.shortcut ? BRETT_PATH_WIDTH * 0.85 : BRETT_PATH_WIDTH * 1.15,
      color: segment.shortcut ? shortcut : brass,
      fromY: segment.fromY + PLATFORM_HEIGHT + 0.0012,
      toY: segment.toY + PLATFORM_HEIGHT + 0.0012,
    }));
    return ribbonGeometry(strips);
  }, [path]);

  const bridges = useMemo(() => {
    const deck = new THREE.Color("#6a5334");
    const rail = new THREE.Color("#8a6f45");
    const strips: RibbonStrip[] = [];
    for (const segment of path) {
      const crossesRiver = segment.from.z * segment.to.z < 0;
      if (!crossesRiver) continue;
      const t = segment.from.z / (segment.from.z - segment.to.z);
      const center = {
        x: segment.from.x + (segment.to.x - segment.from.x) * t,
        z: 0,
      };
      strips.push({
        from: { x: center.x - 0.035, z: center.z },
        to: { x: center.x + 0.035, z: center.z },
        width: 0.05,
        color: deck,
        fromY: 0.009,
        toY: 0.009,
      });
      for (const side of [-0.03, 0.03]) {
        strips.push({
          from: { x: center.x - 0.035, z: center.z + side },
          to: { x: center.x + 0.035, z: center.z + side },
          width: 0.004,
          color: rail,
          fromY: 0.011,
          toY: 0.011,
        });
      }
    }
    return ribbonGeometry(strips);
  }, [path]);

  useEffect(
    () => () => {
      geometry.dispose();
      bridges.dispose();
    },
    [geometry, bridges],
  );

  return (
    <>
      <mesh geometry={bridges} renderOrder={2}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={geometry} renderOrder={4}>
        <meshBasicMaterial vertexColors transparent opacity={0.92} depthWrite={false} />
      </mesh>
    </>
  );
}

/** Plattformen, Trittsteine und leuchtende Ringe je Feld. */
function Fields() {
  const fields = useMemo(() => brettFields(), []);
  const terraces = useMemo(() => brettTerraces(), []);
  const platforms = useRef<THREE.InstancedMesh>(null);
  const rings = useRef<THREE.InstancedMesh>(null);
  const stones = useRef<THREE.InstancedMesh>(null);
  const ringGeometry = useMemo(() => {
    const geometry = new THREE.RingGeometry(BRETT_FIELD_SIZE * 0.37, BRETT_FIELD_SIZE * 0.46, 36);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  }, []);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const platformMesh = platforms.current;
    const ringMesh = rings.current;
    const stoneMesh = stones.current;
    if (!platformMesh || !ringMesh || !stoneMesh) return;
    const quarterColor = new Map(terraces.map((terrace) => [terrace.id, terrace.color]));
    fields.forEach((field, index) => {
      matrix.makeTranslation(field.x, field.y + PLATFORM_HEIGHT / 2, field.z);
      platformMesh.setMatrixAt(index, matrix);
      const base = new THREE.Color(quarterColor.get(field.quarter) ?? "#3b454f");
      platformMesh.setColorAt(index, base.lerp(new THREE.Color("#c9c3b4"), 0.35));
      matrix.makeTranslation(field.x, field.y + PLATFORM_HEIGHT + 0.0008, field.z);
      ringMesh.setMatrixAt(index, matrix);
      ringMesh.setColorAt(index, new THREE.Color(EFFECT_COLOR[field.effect] ?? MUTED));
      matrix.makeTranslation(field.x, field.y + PLATFORM_HEIGHT + 0.0016, field.z);
      stoneMesh.setMatrixAt(index, matrix);
    });
    for (const mesh of [platformMesh, ringMesh, stoneMesh]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }, [fields, terraces]);

  return (
    <>
      <instancedMesh
        ref={platforms}
        args={[undefined, undefined, fields.length]}
        receiveShadow
        frustumCulled={false}
      >
        <cylinderGeometry args={[BRETT_FIELD_SIZE / 2, BRETT_FIELD_SIZE / 2, PLATFORM_HEIGHT, 28]} />
        <meshLambertMaterial />
      </instancedMesh>
      <instancedMesh ref={rings} args={[undefined, undefined, fields.length]} frustumCulled={false}>
        <primitive object={ringGeometry} attach="geometry" />
        <meshBasicMaterial transparent opacity={0.92} depthWrite={false} side={THREE.DoubleSide} />
      </instancedMesh>
      <instancedMesh ref={stones} args={[undefined, undefined, fields.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.014, 0.014, 0.0016, 18]} />
        <meshLambertMaterial color="#c9a227" />
      </instancedMesh>
    </>
  );
}

/** Kulisse: Rathaus, Kiliansturm, Bäume, Kisten – dazu echte Modelle. */
function Landmarks({ profile, shadows }: { profile: BrettProfile; shadows: boolean }) {
  const landmarks = useMemo(() => brettLandmarks(), []);
  const buildings = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [];
    const add = (geometry: THREE.BufferGeometry, landmark: { x: number; z: number; y: number }, color: string) => {
      geometry.translate(landmark.x, landmark.y, landmark.z);
      const c = new THREE.Color(color);
      const count = geometry.attributes.position.count;
      const colors = new Float32Array(count * 3);
      for (let index = 0; index < count; index += 1) {
        colors[index * 3] = c.r;
        colors[index * 3 + 1] = c.g;
        colors[index * 3 + 2] = c.b;
      }
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      parts.push(geometry);
    };

    for (const landmark of landmarks) {
      const scale = landmark.scale;
      if (landmark.kind === "rathaus") {
        const body = new THREE.BoxGeometry(0.17, 0.084, 0.1);
        body.translate(0, 0.044, 0);
        add(body, landmark, "#cdb894");
        const roof = new THREE.ConeGeometry(0.115, 0.062, 4);
        roof.rotateY(Math.PI / 4);
        roof.translate(0, 0.117, 0);
        add(roof, landmark, "#8f3f36");
        const door = new THREE.BoxGeometry(0.026, 0.034, 0.006);
        door.translate(0, 0.019, 0.052);
        add(door, landmark, "#2b2320");
        const clock = new THREE.CylinderGeometry(0.012, 0.012, 0.004, 14);
        clock.rotateX(Math.PI / 2);
        clock.translate(0, 0.064, 0.052);
        add(clock, landmark, "#f2efe9");
      }
      if (landmark.kind === "turm") {
        const tower = new THREE.CylinderGeometry(0.023 * scale, 0.028 * scale, 0.105 * scale, 12);
        tower.translate(0, 0.0525 * scale, 0);
        add(tower, landmark, "#cbbca2");
        const collar = new THREE.CylinderGeometry(0.03 * scale, 0.03 * scale, 0.012 * scale, 12);
        collar.translate(0, 0.108 * scale, 0);
        add(collar, landmark, "#8a7a5e");
        const spire = new THREE.ConeGeometry(0.033 * scale, 0.06 * scale, 12);
        spire.translate(0, 0.143 * scale, 0);
        add(spire, landmark, "#4f7468");
      }
      if (landmark.kind === "baum") {
        const trunk = new THREE.CylinderGeometry(0.005 * scale, 0.007 * scale, 0.04 * scale, 8);
        trunk.translate(0, 0.02 * scale, 0);
        add(trunk, landmark, "#5a4632");
        const lower = new THREE.ConeGeometry(0.034 * scale, 0.06 * scale, 9);
        lower.translate(0, 0.06 * scale, 0);
        add(lower, landmark, "#39603f");
        const upper = new THREE.ConeGeometry(0.026 * scale, 0.05 * scale, 9);
        upper.translate(0, 0.092 * scale, 0);
        add(upper, landmark, "#416f47");
      }
      if (landmark.kind === "kiste") {
        const crate = new THREE.BoxGeometry(0.036 * scale, 0.03 * scale, 0.032 * scale);
        crate.translate(0, 0.015 * scale, 0);
        add(crate, landmark, "#7a5a34");
      }
    }

    if (parts.length === 0) return null;
    const merged = mergeGeometries(parts, false);
    for (const part of parts) part.dispose();
    return merged;
  }, [landmarks]);

  const signs = landmarks.filter(
    (landmark) => landmark.kind === "schild-neckarsteg" || landmark.kind === "schild-wartberg",
  );
  const shop = landmarks.filter((landmark) => landmark.kind === "tresen");

  return (
    <>
      {buildings ? (
        <mesh geometry={buildings} castShadow={shadows} receiveShadow>
          <meshLambertMaterial vertexColors />
        </mesh>
      ) : null}
      <InstancedModel
        id="shop-tresen-weindorf"
        placements={shop.map((landmark) => ({
          asset: "shop-tresen-weindorf",
          x: landmark.x,
          z: landmark.z,
          rotationY: landmark.rotationY,
          y: landmark.y,
        }))}
        profile={profile}
        shadows={shadows}
      />
      <Suspense fallback={null}>
        {(["schild-neckarsteg", "schild-wartberg"] as const).map((id) => {
          const group = signs.filter((landmark) => landmark.kind === id);
          if (group.length === 0) return null;
          return (
            <InstancedModel
              key={id}
              id={id}
              placements={group.map((landmark) => ({
                asset: id,
                x: landmark.x,
                z: landmark.z,
                rotationY: landmark.rotationY,
                y: landmark.y,
              }))}
              profile={profile}
              shadows={shadows}
            />
          );
        })}
      </Suspense>
    </>
  );
}

const PLAYER_COLORS = ["#f6c453", "#7fd1c7", "#e09ac0"];

/** Spielfigur: dunkler Fuß, farbiger Körper, heller Kopf – groß genug fürs Sofa. */
function Figure({
  figure,
  color,
  animating,
}: {
  figure: BrettLayout["figures"][number];
  color: string;
  animating: boolean;
}) {
  const body = useRef<THREE.Group>(null);

  useFrame((state) => {
    const node = body.current;
    if (!node) return;
    const hop = figure.active && animating ? Math.abs(Math.sin(state.clock.elapsedTime * 3.2)) * 0.012 : 0;
    node.position.y = figure.y + hop;
  });

  return (
    <group position={[figure.x, 0, figure.z]}>
      <mesh position={[0, figure.y + 0.0012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.03, 20]} />
        <meshBasicMaterial color="#05070a" transparent opacity={0.5} depthWrite={false} />
      </mesh>
      <group ref={body} position={[0, figure.y, 0]}>
        <mesh position={[0, 0.005, 0]}>
          <cylinderGeometry args={[0.022, 0.026, 0.01, 16]} />
          <meshLambertMaterial color="#161c22" />
        </mesh>
        <mesh position={[0, 0.032, 0]}>
          <cylinderGeometry args={[0.014, 0.021, 0.044, 16]} />
          <meshLambertMaterial color={color} />
        </mesh>
        <mesh position={[0, 0.052, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.008, 16]} />
          <meshLambertMaterial color="#f4ead2" />
        </mesh>
        <mesh position={[0, 0.069, 0]}>
          <sphereGeometry args={[0.022, 18, 14]} />
          <meshLambertMaterial color="#fdf7e8" />
        </mesh>
        <mesh position={[0, 0.078, 0]}>
          <sphereGeometry args={[0.008, 10, 8]} />
          <meshLambertMaterial color={color} />
        </mesh>
      </group>
    </group>
  );
}

function Figures({ layout, animating }: { layout: BrettLayout; animating: boolean }) {
  return (
    <>
      {layout.figures.map((figure, index) => (
        <Figure
          key={figure.id}
          figure={figure}
          color={PLAYER_COLORS[index % PLAYER_COLORS.length]}
          animating={animating}
        />
      ))}
    </>
  );
}

function useEventClock(feedback: BrettFeedback | null, kind: BrettFeedbackKind) {
  const started = useRef(0);
  const token = feedback?.kind === kind ? feedback.token : 0;
  useEffect(() => {
    if (token > 0) started.current = performance.now();
  }, [token]);
  return started;
}

function DiceProp({
  placement,
  profile,
  shadows,
  feedback,
}: {
  placement: BrettPlacement;
  profile: BrettProfile;
  shadows: boolean;
  feedback: BrettFeedback | null;
}) {
  const loaded = useBrettAsset("wuerfel", profile);
  const group = useRef<THREE.Group>(null);
  const started = useEventClock(feedback, "wurf");

  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const elapsed = started.current > 0 ? performance.now() - started.current : Infinity;
    const t = Math.min(1, elapsed / 760);
    node.position.set(placement.x, placement.y ?? 0, placement.z);
    node.rotation.set(0, placement.rotationY, 0);
    if (elapsed < 760) {
      node.position.y = (placement.y ?? 0) + Math.sin(Math.min(1, elapsed / 340) * Math.PI) * 0.06;
      node.rotation.y = placement.rotationY + t * Math.PI * 4;
      node.rotation.x = t * 0.5;
    }
  });

  if (loaded.fallback === "silhouette") return null;
  return (
    <group ref={group}>
      <ModelMeshes loaded={loaded} shadows={shadows} />
    </group>
  );
}

function CoinProp({
  placement,
  profile,
  shadows,
  feedback,
}: {
  placement: BrettPlacement;
  profile: BrettProfile;
  shadows: boolean;
  feedback: BrettFeedback | null;
}) {
  const loaded = useBrettAsset("taler", profile);
  const group = useRef<THREE.Group>(null);
  const progress = useRef(0);

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    const want = feedback?.kind === "taler" ? 1 : 0;
    progress.current += (want - progress.current) * Math.min(1, delta * 9);
    const ease = progress.current;
    node.position.set(
      THREE.MathUtils.lerp(placement.x, BRETT_COUNTER_POSITION.x, ease),
      Math.sin(ease * Math.PI) * 0.07 + (placement.y ?? 0),
      THREE.MathUtils.lerp(placement.z, BRETT_COUNTER_POSITION.z, ease),
    );
    node.rotation.y = placement.rotationY + ease * Math.PI * 2;
  });

  if (loaded.fallback === "silhouette") return null;
  return (
    <group ref={group}>
      <ModelMeshes loaded={loaded} shadows={shadows} />
    </group>
  );
}

function KeyProp({
  placement,
  profile,
  shadows,
  feedback,
}: {
  placement: BrettPlacement;
  profile: BrettProfile;
  shadows: boolean;
  feedback: BrettFeedback | null;
}) {
  const loaded = useBrettAsset("schluessel", profile);
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const started = useEventClock(feedback, "schluessel");

  useFrame(() => {
    const node = group.current;
    if (!node) return;
    const elapsed = started.current > 0 ? performance.now() - started.current : Infinity;
    const t = Math.min(1, elapsed / 600);
    node.position.set(placement.x, (placement.y ?? 0) + 0.004, placement.z);
    node.rotation.set(0, placement.rotationY + t * Math.PI * 2, 0);
    if (ring.current) {
      const material = ring.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.2 + (elapsed < 600 ? Math.sin(t * Math.PI) * 0.6 : 0);
    }
  });

  return (
    <>
      <mesh ref={ring} position={[placement.x, (placement.y ?? 0) + 0.013, placement.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.03, 0.038, 28]} />
        <meshBasicMaterial color={BRASS} transparent opacity={0.2} depthWrite={false} />
      </mesh>
      <group ref={group}>
        {loaded.fallback === "silhouette" ? null : <ModelMeshes loaded={loaded} shadows={shadows} />}
      </group>
    </>
  );
}

function CameraRig({
  focus,
  duration,
  mode,
}: {
  focus: BrettPoint | null;
  duration: number;
  mode: BrettCameraMode;
}) {
  const { camera, size } = useThree();
  const aspect = size.height > 0 ? size.width / size.height : 16 / 9;
  const animation = useRef<{
    fromPosition: THREE.Vector3;
    fromTarget: THREE.Vector3;
    toPosition: THREE.Vector3;
    toTarget: THREE.Vector3;
    start: number;
    duration: number;
  } | null>(null);
  const target = useRef(new THREE.Vector3(0, 0.012, 0));

  useEffect(() => {
    const pose = brettCameraPose(focus, aspect, mode);
    const toPosition = new THREE.Vector3(...pose.position);
    const toTarget = new THREE.Vector3(...pose.target);
    animation.current = {
      fromPosition: camera.position.clone(),
      fromTarget: target.current.clone(),
      toPosition,
      toTarget,
      start: performance.now(),
      duration,
    };
    if (duration <= 0) {
      camera.position.copy(toPosition);
      target.current.copy(toTarget);
      camera.lookAt(target.current);
    }
  }, [camera, duration, focus?.x, focus?.z, aspect, mode]);

  useFrame(() => {
    const current = animation.current;
    if (!current) return;
    const t = current.duration <= 0 ? 1 : Math.min(1, (performance.now() - current.start) / current.duration);
    const eased = t * t * (3 - 2 * t);
    camera.position.lerpVectors(current.fromPosition, current.toPosition, eased);
    target.current.lerpVectors(current.fromTarget, current.toTarget, eased);
    camera.lookAt(target.current);
  });

  return null;
}

/** Fordert nur dann neue Bilder an, wenn sich etwas bewegt. */
function FramePump({ active }: { active: boolean }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    if (!active) return;
    let frame = requestAnimationFrame(function loop() {
      invalidate();
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, [active, invalidate]);

  return null;
}

/** Ein einzelnes Bild, wenn sich der sichtbare Stand ändert. */
function Repaint({ a, b }: { a: unknown; b: unknown }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
  }, [a, b, invalidate]);
  return null;
}

function StatsWatcher({
  onStats,
  onReady,
}: {
  onStats?: (stats: BrettSceneStats) => void;
  onReady?: () => void;
}) {
  const { gl } = useThree();
  const frames = useRef(0);
  const last = useRef(performance.now());

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  useFrame(() => {
    frames.current += 1;
    const now = performance.now();
    const span = now - last.current;
    if (span < 1000) return;
    const fps = (frames.current * 1000) / span;
    frames.current = 0;
    last.current = now;
    onStats?.({
      fps: Math.round(fps * 10) / 10,
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    });
  });

  return null;
}

function Lights({ shadows, shadowMapSize }: { shadows: boolean; shadowMapSize: number }) {
  return (
    <>
      <hemisphereLight args={["#eef3f6", "#2a323a", 2.1]} />
      <directionalLight
        position={[0.8, 1.4, 0.9]}
        intensity={2.6}
        color="#ffe9c8"
        castShadow={shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-0.85}
        shadow-camera-right={0.85}
        shadow-camera-top={0.65}
        shadow-camera-bottom={-0.65}
        shadow-camera-near={0.1}
        shadow-camera-far={4}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-1, 0.8, -0.7]} intensity={0.55} color={BRASS} />
    </>
  );
}

function SceneContent({
  profile,
  layout,
  focus,
  reducedMotion,
  feedback,
  shadows,
  shadowMapSize,
  cameraMode,
  onStats,
  onReady,
  animating,
}: BrettSceneProps & { animating: boolean }) {
  const cameraDuration = reducedMotion || profile === "phone" ? 0 : 500;
  const showCoin = feedback?.kind === "taler";
  const showKey = feedback?.kind === "schluessel";
  const finale = layout.finale;

  return (
    <>
      <CameraRig focus={focus} duration={cameraDuration} mode={cameraMode} />
      <Lights shadows={shadows} shadowMapSize={shadowMapSize} />

      <Suspense fallback={null}>
        <Ground />
        <Terraces />
        <River />
        <Fields />
        <PathBand />
        <Landmarks profile={profile} shadows={shadows} />
        <Figures layout={layout} animating={animating} />

        {finale ? (
          <Suspense fallback={null}>
            <group position={[finale.x, finale.y ?? 0, finale.z]} rotation={[0, finale.rotationY, 0]}>
              <FinaleModel profile={profile} shadows={shadows} />
            </group>
          </Suspense>
        ) : null}

        {layout.dice ? (
          <DiceProp placement={layout.dice} profile={profile} shadows={shadows} feedback={feedback} />
        ) : null}

        {showCoin && layout.coins[0] ? (
          <CoinProp placement={layout.coins[0]} profile={profile} shadows={shadows} feedback={feedback} />
        ) : null}
        {layout.silhouettes.map((placement, index) => (
          <mesh
            key={`silhouette-${index}`}
            position={[placement.x, (placement.y ?? 0) + 0.014, placement.z]}
            rotation={[-Math.PI / 2, 0, 0]}
          >
            <ringGeometry args={[0.02, 0.03, 24]} />
            <meshBasicMaterial color={BRASS} transparent opacity={0.5} depthWrite={false} />
          </mesh>
        ))}

        {showKey && layout.key ? (
          <KeyProp placement={layout.key} profile={profile} shadows={shadows} feedback={feedback} />
        ) : null}

        <StatsWatcher onStats={onStats} onReady={onReady} />
        <Repaint a={layout} b={animating} />
      </Suspense>
    </>
  );
}

function FinaleModel({ profile, shadows }: { profile: BrettProfile; shadows: boolean }) {
  const loaded = useBrettAsset("finale-schleuse-horkheim", profile);
  if (loaded.fallback === "silhouette") return null;
  return <ModelMeshes loaded={loaded} shadows={shadows} />;
}

export default memo(function BrettScene(props: BrettSceneProps) {
  // Kurz nach Kamera-, Rückmelde- oder Schattenwechsel laufen Bilder: die
  // Kamera fährt, neue Modelle werden sichtbar. Danach zeichnet die Szene nur
  // noch, wenn sich eine Figur bewegt oder der sichtbare Stand wechselt.
  const [ruhePumpe, setRuhePumpe] = useState(true);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    setRuhePumpe(true);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setRuhePumpe(false), 1300);
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [props.focus, props.feedback, props.cameraMode, props.shadows, props.reducedMotion]);

  const moving = props.moving === true && !props.reducedMotion;

  return (
    <Canvas
      frameloop="demand"
      dpr={props.renderScale}
      flat
      shadows={props.shadows ? { type: THREE.PCFShadowMap } : false}
      camera={{
        fov: BRETT_CAMERA_FOV,
        position: brettCameraPose(props.focus, 16 / 9, props.cameraMode).position,
        near: 0.01,
        far: 12,
      }}
      gl={{
        // Kein MSAA: das Bild wird ohnehin aus 0,75-facher Auflösung hochgezogen.
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
      }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor(new THREE.Color("#0b0d10"), 1);
        scene.fog = new THREE.Fog("#0b0d10", 2.8, 4.6);
      }}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <SceneContent {...props} animating={moving} />
      <FramePump active={moving || ruhePumpe} />
    </Canvas>
  );
});
