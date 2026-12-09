"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { BrettAssetId } from "@/lib/familieparty/brett-assets";
import { brettAsset } from "@/lib/familieparty/brett-assets";
import type { BrettProfile } from "@/lib/familieparty/brett-budget";
import {
  BRETT_CAMERA_FOV,
  brettCameraPose,
  type BrettLayout,
  type BrettPlacement,
  type BrettPoint,
} from "@/lib/familieparty/brett-layout";
import { useBrettAsset, type LoadedBrettAsset } from "./brett-load";

/**
 * Die 3D-Bühne des Bretts.
 *
 * Farben wie im Auftrag: Hintergrund #0b0d10, Fläche #14181d, Text #f2efe9,
 * Messing #c9a227, gedämpft #9aa3ad, Linie #262c34. Kein Neon.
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
  planAssetIds: BrettAssetId[];
  focus: BrettPoint | null;
  reducedMotion: boolean;
  feedback: BrettFeedback | null;
  shadows: boolean;
  shadowMapSize: number;
  onStats?: (stats: BrettSceneStats) => void;
  onReady?: () => void;
}

const BRASS = "#c9a227";
const MUTED = "#9aa3ad";
const PANEL = "#14181d";
const LINE = "#262c34";

/** Die Zählerfläche rechts; dorthin springt der Taler. */
export const BRETT_COUNTER_POSITION: BrettPoint = { x: 0.5, z: 0.3 };

function ModelMeshes({ loaded, shadows }: { loaded: LoadedBrettAsset; shadows: boolean }) {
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

function InstancedSubmeshes({
  loaded,
  placements,
  shadows,
}: {
  loaded: LoadedBrettAsset;
  placements: BrettPlacement[];
  shadows: boolean;
}) {
  const objects = useMemo(() => {
    const up = new THREE.Vector3(0, 1, 0);
    const position = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const scale = new THREE.Vector3(1, 1, 1);
    const matrix = new THREE.Matrix4();
    return loaded.submeshes.map((sub) => {
      const mesh = new THREE.InstancedMesh(sub.geometry, sub.material, placements.length);
      placements.forEach((placement, index) => {
        position.set(placement.x, 0, placement.z);
        quaternion.setFromAxisAngle(up, placement.rotationY);
        matrix.compose(position, quaternion, scale).multiply(sub.matrix);
        mesh.setMatrixAt(index, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = shadows && loaded.asset.shadow;
      mesh.receiveShadow = false;
      return mesh;
    });
  }, [loaded, placements, shadows]);

  useEffect(() => {
    return () => {
      for (const object of objects) object.dispose();
    };
  }, [objects]);

  return (
    <>
      {objects.map((object, index) => (
        <primitive key={index} object={object} />
      ))}
    </>
  );
}

/** 2D-Silhouette: gleiche Kontur, flach, Messingrand. Kein leerer Bildschirm. */
function Silhouettes({
  placements,
  width,
  depth,
}: {
  placements: BrettPlacement[];
  width: number;
  depth: number;
}) {
  return (
    <>
      {placements.map((placement, index) => (
        <group key={index} position={[placement.x, 0.0015, placement.z]} rotation={[0, placement.rotationY, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[width, depth]} />
            <meshBasicMaterial color={BRASS} transparent opacity={0.22} depthWrite={false} />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0002, 0]}>
            <ringGeometry args={[Math.min(width, depth) * 0.42, Math.min(width, depth) * 0.5, 24]} />
            <meshBasicMaterial color={BRASS} transparent opacity={0.65} depthWrite={false} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function AssetPlacements({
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
  const asset = brettAsset(id);
  if (placements.length === 0) return null;
  if (loaded.fallback === "silhouette") {
    return <Silhouettes placements={placements} width={asset.width} depth={asset.depth} />;
  }
  return <InstancedSubmeshes loaded={loaded} placements={placements} shadows={shadows} />;
}

function BoardSurface({ layout }: { layout: BrettLayout }) {
  const discs = useRef<THREE.InstancedMesh>(null);
  const colors = useMemo(() => {
    const table: Record<string, THREE.Color> = {
      start: new THREE.Color("#40604f"),
      taler: new THREE.Color("#7a6a35"),
      schluessel: new THREE.Color("#7a6a35"),
      duell: new THREE.Color("#5a4a63"),
      ereignis: new THREE.Color("#46525f"),
      shop: new THREE.Color("#4c6158"),
      nacht: new THREE.Color("#33405a"),
      gabelung: new THREE.Color("#4d5666"),
      finale: new THREE.Color("#7a5f3a"),
    };
    return table;
  }, []);

  useEffect(() => {
    const mesh = discs.current;
    if (!mesh) return;
    const matrix = new THREE.Matrix4();
    layout.fields.forEach((field, index) => {
      matrix.makeTranslation(field.x, 0, field.z);
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, colors[field.effect] ?? new THREE.Color("#242b33"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [layout, colors]);

  return (
    <>
      <mesh position={[0, -0.006, 0]} receiveShadow>
        <boxGeometry args={[1.26, 0.012, 0.82]} />
        <meshLambertMaterial color="#232b33" />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.22, 0.78]} />
        <meshLambertMaterial color="#28313a" />
      </mesh>
      <instancedMesh ref={discs} args={[undefined, undefined, layout.fields.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.019, 0.019, 0.004, 20]} />
        <meshStandardMaterial roughness={0.72} metalness={0.12} />
      </instancedMesh>
      {/* Messingrand als Linie, kein Neon. */}
      <lineSegments>
        <edgesGeometry args={[new THREE.BoxGeometry(1.26, 0.014, 0.82)]} />
        <lineBasicMaterial color={LINE} />
      </lineSegments>
      <mesh position={[BRETT_COUNTER_POSITION.x, 0.0025, BRETT_COUNTER_POSITION.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.05, 0.054, 36]} />
        <meshBasicMaterial color={BRASS} transparent opacity={0.5} />
      </mesh>
    </>
  );
}

function FigureTokens({ layout }: { layout: BrettLayout }) {
  const stems = useRef<THREE.InstancedMesh>(null);
  const heads = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const matrix = new THREE.Matrix4();
    const active = new THREE.Color(BRASS);
    const idle = new THREE.Color(MUTED);
    layout.figures.forEach((figure, index) => {
      matrix.makeTranslation(figure.x, 0.033, figure.z);
      stems.current?.setMatrixAt(index, matrix);
      matrix.makeTranslation(figure.x, 0.0405, figure.z);
      heads.current?.setMatrixAt(index, matrix);
      stems.current?.setColorAt(index, figure.active ? active : idle);
      heads.current?.setColorAt(index, figure.active ? active : idle);
    });
    if (stems.current) {
      stems.current.instanceMatrix.needsUpdate = true;
      if (stems.current.instanceColor) stems.current.instanceColor.needsUpdate = true;
    }
    if (heads.current) {
      heads.current.instanceMatrix.needsUpdate = true;
      if (heads.current.instanceColor) heads.current.instanceColor.needsUpdate = true;
    }
  }, [layout]);

  const count = Math.max(1, layout.figures.length);
  return (
    <>
      <instancedMesh ref={stems} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[0.0042, 0.0052, 0.03, 12]} />
        <meshStandardMaterial roughness={0.45} metalness={0.55} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[0.0072, 16, 12]} />
        <meshStandardMaterial roughness={0.4} metalness={0.5} />
      </instancedMesh>
    </>
  );
}

function Figures({
  layout,
  profile,
  shadows,
}: {
  layout: BrettLayout;
  profile: BrettProfile;
  shadows: boolean;
}) {
  const pedestal = useBrettAsset("figuren-sockel", profile);
  const placements = useMemo(
    () =>
      layout.figures.map((figure) => ({
        asset: "figuren-sockel" as const,
        x: figure.x,
        z: figure.z,
        rotationY: 0,
      })),
    [layout],
  );
  return (
    <>
      {pedestal.fallback === "silhouette" ? (
        <Silhouettes placements={placements} width={0.011} depth={0.011} />
      ) : (
        <InstancedSubmeshes loaded={pedestal} placements={placements} shadows={shadows} />
      )}
      <FigureTokens layout={layout} />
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
    node.position.set(placement.x, 0, placement.z);
    node.rotation.set(0, placement.rotationY, 0);
    if (elapsed < 760) {
      // Hebt, dreht, fällt, bleibt stehen.
      const lift = Math.sin(Math.min(1, elapsed / 340) * Math.PI) * 0.045;
      node.position.y = lift + Math.sin(Math.min(1, (elapsed % 400) / 400) * Math.PI) * 0.004;
      node.rotation.y = placement.rotationY + t * Math.PI * 4;
      node.rotation.x = t * 0.5;
    }
  });

  return (
    <group ref={group}>
      {loaded.fallback === "silhouette" ? (
        <Silhouettes placements={[{ ...placement, x: 0, z: 0 }]} width={0.011} depth={0.011} />
      ) : (
        <ModelMeshes loaded={loaded} shadows={shadows} />
      )}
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
  const loaded = useBrettAsset(placement.asset, profile);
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
      Math.sin(ease * Math.PI) * 0.06,
      THREE.MathUtils.lerp(placement.z, BRETT_COUNTER_POSITION.z, ease),
    );
    node.rotation.y = placement.rotationY + ease * Math.PI * 2;
  });

  return (
    <group ref={group}>
      {loaded.fallback === "silhouette" ? (
        <Silhouettes placements={[{ ...placement, x: 0, z: 0 }]} width={0.034} depth={0.034} />
      ) : (
        <ModelMeshes loaded={loaded} shadows={shadows} />
      )}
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
    node.position.set(placement.x, 0.002, placement.z);
    node.rotation.set(0, placement.rotationY + t * Math.PI * 2, 0);
    const envelope = elapsed < 600 ? Math.sin(t * Math.PI) : 0;
    if (ring.current) {
      const material = ring.current.material as THREE.MeshBasicMaterial;
      material.opacity = 0.18 + envelope * 0.5;
    }
  });

  return (
    <>
      <mesh ref={ring} position={[placement.x, 0.003, placement.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.02, 0.026, 28]} />
        <meshBasicMaterial color={BRASS} transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <group ref={group}>
        {loaded.fallback === "silhouette" ? (
          <Silhouettes placements={[{ ...placement, x: 0, z: 0 }]} width={0.042} depth={0.017} />
        ) : (
          <ModelMeshes loaded={loaded} shadows={shadows} />
        )}
      </group>
    </>
  );
}

function LockProp({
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
  const loaded = useBrettAsset("finale-schleuse-horkheim", profile);
  const started = useEventClock(feedback, "schleuse");
  const water = useRef<THREE.Mesh>(null);
  const gateLeft = useRef<THREE.Group>(null);
  const gateRight = useRef<THREE.Group>(null);

  useFrame(() => {
    const elapsed = started.current > 0 ? performance.now() - started.current : Infinity;
    const t = Math.min(1, elapsed / 760);
    const eased = t * t * (3 - 2 * t);
    if (water.current) {
      water.current.position.y = 0.004 + eased * 0.016;
      const material = water.current.material as THREE.MeshStandardMaterial;
      material.opacity = 0.25 + eased * 0.35;
    }
    if (gateLeft.current) gateLeft.current.rotation.y = -0.9 * eased;
    if (gateRight.current) gateRight.current.rotation.y = 0.9 * eased;
  });

  return (
    <group position={[placement.x, 0, placement.z]}>
      {loaded.fallback === "silhouette" ? (
        <Silhouettes placements={[{ ...placement, x: 0, z: 0 }]} width={0.06} depth={0.044} />
      ) : (
        <ModelMeshes loaded={loaded} shadows={shadows} />
      )}
      {/* Tore und Wasser sind Hilfsmittel der Szene, keine Teile des GLB. */}
      <group ref={gateLeft} position={[-0.012, 0, 0.012]}>
        <mesh position={[0, 0.014, 0]} castShadow={shadows}>
          <boxGeometry args={[0.0016, 0.026, 0.022]} />
          <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
      <group ref={gateRight} position={[0.012, 0, 0.012]}>
        <mesh position={[0, 0.014, 0]} castShadow={shadows}>
          <boxGeometry args={[0.0016, 0.026, 0.022]} />
          <meshStandardMaterial color={BRASS} metalness={0.6} roughness={0.35} />
        </mesh>
      </group>
      <mesh ref={water} position={[0, 0.004, 0.004]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.04, 0.03]} />
        <meshStandardMaterial color="#2b5a5a" transparent opacity={0.3} roughness={0.25} metalness={0.2} />
      </mesh>
    </group>
  );
}

function CameraRig({
  focus,
  duration,
}: {
  focus: BrettPoint | null;
  duration: number;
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
  const target = useRef(new THREE.Vector3(0, 0.02, 0));

  useEffect(() => {
    const pose = brettCameraPose(focus, aspect);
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
  }, [camera, duration, focus?.x, focus?.z, aspect]);

  useFrame(() => {
    const current = animation.current;
    if (!current) return;
    const t =
      current.duration <= 0
        ? 1
        : Math.min(1, (performance.now() - current.start) / current.duration);
    const eased = t * t * (3 - 2 * t);
    camera.position.lerpVectors(current.fromPosition, current.toPosition, eased);
    target.current.lerpVectors(current.fromTarget, current.toTarget, eased);
    camera.lookAt(target.current);
  });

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
      {/* Wenige Lichter: jede zusätzliche Lichtquelle kostet pro Pixel. */}
      <ambientLight intensity={0.75} color="#f2efe9" />
      <hemisphereLight args={["#f2efe9", "#28313a", 1.6]} />
      <directionalLight
        position={[0.9, 1.6, 1.1]}
        intensity={3.2}
        color="#ffe9c8"
        castShadow={shadows}
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-0.7}
        shadow-camera-right={0.7}
        shadow-camera-top={0.5}
        shadow-camera-bottom={-0.5}
        shadow-camera-near={0.1}
        shadow-camera-far={4}
        shadow-bias={-0.0004}
      />
    </>
  );
}

function SceneContent({
  profile,
  layout,
  planAssetIds,
  focus,
  reducedMotion,
  feedback,
  shadows,
  shadowMapSize,
  onStats,
  onReady,
}: BrettSceneProps) {
  const cameraDuration = reducedMotion || profile === "phone" ? 0 : 500;

  return (
    <>
      <CameraRig focus={focus} duration={cameraDuration} />
      <Lights shadows={shadows} shadowMapSize={shadowMapSize} />
      <BoardSurface layout={layout} />

      <Suspense fallback={null}>
        {layout.tiles.map((group) => (
          <AssetPlacements
            key={group.asset}
            id={group.asset}
            placements={group.placements}
            profile={profile}
            shadows={shadows}
          />
        ))}
        <AssetPlacements
          id="schild-neckarsteg"
          placements={layout.props.filter((prop) => prop.asset === "schild-neckarsteg")}
          profile={profile}
          shadows={shadows}
        />
        <AssetPlacements
          id="schild-wartberg"
          placements={layout.props.filter((prop) => prop.asset === "schild-wartberg")}
          profile={profile}
          shadows={shadows}
        />
        <AssetPlacements
          id="shop-tresen-weindorf"
          placements={layout.props.filter((prop) => prop.asset === "shop-tresen-weindorf")}
          profile={profile}
          shadows={shadows}
        />
        <Figures layout={layout} profile={profile} shadows={shadows} />
        {layout.dice ? (
          <DiceProp
            placement={layout.dice}
            profile={profile}
            shadows={shadows}
            feedback={feedback}
          />
        ) : null}
        {layout.silhouettes.map((group) => (
          <Silhouettes
            key={`silhouette-${group.asset}`}
            placements={group.placements}
            width={brettAsset(group.asset).width}
            depth={brettAsset(group.asset).depth}
          />
        ))}
        {layout.coins.map((coin, index) => (
          <CoinProp
            key={`coin-${index}`}
            placement={coin}
            profile={profile}
            shadows={shadows}
            feedback={feedback}
          />
        ))}
        {layout.key ? (
          <KeyProp placement={layout.key} profile={profile} shadows={shadows} feedback={feedback} />
        ) : null}
        {layout.finale ? (
          <LockProp
            placement={layout.finale}
            profile={profile}
            shadows={shadows}
            feedback={feedback}
          />
        ) : null}
        <StatsWatcher onStats={onStats} onReady={onReady} />
      </Suspense>
    </>
  );
}

export default function BrettScene(props: BrettSceneProps) {
  return (
    <Canvas
      dpr={1}
      flat
      shadows={props.shadows ? { type: THREE.PCFShadowMap } : false}
      camera={{
        fov: BRETT_CAMERA_FOV,
        position: brettCameraPose(props.focus).position,
        near: 0.01,
        far: 12,
      }}
      gl={{
        antialias: props.profile === "tv",
        alpha: false,
        powerPreference: props.profile === "tv" ? "high-performance" : "low-power",
      }}
      onCreated={({ gl, scene }) => {
        gl.setClearColor(new THREE.Color("#0b0d10"), 1);
        scene.fog = new THREE.Fog("#0b0d10", 2.4, 4.2);
      }}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <SceneContent {...props} />
    </Canvas>
  );
}
