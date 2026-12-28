"use client";

/**
 * SCHWARZMARKT – WebGL-Koffer (react-three-fiber). Wird nur dynamisch geladen,
 * wenn WebGL verfügbar ist und keine reduzierte Bewegung gewünscht ist. Die
 * 2D-Bühne (SchwarzmarktBuehne) ist gleichwertig und bleibt immer bedienbar.
 */
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

export interface Koffer3DProps {
  seite: "links" | "mitte" | "rechts";
  offen: boolean;
  zoom: boolean;
  alarm: boolean;
  gold: boolean;
}

function Szene(props: Koffer3DProps) {
  const gruppe = useRef<Group>(null);
  const deckel = useRef<Group>(null);
  const kameraZ = useRef(6.8);
  const winkel = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(0.05, delta);
    const ziel = props.zoom ? 5.2 : 6.8;
    kameraZ.current += (ziel - kameraZ.current) * Math.min(1, dt * 3.2);
    state.camera.position.z = kameraZ.current;
    state.camera.lookAt(0, 0, 0);
    winkel.current += dt * 0.25;
    const g = gruppe.current;
    if (g) {
      const zielX = props.seite === "links" ? -0.9 : props.seite === "rechts" ? 0.9 : 0;
      g.position.x += (zielX - g.position.x) * Math.min(1, dt * 4);
      g.rotation.y = Math.sin(winkel.current) * 0.22;
      g.rotation.x = props.alarm ? Math.sin(winkel.current * 18) * 0.012 : 0.08;
    }
    const d = deckel.current;
    if (d) {
      const zielWinkel = props.offen ? -1.85 : 0;
      d.rotation.x += (zielWinkel - d.rotation.x) * Math.min(1, dt * 5);
    }
  });

  return (
    <group ref={gruppe} position={[0, 0, 0]}>
      {/* Korpus */}
      <mesh position={[0, -0.35, 0]}>
        <boxGeometry args={[2.1, 1.0, 0.75]} />
        <meshStandardMaterial color="#17191d" metalness={0.35} roughness={0.55} />
      </mesh>
      {/* Messingkanten */}
      <mesh position={[0, -0.35, 0.385]}>
        <boxGeometry args={[2.2, 0.12, 0.04]} />
        <meshStandardMaterial color="#c9a227" metalness={0.92} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.1, 0.385]}>
        <boxGeometry args={[2.2, 0.08, 0.04]} />
        <meshStandardMaterial color="#c9a227" metalness={0.92} roughness={0.3} />
      </mesh>
      {/* Schloss */}
      <mesh position={[0, -0.28, 0.42]}>
        <boxGeometry args={[0.34, 0.34, 0.1]} />
        <meshStandardMaterial
          color="#c9a227"
          metalness={0.95}
          roughness={0.25}
          emissive={props.gold ? "#c9a227" : props.alarm ? "#b5541c" : "#000000"}
          emissiveIntensity={props.gold ? 0.7 : props.alarm ? 0.55 : 0}
        />
      </mesh>
      {/* Deckel */}
      <group ref={deckel} position={[0, 0.15, -0.375]}>
        <mesh position={[0, 0.3, 0.375]}>
          <boxGeometry args={[2.1, 0.62, 0.75]} />
          <meshStandardMaterial color="#1b1e23" metalness={0.35} roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.3, 0.76]}>
          <boxGeometry args={[2.2, 0.1, 0.04]} />
          <meshStandardMaterial color="#c9a227" metalness={0.92} roughness={0.3} />
        </mesh>
      </group>
      {/* Griff */}
      <mesh position={[0, 0.72, -0.1]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.34, 0.06, 12, 32, Math.PI]} />
        <meshStandardMaterial color="#c9a227" metalness={0.9} roughness={0.3} />
      </mesh>
    </group>
  );
}

export default function Koffer3D(props: Koffer3DProps) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0.4, 6.8], fov: 34 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
      data-sm-3d
    >
      <ambientLight intensity={0.5} color="#f2efe9" />
      <directionalLight position={[3, 3, 5]} intensity={1.9} color="#f2efe9" />
      <directionalLight position={[-4, -1, 3]} intensity={0.55} color="#9aa3ad" />
      <pointLight
        position={[0, 1.6, 2.6]}
        intensity={props.alarm ? 26 : props.gold ? 22 : 12}
        color={props.alarm ? "#b5541c" : "#c9a227"}
      />
      <Szene {...props} />
    </Canvas>
  );
}
