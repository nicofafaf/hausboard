"use client";

/**
 * NULLSTUNDE – WebGL-Bühne (react-three-fiber). Wird nur dynamisch geladen,
 * wenn WebGL verfügbar ist und keine reduzierte Bewegung gewünscht ist. Die
 * 2D-Bühne (NullstundeTresor) ist gleichwertig und bleibt immer bedienbar.
 */
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";

export interface Tresor3DProps {
  zylinder: number;
  aufgedeckt: (number | null)[];
  sicherungen: number;
  sicherungenMax: number;
  alarm: boolean;
  lockdown: boolean;
  offen: boolean;
}

function Szene(props: Tresor3DProps) {
  const gruppe = useRef<Group>(null);
  const kameraZ = useRef(6.6);
  const winkel = useRef(0);

  useFrame((state, delta) => {
    const g = gruppe.current;
    const dt = Math.min(0.05, delta);
    const ziel = props.offen ? 4.7 : props.alarm ? 5.5 : props.lockdown ? 6.1 : 6.6;
    kameraZ.current += (ziel - kameraZ.current) * Math.min(1, dt * 3.2);
    state.camera.position.z = kameraZ.current;
    state.camera.lookAt(0, 0, 0);
    if (g) {
      winkel.current += dt * (props.offen ? 0.45 : 0.12);
      g.rotation.y = props.offen ? Math.sin(winkel.current) * 0.5 : Math.sin(winkel.current) * 0.12;
      g.rotation.x = props.alarm ? Math.sin(winkel.current * 18) * 0.012 : 0;
    }
  });

  const n = props.zylinder;
  return (
    <group ref={gruppe}>
      {/* Tor */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[2.3, 2.3, 0.55, 64]} />
        <meshStandardMaterial color="#5c4716" metalness={0.88} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.7, 0.11, 18, 72]} />
        <meshStandardMaterial
          color="#c9a227"
          metalness={0.95}
          roughness={0.26}
          emissive={props.alarm ? "#b5541c" : "#c9a227"}
          emissiveIntensity={props.alarm ? 0.5 : props.offen ? 0.35 : 0.08}
        />
      </mesh>
      <mesh position={[0, 0, 0.29]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.55, 0.07, 14, 48]} />
        <meshStandardMaterial color="#9aa3ad" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* Zylinder */}
      {Array.from({ length: n }, (_, i) => {
        const x = (i - (n - 1) / 2) * 0.72;
        const auf = props.aufgedeckt[i] !== null && props.aufgedeckt[i] !== undefined;
        return (
          <group key={i} position={[x, 0.82, 0.34]}>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.22, 0.045, 12, 32]} />
              <meshStandardMaterial
                color={auf ? "#c9a227" : "#6f6a62"}
                metalness={0.9}
                roughness={0.3}
                emissive={auf ? "#c9a227" : "#000000"}
                emissiveIntensity={auf ? 0.55 : 0}
              />
            </mesh>
          </group>
        );
      })}
      {/* Sicherungen */}
      {Array.from({ length: props.sicherungenMax }, (_, i) => {
        const an = i < props.sicherungen;
        return (
          <mesh key={i} position={[(i - (props.sicherungenMax - 1) / 2) * 0.34, -1.05, 0.34]}>
            <boxGeometry args={[0.16, 0.42, 0.14]} />
            <meshStandardMaterial
              color={an ? "#c9a227" : "#3a3a3a"}
              metalness={0.7}
              roughness={0.45}
              emissive={an ? "#c9a227" : "#000000"}
              emissiveIntensity={an ? (props.lockdown ? 0.15 : 0.5) : 0}
            />
          </mesh>
        );
      })}
    </group>
  );
}

export default function NullstundeTresor3D(props: Tresor3DProps) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 0, 6.6], fov: 36 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
      data-nullstunde-3d
    >
      <ambientLight intensity={0.5} color="#f2efe9" />
      <directionalLight position={[3, 3, 5]} intensity={1.9} color="#f2efe9" />
      <directionalLight position={[-4, -1, 3]} intensity={0.55} color="#9aa3ad" />
      <pointLight
        position={[0, 1.6, 2.4]}
        intensity={props.alarm ? 26 : props.lockdown ? 8 : 14}
        color={props.alarm ? "#b5541c" : "#c9a227"}
      />
      <Szene {...props} />
    </Canvas>
  );
}
