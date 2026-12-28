"use client";

/**
 * 3D-Ebene des Activity-Bretts: dunkle Holztischplatte mit feiner Maserung,
 * warmes Licht von oben, ruhige Kamera leicht schräg von oben. Die Kamera
 * folgt der aktiven Figur dezent und weich (kein Schwenk, kein Zoom).
 * Nur wenige Draw Calls, einfache Lambert-Materialien, kein Schatten. Die
 * Felder, Messingkanten, Symbole und Figuren liegen als scharfe SVG-Ebene
 * darüber. Wird ausschließlich per dynamic import geladen.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

function holeHolzTextur(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1b130c";
    ctx.fillRect(0, 0, 512, 512);
    for (let plank = 0; plank < 6; plank += 1) {
      const y = plank * 85;
      ctx.fillStyle = plank % 2 === 0 ? "#1f160d" : "#170f09";
      ctx.fillRect(0, y, 512, 84);
      ctx.fillStyle = "rgba(11, 13, 16, 0.75)";
      ctx.fillRect(0, y + 83, 512, 3);
    }
    for (let line = 0; line < 90; line += 1) {
      const baseY = (line / 90) * 512;
      ctx.beginPath();
      ctx.strokeStyle =
        line % 3 === 0 ? "rgba(201, 162, 39, 0.10)" : "rgba(11, 13, 16, 0.42)";
      ctx.lineWidth = line % 5 === 0 ? 1.6 : 0.8;
      for (let x = 0; x <= 512; x += 16) {
        const y = baseY + Math.sin(x / 47 + line * 1.7) * 4 + Math.sin(x / 19 + line) * 1.4;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    const glow = ctx.createRadialGradient(256, 210, 20, 256, 256, 330);
    glow.addColorStop(0, "rgba(201, 162, 39, 0.22)");
    glow.addColorStop(0.55, "rgba(201, 162, 39, 0.06)");
    glow.addColorStop(1, "rgba(11, 13, 16, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 512, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.4, 1.6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Misst nach den ersten Bildern Draw Calls und Dreiecke für die Prüfung. */
function BrettKennzahlen({
  onStats,
}: {
  onStats?: (stats: { drawCalls: number; triangles: number }) => void;
}) {
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);
  const bilder = useRef(0);
  const gemeldet = useRef(false);
  useEffect(() => {
    let offen = 0;
    const id = setInterval(() => {
      offen += 1;
      invalidate();
      if (offen >= 3) clearInterval(id);
    }, 60);
    return () => clearInterval(id);
  }, [invalidate]);
  useFrame(() => {
    bilder.current += 1;
    if (gemeldet.current || bilder.current < 3) return;
    gemeldet.current = true;
    onStats?.({
      drawCalls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    });
  });
  return null;
}

export default function ActivityBrettScene({
  onStats,
  modus = "vorschau",
}: {
  onStats?: (stats: { drawCalls: number; triangles: number }) => void;
  modus?: "vorschau" | "spiel";
}) {
  const imSpiel = modus === "spiel";
  const textur = useMemo(() => holeHolzTextur(), []);
  useEffect(() => () => textur.dispose(), [textur]);

  return (
    <Canvas
      className="act-brett__canvas"
      frameloop="demand"
      camera={{ position: [0, 12, 2.2], fov: 32, near: 0.1, far: 80 }}
      dpr={[0.65, 1.5]}
      gl={{ antialias: false, alpha: false, powerPreference: "low-power" }}
      onCreated={({ camera, gl }) => {
        camera.lookAt(0, 0, 0);
        gl.setClearColor("#0b0d10", 1);
      }}
    >
      <color attach="background" args={["#0b0d10"]} />
      <hemisphereLight args={["#f2efe9", "#0b0d10", 0.55]} />
      <directionalLight position={[0, 8, 4]} intensity={2.1} color="#f2efe9" />
      <pointLight
        position={[0, 4.5, 0.5]}
        intensity={16}
        distance={24}
        decay={2}
        color="#c9a227"
      />

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <planeGeometry args={[46, 30]} />
        <meshLambertMaterial map={textur} />
      </mesh>

      {!imSpiel ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[1.1, 1.28, 48]} />
          <meshLambertMaterial color="#c9a227" />
        </mesh>
      ) : null}

      <BrettKennzahlen onStats={onStats} />
    </Canvas>
  );
}
