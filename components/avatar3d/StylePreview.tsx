"use client";

/**
 * Eine echte Vorschau: rendert das gewählte GLB mit dem Basis-Körper im
 * Kopfbereich. Kein Bild, keine Attrappe – dieselben Dateien wie am TV.
 * Die Szene läuft nur auf Anforderung (frameloop="demand"), damit eine Reihe
 * von Kacheln nicht dauerhaft Bilder zeichnet.
 */
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useEffect } from "react";
import * as THREE from "three";
import { assetFor, type CharacterStyles } from "@/lib/characters/assets";
import { useBodyModel, PartAttachment } from "./figureParts";

function HeadLook() {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  useEffect(() => {
    camera.lookAt(0, 1.62, 0);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);
  return null;
}

/**
 * Beim Schrittwechsel verschwinden die Kacheln – der WebGL-Kontext muss
 * dabei wirklich freigegeben werden, sonst läuft der Browser nach wenigen
 * Schritten in sein Kontext-Limit.
 */
function ReleaseContext() {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    return () => {
      gl.dispose();
      gl.forceContextLoss();
    };
  }, [gl]);
  return null;
}

function PreviewFigure({ styles }: { styles: CharacterStyles }) {
  const body = assetFor("body", styles.body)?.path ?? "/3d/char/base_male.glb";
  const root = useBodyModel(body);
  const hair = assetFor("hair", styles.hair);
  const beard = assetFor("beard", styles.beard);
  const brows = assetFor("brows", styles.brows);

  return (
    <group>
      <primitive object={root} />
      <PartAttachment parent={root} path={hair?.none ? null : hair?.path} />
      <PartAttachment parent={root} path={beard?.none ? null : beard?.path} />
      <PartAttachment parent={root} path={brows?.path} />
    </group>
  );
}

export interface StylePreviewProps {
  styles: CharacterStyles;
  label: string;
}

export default function StylePreview({ styles, label }: StylePreviewProps) {
  return (
    <span className="figur-preview3d" role="img" aria-label={label}>
      <Canvas
        dpr={[1, 1.5]}
        shadows={false}
        frameloop="demand"
        camera={{ position: [0, 1.63, 0.6], fov: 34 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        style={{ width: "100%", height: "100%" }}
        onCreated={({ gl }) => {
          gl.setClearColor(0x000000, 0);
        }}
      >
        <HeadLook />
        <ReleaseContext />
        <ambientLight intensity={0.9} color="#f2efe9" />
        <directionalLight position={[1.6, 3, 2.4]} intensity={1.5} color="#ffe9c8" />
        <directionalLight position={[-2, 1.8, -1.6]} intensity={0.5} color="#c9a227" />
        <Suspense fallback={null}>
          <PreviewFigure styles={styles} />
        </Suspense>
      </Canvas>
    </span>
  );
}

/** Für Tests und Aufrufer, die nur die Kennung brauchen. */
export function previewStyles(styles: CharacterStyles, kind: keyof CharacterStyles, id: string): CharacterStyles {
  return { ...styles, [kind]: id } as CharacterStyles;
}

export const PREVIEW_HEIGHT = 96;
export const PREVIEW_UNIT = new THREE.Vector3(0, 1.5, 0);
