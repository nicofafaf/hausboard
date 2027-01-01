"use client";

/**
 * 3D-Bühne der Figuren-Werkstatt: warmes Licht (#f2efe9, Messing #c9a227),
 * dunkler Boden mit Messingring, Figur dreht sich langsam. Eine oder mehrere
 * Figuren in einer Reihe; jede trägt dieselben Werte wie im Editor.
 */
import { Canvas } from "@react-three/fiber";
import { Suspense } from "react";
import FigurModell from "./FigurModell";
import type { FigurWerte, PoseId } from "@/lib/figur";

export interface SzeneFigur {
  id: string;
  figur: FigurWerte;
  pose?: PoseId;
  teamfarbe?: string | null;
  /** Platz in der Reihe (0 = links). */
  place?: number;
}

export interface FigurSzeneProps {
  figuren: SzeneFigur[];
  ruhig?: boolean;
  drehen?: boolean;
  /** Kamera etwas weiter weg für ganze Gruppen. */
  hoehe?: "normal" | "kompakt";
}

export default function FigurSzene({ figuren, ruhig = false, drehen = true }: FigurSzeneProps) {
  const anzahl = Math.max(1, figuren.length);
  const abstand = anzahl > 1 ? 1.22 : 0;
  const breite = Math.max(0.95, ((anzahl - 1) * abstand) / 2 + 0.75);
  const kameraZ = anzahl <= 1 ? 4.3 : Math.min(9.5, 4.0 + (anzahl - 1) * 0.92);

  return (
    <div className="figur3d-rahmen" data-figur3d="3d">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 1.12, kameraZ], fov: 30 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        onCreated={({ gl, camera }) => {
          gl.setClearColor(0x000000, 0);
          camera.lookAt(0, 0.92, 0);
        }}
        style={{ width: "100%", height: "100%" }}
      >
        {/* Warmes Licht: Umgebungslicht, Schlüssellicht, Messing-Gegenlicht */}
        <ambientLight intensity={0.62} color="#f2efe9" />
        <directionalLight position={[2.4, 4.2, 3]} intensity={1.65} color="#f2efe9" castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-3, 2.4, -2]} intensity={0.55} color="#c9a227" />
        <spotLight position={[0, 3.4, 1.6]} angle={0.55} penumbra={0.85} intensity={10} color="#f2efe9" />

        {/* Boden und Messingring */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.012, 0]} receiveShadow>
          <circleGeometry args={[breite, 48]} />
          <meshStandardMaterial color="#0b0d10" roughness={0.95} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}>
          <ringGeometry args={[breite, breite + 0.09, 48]} />
          <meshBasicMaterial color="#c9a227" transparent opacity={0.38} />
        </mesh>

        <Suspense fallback={null}>
          {figuren.map((figur, index) => {
            const place = figur.place ?? index;
            const mitte = (anzahl - 1) / 2;
            return (
              <group key={figur.id} position={[(place - mitte) * abstand, 0, 0]}>
                <FigurModell
                  figur={figur.figur}
                  pose={figur.pose ?? "stehen"}
                  teamfarbe={figur.teamfarbe ?? null}
                  ruhig={ruhig}
                  drehen={drehen}
                />
              </group>
            );
          })}
        </Suspense>
      </Canvas>
    </div>
  );
}
