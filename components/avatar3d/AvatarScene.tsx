"use client";

/**
 * Die 3D-Szene selbst. Wird ausschließlich im Client geladen (dynamic mit
 * ssr:false), zeigt vorhandene Seeds als Figur und bleibt bei jedem Fehler
 * still – die Rückfallebene entscheidet die Hülle drumherum.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { assetFor, type CharacterStyles } from "@/lib/characters/assets";
import { FIGURE_UNITS, PartAttachment, normalizeFigure } from "./figureParts";
import {
  AVATAR_ANIMATIONS,
  averageFps,
  avatar3dLook,
  pickClip,
  qualityFor,
  type Avatar3dLook,
  type MotionRole,
} from "@/lib/avatar3d";

export interface StageFigure {
  id: string;
  seed: string;
  clip?: MotionRole;
  /** Nur beim Brett: 0..1, wie die Kacheln in Prozent des Brettes. */
  at?: { x: number; y: number };
  /** Reihenfolge/Platzierung in Reihe und auf dem Podest. */
  place?: number;
  /** Gewählte echte Teile; ohne Angabe entscheidet der Seed. */
  styles?: CharacterStyles | null;
}

export type StageLayout = "row" | "board" | "podium";

export interface AvatarSceneProps {
  figures: StageFigure[];
  layout: StageLayout;
  onFps?: (fps: number) => void;
  onReady?: () => void;
  debugColors?: boolean;
}

const INK = "#0b0d10";
/** Brett: so viele Welteinheiten stecken in einem Pixel. */
const BOARD_PX = 1;
const BOARD_FIGURE_PX = 78;

function materialColorFor(
  material: THREE.Material,
  look: Avatar3dLook,
  debugColors: boolean,
): string {
  const name = material.name ?? "";
  if (debugColors) {
    if (/hair/i.test(name)) return "#00ff00";
    if (/eye/i.test(name)) return "#ff00ff";
    return "#00aaff";
  }
  if (/hair/i.test(name)) return look.hair;
  if (/eye/i.test(name)) return INK;
  return look.shirt;
}

/**
 * Material-Farben überschreiben, keine neuen Texturen: die Figuren tragen
 * flache Flächen wie die SVG-Porträts. Die Haut sitzt auf dem Kopfbereich,
 * alles darunter ist Kleidung – dafür wird der Körper an der Halslinie geteilt.
 */
function paint(root: THREE.Object3D, look: Avatar3dLook, debugColors: boolean) {
  const meshes: THREE.Mesh[] = [];
  root.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) meshes.push(node as THREE.Mesh);
  });

  for (const mesh of meshes) {
    const source = mesh.material as THREE.MeshStandardMaterial;
    const material = Array.isArray(source) ? source[0] : source;
    const name = material.name ?? "";
    const isHair = /hair/i.test(name);
    const isEyes = /eye/i.test(name);

    if (!isHair && !isEyes && splitBody(mesh, look, debugColors)) continue;

    const clone = new THREE.MeshStandardMaterial({
      color: new THREE.Color(materialColorFor(material, look, debugColors)),
      roughness: 0.82,
      metalness: 0.04,
    });
    mesh.material = clone;
    mesh.castShadow = true;
    (mesh as THREE.SkinnedMesh).frustumCulled = false;
  }
}

/**
 * Der Körper ist ein einziges Mesh. Hier wird es an der Halslinie in Haut und
 * Kleidung geteilt; beide Hälften hängen am selben Skelett.
 */
function splitBody(mesh: THREE.Mesh, look: Avatar3dLook, debugColors: boolean): boolean {
  const skinned = mesh as THREE.SkinnedMesh;
  if (!skinned.isSkinnedMesh || !skinned.skeleton) return false;
  const geometry = mesh.geometry as THREE.BufferGeometry;
  const index = geometry.index;
  if (!index) return false;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (!box) return false;

  const threshold = box.min.y + (box.max.y - box.min.y) * 0.84;
  const position = geometry.attributes.position;
  const head: number[] = [];
  const rest: number[] = [];

  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
    if (y > threshold) head.push(a, b, c);
    else rest.push(a, b, c);
  }
  if (head.length === 0 || rest.length === 0) return false;

  const parent = mesh.parent;
  if (!parent) return false;

  const build = (triangles: number[], color: string, suffix: string) => {
    const part = geometry.clone();
    part.setIndex(triangles);
    const copy = new THREE.SkinnedMesh(
      part,
      new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0.04 }),
    );
    copy.bind(skinned.skeleton, skinned.bindMatrix);
    copy.position.copy(mesh.position);
    copy.quaternion.copy(mesh.quaternion);
    copy.scale.copy(mesh.scale);
    copy.castShadow = true;
    copy.frustumCulled = false;
    copy.name = `${mesh.name}-${suffix}`;
    parent.add(copy);
    return copy;
  };

  build(head, debugColors ? "#ffaa00" : look.skin, "skin");
  build(rest, materialColorFor(new THREE.MeshStandardMaterial({ name: "cloth" }), look, debugColors), "cloth");
  mesh.visible = false;
  return true;
}

function useClip(clips: THREE.AnimationClip[], mixer: THREE.AnimationMixer, role: MotionRole) {
  useEffect(() => {
    const name = pickClip(
      clips.map((clip) => clip.name),
      role,
    );
    const clip = name ? clips.find((entry) => entry.name === name) : null;
    if (!clip) return;
    const action = mixer.clipAction(clip);
    action.reset();
    action.setLoop(THREE.LoopRepeat, Infinity);
    action.play();
    return () => {
      action.stop();
    };
  }, [mixer, clips, role]);
}

function Figure({
  figure,
  layout,
  clips,
  debugColors,
  walking,
  spacing,
  count,
}: {
  figure: StageFigure;
  layout: StageLayout;
  clips: THREE.AnimationClip[];
  debugColors: boolean;
  walking: boolean;
  spacing: number;
  count: number;
}) {
  const look = useMemo(() => avatar3dLook(figure.seed), [figure.seed]);
  const styles = figure.styles ?? null;
  const bodyAsset = assetFor("body", styles?.body);
  const hairAsset = assetFor("hair", styles?.hair);
  const beardAsset = assetFor("beard", styles?.beard);
  const browsAsset = assetFor("brows", styles?.brows);
  const { scene } = useGLTF(bodyAsset?.path ?? look.modelUrl);
  const root = useMemo(() => {
    const copy = cloneSkinned(scene);
    paint(copy, look, debugColors);
    return normalizeFigure(copy);
  }, [scene, look, debugColors]);

  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const [arrived, setArrived] = useState(false);
  const moving = layout === "board" ? walking && !arrived : walking;
  useClip(clips, mixer, figure.clip === "walk" || moving ? "walk" : (figure.clip ?? "idle"));
  useFrame((_, delta) => mixer.update(Math.min(delta, 0.1)));

  const { size } = useThree();
  const target = useRef(new THREE.Vector3());
  const group = useRef<THREE.Group>(null);

  // Brett: Bildschirmkoordinaten in Weltkoordinaten (1 Pixel = 1 Einheit).
  if (layout === "board") {
    target.current.set(
      ((figure.at?.x ?? 0.5) - 0.5) * size.width * BOARD_PX,
      (0.5 - (figure.at?.y ?? 0.5)) * size.height * BOARD_PX,
      0,
    );
  } else if (layout === "podium") {
    const place = Math.min(figure.place ?? 0, 2);
    target.current.set(
      (place - 1) * 1.15,
      place === 0 ? 0.34 : place === 1 ? 0.16 : 0,
      0,
    );
  } else {
    const place = figure.place ?? 0;
    target.current.set((place - (count - 1) / 2) * spacing, 0, 0);
  }

  const initialised = useRef(false);
  useFrame(() => {
    if (!group.current) return;
    if (!initialised.current) {
      group.current.position.copy(target.current);
      initialised.current = true;
      return;
    }
    // Am Brett läuft die Figur weich zwischen die Kacheln.
    group.current.position.lerp(target.current, layout === "board" ? 0.14 : 1);
    if (layout === "board") {
      const near = group.current.position.distanceTo(target.current) < 0.6;
      setArrived((current) => (current === near ? current : near));
    }
  });

  const scale =
    layout === "board" ? (BOARD_FIGURE_PX / FIGURE_UNITS) * look.height : look.height;

  return (
    <group ref={group} scale={scale}>
      <primitive object={root} />
      <PartAttachment parent={root} path={hairAsset?.none ? null : hairAsset?.path} />
      <PartAttachment parent={root} path={beardAsset?.none ? null : beardAsset?.path} />
      <PartAttachment parent={root} path={browsAsset?.path} />
      {look.hasHair && !hairAsset?.path ? (
        <mesh position={[0, FIGURE_UNITS * 0.937, 0]} castShadow>
          <sphereGeometry args={[0.122, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2.05]} />
          <meshStandardMaterial color={look.hair} roughness={0.9} />
        </mesh>
      ) : null}
      {look.hat ? (
        <mesh position={[0, FIGURE_UNITS * 0.94, 0]} castShadow>
          <sphereGeometry args={[0.138, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2.2]} />
          <meshStandardMaterial color={look.hat.color} roughness={0.7} />
        </mesh>
      ) : null}
    </group>
  );
}

function Watcher({
  onFps,
  onReady,
}: {
  onFps?: (fps: number) => void;
  onReady?: () => void;
}) {
  const frames = useRef<number[]>([]);
  const reported = useRef(false);

  useEffect(() => {
    onReady?.();
  }, [onReady]);

  useFrame((_, delta) => {
    if (!onFps) return;
    if (delta > 0) frames.current.push(1 / delta);
    if (frames.current.length >= 60) {
      const value = averageFps(frames.current) ?? 60;
      frames.current = [];
      if (!reported.current) {
        reported.current = true;
        if (process.env.NODE_ENV !== "production") {
          console.info(`[hausboard] 3D-Bildrate: ${value.toFixed(1)} fps`);
        }
      }
      onFps(Math.round(value));
    }
  });

  return null;
}

function CameraRig({ layout, distance }: { layout: StageLayout; distance: number }) {
  const { camera } = useThree();
  useEffect(() => {
    if (layout !== "row") return;
    camera.position.set(0, 1.15, distance);
    camera.lookAt(0, 0.95, 0);
    camera.updateProjectionMatrix();
  }, [camera, distance, layout]);
  return null;
}

function Lights({ layout, shadows }: { layout: StageLayout; shadows: boolean }) {
  return (
    <>
      <ambientLight intensity={layout === "board" ? 0.9 : 0.6} color="#f2efe9" />
      <directionalLight
        position={[2.4, 4.2, 3]}
        intensity={layout === "board" ? 1.1 : 1.7}
        color="#ffe9c8"
        castShadow={shadows}
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-3, 2.2, -2]} intensity={0.4} color="#c9a227" />
    </>
  );
}

function Stage({ layout, width = 1.9 }: { layout: StageLayout; width?: number }) {
  if (layout === "board") return null;
  if (layout === "podium") {
    return (
      <>
        {[0, 1, 2].map((place) => {
          const height = place === 0 ? 0.34 : place === 1 ? 0.16 : 0;
          const x = (place - 1) * 1.15;
          return (
            <mesh key={place} position={[x, height / 2, 0]} receiveShadow>
              <cylinderGeometry args={[0.52, 0.52, Math.max(height, 0.06), 40]} />
              <meshStandardMaterial color="#14181d" roughness={0.9} />
            </mesh>
          );
        })}
        <spotLight
          position={[0, 3, 1.4]}
          angle={0.6}
          penumbra={0.85}
          intensity={14}
          color="#ffe9c8"
        />
      </>
    );
  }
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <circleGeometry args={[width, 48]} />
        <meshStandardMaterial color="#14181d" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
        <ringGeometry args={[width, width + 0.1, 48]} />
        <meshBasicMaterial color="#c9a227" transparent opacity={0.35} />
      </mesh>
    </>
  );
}

function Scene({ figures, layout, onFps, onReady, debugColors }: AvatarSceneProps) {
  const [fps, setFps] = useState<number | null>(null);
  const quality = qualityFor(fps);
  const count = Math.max(1, figures.length);
  // In einer Reihe (TV-Bühne) rücken die Figuren enger zusammen, je mehr dabei sind.
  const spacing = layout === "row" && count > 3 ? Math.min(1.15, 6.4 / (count - 1)) : 1.15;
  const stageWidth = layout === "row" ? Math.max(1.9, ((count - 1) * spacing) / 2 + 1.1) : 1.9;
  const rowDistance = Math.max(4.4, (stageWidth * 2) / 0.947);
  const { animations } = useGLTF(AVATAR_ANIMATIONS);

  // Einmal beim ersten Start: was die Bibliothek wirklich mitbringt.
  useEffect(() => {
    const store = window as unknown as { __hbClips?: string[]; __hbClipsLogged?: boolean };
    store.__hbClips = animations.map((clip) => clip.name);
    if (store.__hbClipsLogged) return;
    store.__hbClipsLogged = true;
    console.log(`[hausboard] UAL1-Clips (${animations.length}): ${store.__hbClips.join(", ")}`);
  }, [animations]);

  const walkers = new Set(
    figures.filter((figure) => figure.clip === "walk").map((figure) => figure.id),
  );

  return (
    <Canvas
      shadows={quality.shadows}
      dpr={quality.dpr}
      orthographic={layout === "board"}
      camera={
        layout === "board"
          ? { zoom: 1, position: [0, 0, 40], near: 0.1, far: 200 }
          : layout === "podium"
            ? { position: [0, 1.35, 4.6], fov: 30 }
            : {
                // Der Abstand wächst mit der Reihe, sonst schneidet der Rahmen die äußeren Figuren ab.
                position: [0, 1.15, rowDistance],
                fov: 28,
              }
      }
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      onCreated={({ gl, camera }) => {
        gl.setClearColor(0x000000, 0);
        // Blick auf Brusthöhe, damit die Figur mittig steht.
        if (layout !== "board") camera.lookAt(0, 0.95, 0);
      }}
      style={{ width: "100%", height: "100%" }}
    >
      <Watcher onFps={onFps ?? setFps} onReady={onReady} />
      <CameraRig layout={layout} distance={rowDistance} />
      <Lights layout={layout} shadows={quality.shadows} />
      <Stage layout={layout} width={stageWidth} />
      <Suspense fallback={null}>
        {figures.map((figure, index) => (
          <Figure
            key={figure.id}
            figure={{ ...figure, place: figure.place ?? index }}
            layout={layout}
            clips={animations}
            debugColors={Boolean(debugColors)}
            walking={walkers.has(figure.id)}
            spacing={spacing}
            count={count}
          />
        ))}
      </Suspense>
    </Canvas>
  );
}

export default Scene;
