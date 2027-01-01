"use client";

/**
 * Die 3D-Figur der Figuren-Werkstatt. Sie besteht ausschließlich aus eigener
 * Geometrie (Three.js-Grundkörper) – keine fremden Modelle, kein Mixamo, kein
 * Ready Player Me. Die neun Kopf-Regler verformen die Kopfkugel direkt
 * (Morph), die zwei Körper-Regler skalieren die Knochen (Größe, Körperbau).
 * Die Wechselteile kommen aus lib/figur/teile/* und werden als Bausteine
 * gerendert. Fünf Posen bewegen Arme, Kopf und Rumpf weich; bei reduzierter
 * Bewegung bleibt alles still.
 */
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  bartDef,
  brilleDef,
  frisurDef,
  haarfarbe,
  hautfarbenVerlauf,
  hosenfarbe,
  kleidungsfarbe,
  oberteilDef,
  POSE_ZIELE,
  schuhfarbe,
  type FigurWerte,
  type PoseId,
  type TeilStueck,
} from "@/lib/figur";

const KOPF_SKALA = 0.46;
const KOPF_HOEHE = 1.55;

interface Farben {
  haar: string;
  haut: string;
  kleidung: string;
  hose: string;
  schuh: string;
}

function stoffFarbe(stoff: TeilStueck["stoff"], farben: Farben): string {
  switch (stoff) {
    case "haar":
      return farben.haar;
    case "metall":
      return "#c9a227";
    case "dunkel":
      return "#111316";
    case "glas":
      return "#1b2025";
    case "kleidung":
      return farben.kleidung;
    case "haut":
      return farben.haut;
    default:
      return farben.kleidung;
  }
}

function Stueck({ stueck, farben }: { stueck: TeilStueck; farben: Farben }) {
  const farbe = stoffFarbe(stueck.stoff, farben);
  const [m0, m1, m2] = stueck.mass;
  const seg0 = stueck.seg?.[0] ?? 12;
  const seg1 = stueck.seg?.[1] ?? 8;
  const metall = stueck.stoff === "metall" ? 0.55 : 0.04;
  const durchsichtig = stueck.stoff === "glas";
  const position = stueck.pos as unknown as [number, number, number];
  const rotation = (stueck.rot ?? [0, 0, 0]) as unknown as [number, number, number];
  const material = (
    <meshStandardMaterial
      color={farbe}
      roughness={metall > 0.2 ? 0.38 : 0.84}
      metalness={metall}
      transparent={durchsichtig}
      opacity={durchsichtig ? 0.72 : 1}
    />
  );
  switch (stueck.form) {
    case "kugel":
      return (
        <mesh position={position} rotation={rotation} scale={[m0, m1, m2]} castShadow>
          <sphereGeometry args={[1, seg0, seg1]} />
          {material}
        </mesh>
      );
    case "box":
      return (
        <mesh position={position} rotation={rotation} castShadow>
          <boxGeometry args={[m0, m1, m2]} />
          {material}
        </mesh>
      );
    case "zylinder":
      return (
        <mesh position={position} rotation={rotation} castShadow>
          <cylinderGeometry args={[m0, m0, m1, seg0]} />
          {material}
        </mesh>
      );
    case "kegel":
      return (
        <mesh position={position} rotation={rotation} castShadow>
          <coneGeometry args={[m0, m1, seg0]} />
          {material}
        </mesh>
      );
    case "torus":
      return (
        <mesh position={position} rotation={rotation} castShadow>
          <torusGeometry args={[m0, m1, seg0, seg1]} />
          {material}
        </mesh>
      );
    case "kapsel":
      return (
        <mesh position={position} rotation={rotation} castShadow>
          <capsuleGeometry args={[m0, m1, seg1, seg0]} />
          {material}
        </mesh>
      );
    default:
      return null;
  }
}

function StueckListe({ stuecke, farben }: { stuecke: readonly TeilStueck[]; farben: Farben }) {
  return (
    <>
      {stuecke.map((stueck, index) => (
        <Stueck key={index} stueck={stueck} farben={farben} />
      ))}
    </>
  );
}

export interface FigurModellProps {
  figur: FigurWerte;
  pose?: PoseId;
  teamfarbe?: string | null;
  ruhig?: boolean;
  drehen?: boolean;
}

export default function FigurModell({
  figur,
  pose = "stehen",
  teamfarbe = null,
  ruhig = false,
  drehen = true,
}: FigurModellProps) {
  const spinRef = useRef<THREE.Group>(null);
  const rumpfRef = useRef<THREE.Group>(null);
  const kopfRef = useRef<THREE.Group>(null);
  const armLRef = useRef<THREE.Group>(null);
  const armRRef = useRef<THREE.Group>(null);
  const ellbLRef = useRef<THREE.Group>(null);
  const ellbRRef = useRef<THREE.Group>(null);

  const { kopf } = figur;
  const { teile } = figur;
  const farben: Farben = useMemo(
    () => ({
      haar: haarfarbe(teile.haarfarbe),
      haut: hautfarbenVerlauf(kopf.hautton),
      kleidung: teamfarbe ?? kleidungsfarbe(teile.oberfarbe),
      hose: hosenfarbe(teile.hose),
      schuh: schuhfarbe(teile.schuhe),
    }),
    [teile.haarfarbe, teile.oberfarbe, teile.hose, teile.schuhe, kopf.hautton, teamfarbe],
  );

  const kopfGeometrie = useMemo(() => {
    const geometrie = new THREE.SphereGeometry(0.5, 32, 24);
    const position = geometrie.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < position.count; i += 1) {
      let x = position.getX(i);
      let y = position.getY(i);
      let z = position.getZ(i);
      const nx = x / 0.5;
      const ny = y / 0.5;
      // Kopfbreite
      x *= 1 + 0.22 * kopf.kopfbreite;
      // Wangen
      const wange = Math.exp(-((ny + 0.22) ** 2) / 0.09) * Math.min(1, Math.abs(nx) * 1.5);
      x *= 1 + 0.2 * kopf.wangen * wange;
      z *= 1 + 0.22 * kopf.wangen * wange;
      // Kinn
      if (ny < -0.1) {
        const t = Math.min(1, (-ny - 0.1) / 0.65);
        x *= 1 + 0.32 * kopf.kinn * t;
        z *= 1 + 0.12 * kopf.kinn * t;
        y -= 0.1 * kopf.kinn * t;
      }
      position.setXYZ(i, x, y, z);
    }
    geometrie.computeVertexNormals();
    return geometrie;
  }, [kopf.kopfbreite, kopf.kinn, kopf.wangen]);

  useEffect(() => () => kopfGeometrie.dispose(), [kopfGeometrie]);

  const frisur = frisurDef(teile.frisur)?.stuecke ?? [];
  const bart = bartDef(teile.bart)?.stuecke ?? [];
  const brille = brilleDef(teile.brille)?.stuecke ?? [];
  const oberteil = oberteilDef(teile.oberteil);
  const saum = oberteil?.saum ?? "huefte";

  const augenX = 0.17 + 0.07 * kopf.augenabstand;
  const augenBreite = 0.075 - 0.03 * kopf.augenform;
  const augenHoehe = 0.075 - 0.042 * kopf.augenform;
  const brauenHoehe = 0.2 + 0.055 * kopf.brauen;
  const brauenNeigung = 0.1 - 0.14 * kopf.brauen;
  const nasenRadius = 0.065 + 0.03 * kopf.nase;
  const nasenLaenge = 0.17 + 0.07 * kopf.nase;
  const mundBreite = 0.2 + 0.11 * kopf.mund;
  const mundEcke = 0.05 * kopf.mund;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const d = Math.min(delta, 0.05);
    const daempfung = 1 - Math.exp(-9 * d);
    const ziel = POSE_ZIELE[pose] ?? POSE_ZIELE.stehen;

    if (spinRef.current) {
      if (drehen && !ruhig) spinRef.current.rotation.y += d * 0.5;
      else if (ruhig) spinRef.current.rotation.y *= 1 - daempfung;
    }

    const winke = pose === "winken" && !ruhig;
    const jubel = pose === "jubeln" && !ruhig;

    const setzeRotation = (obj: THREE.Object3D | null, x: number, y: number, z: number) => {
      if (!obj) return;
      obj.rotation.x += (x - obj.rotation.x) * daempfung;
      obj.rotation.y += (y - obj.rotation.y) * daempfung;
      obj.rotation.z += (z - obj.rotation.z) * daempfung;
    };

    setzeRotation(armLRef.current, ziel.lArm[0], 0, ziel.lArm[1] + (jubel ? Math.sin(t * 4.2) * 0.05 : 0));
    setzeRotation(
      armRRef.current,
      ziel.rArm[0],
      0,
      ziel.rArm[1] + (winke ? Math.sin(t * 7) * 0.18 : jubel ? Math.sin(t * 4.2 + 0.6) * 0.05 : 0),
    );
    setzeRotation(ellbLRef.current, ziel.lEllbow, 0, 0);
    setzeRotation(ellbRRef.current, ziel.rEllbow, 0, winke ? Math.sin(t * 7) * 0.35 : 0);
    setzeRotation(kopfRef.current, ziel.kopf[0], ziel.kopf[1], ziel.kopf[2]);
    if (rumpfRef.current) {
      rumpfRef.current.rotation.x += (ziel.koerper[0] - rumpfRef.current.rotation.x) * daempfung;
      rumpfRef.current.rotation.y += (ziel.koerper[1] - rumpfRef.current.rotation.y) * daempfung;
      rumpfRef.current.position.y = jubel ? Math.abs(Math.sin(t * 4.2)) * 0.035 : 0;
    }
  });

  const groesse = 1 + 0.12 * figur.koerper.groesse;
  const bau = 1 + 0.14 * figur.koerper.koerperbau;

  return (
    <group ref={spinRef} scale={[bau, groesse, bau]}>
      <group ref={rumpfRef}>
        {/* Beine und Schuhe */}
        {[-1, 1].map((seite) => (
          <group key={seite}>
            <mesh position={[seite * 0.1, 0.45, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.48, 6, 10]} />
              <meshStandardMaterial color={farben.hose} roughness={0.86} metalness={0.03} />
            </mesh>
            <mesh position={[seite * 0.1, 0.055, 0.045]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 0.1, 0.28]} />
              <meshStandardMaterial color={farben.schuh} roughness={0.72} metalness={0.04} />
            </mesh>
          </group>
        ))}

        {/* Unterkörper bei Kleid und Mantel */}
        {saum !== "huefte" ? (
          <mesh position={[0, saum === "knien" ? 0.6 : 0.54, 0]} castShadow>
            <cylinderGeometry args={[0.2, saum === "knien" ? 0.38 : 0.33, saum === "knien" ? 0.52 : 0.42, 22]} />
            <meshStandardMaterial color={farben.kleidung} roughness={0.86} metalness={0.03} />
          </mesh>
        ) : null}

        {/* Rumpf */}
        <group position={[0, 1.0, 0]} scale={[1, 1, 0.72]}>
          <mesh castShadow receiveShadow>
            <capsuleGeometry args={[0.19, 0.18, 8, 20]} />
            <meshStandardMaterial color={farben.kleidung} roughness={0.84} metalness={0.04} />
          </mesh>
          {teile.muster === "streifen"
            ? [-0.12, 0.02, 0.16].map((y) => (
                <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.195, 0.014, 6, 24]} />
                  <meshStandardMaterial color="#0b0d10" roughness={0.9} transparent opacity={0.45} />
                </mesh>
              ))
            : null}
          {teile.muster === "karo" ? (
            <>
              {[-0.1, 0.08].map((y) => (
                <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <torusGeometry args={[0.195, 0.01, 6, 24]} />
                  <meshStandardMaterial color="#0b0d10" roughness={0.9} transparent opacity={0.4} />
                </mesh>
              ))}
              {[-0.09, 0.09].map((x) => (
                <mesh key={x} position={[x, 0.02, 0.13]}>
                  <boxGeometry args={[0.02, 0.42, 0.1]} />
                  <meshStandardMaterial color="#0b0d10" roughness={0.9} transparent opacity={0.35} />
                </mesh>
              ))}
            </>
          ) : null}
          {teile.muster === "punkte"
            ? [-0.08, 0.03, 0.13].flatMap((y) =>
                [-0.09, 0.09].map((x) => (
                  <mesh key={`${x}-${y}`} position={[x, y, 0.19]} scale={[1, 1, 0.5]}>
                    <sphereGeometry args={[0.032, 10, 8]} />
                    <meshStandardMaterial color="#0b0d10" roughness={0.9} transparent opacity={0.45} />
                  </mesh>
                )),
              )
            : null}
        </group>

        {/* Hals */}
        <mesh position={[0, 1.29, 0]} castShadow>
          <cylinderGeometry args={[0.075, 0.085, 0.14, 14]} />
          <meshStandardMaterial color={farben.haut} roughness={0.7} metalness={0.02} />
        </mesh>

        {/* Arme mit zwei Gelenken */}
        {[
          { seite: -1, arm: armLRef, ellb: ellbLRef },
          { seite: 1, arm: armRRef, ellb: ellbRRef },
        ].map(({ seite, arm, ellb }) => (
          <group key={seite} ref={arm} position={[seite * 0.28, 1.2, 0]}>
            <mesh position={[0, -0.11, 0]} castShadow>
              <capsuleGeometry args={[0.058, 0.2, 5, 10]} />
              <meshStandardMaterial color={farben.kleidung} roughness={0.84} metalness={0.04} />
            </mesh>
            <group ref={ellb} position={[0, -0.26, 0]}>
              <mesh position={[0, -0.11, 0]} castShadow>
                <capsuleGeometry args={[0.05, 0.2, 5, 10]} />
                <meshStandardMaterial color={farben.kleidung} roughness={0.84} metalness={0.04} />
              </mesh>
              <mesh position={[0, -0.26, 0]} castShadow>
                <sphereGeometry args={[0.062, 12, 10]} />
                <meshStandardMaterial color={farben.haut} roughness={0.72} metalness={0.02} />
              </mesh>
            </group>
          </group>
        ))}

        {/* Kopf mit neun Morph-Reglern und Wechselteilen */}
        <group ref={kopfRef} position={[0, KOPF_HOEHE, 0]} scale={KOPF_SKALA}>
          <mesh geometry={kopfGeometrie} castShadow>
            <meshStandardMaterial color={farben.haut} roughness={0.72} metalness={0.02} />
          </mesh>
          {/* Ohren */}
          {[-1, 1].map((seite) => (
            <mesh
              key={seite}
              position={[seite * 0.5 * (1 + 0.22 * kopf.kopfbreite), -0.02, 0]}
              scale={[0.09, 0.15, 0.11]}
              castShadow
            >
              <sphereGeometry args={[1, 12, 10]} />
              <meshStandardMaterial color={farben.haut} roughness={0.72} metalness={0.02} />
            </mesh>
          ))}
          {/* Augen */}
          {[-1, 1].map((seite) => (
            <mesh
              key={seite}
              position={[seite * augenX, 0.07, 0.43]}
              scale={[augenBreite, augenHoehe, 0.055]}
            >
              <sphereGeometry args={[1, 14, 10]} />
              <meshStandardMaterial color="#14161a" roughness={0.35} metalness={0.05} />
            </mesh>
          ))}
          {/* Brauen */}
          {[-1, 1].map((seite) => (
            <mesh
              key={seite}
              position={[seite * augenX, brauenHoehe, 0.455]}
              rotation={[0, 0, seite * brauenNeigung]}
            >
              <boxGeometry args={[0.17, 0.04, 0.035]} />
              <meshStandardMaterial color={farben.haar} roughness={0.85} />
            </mesh>
          ))}
          {/* Nase */}
          <mesh position={[0, -0.03, 0.47]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <coneGeometry args={[nasenRadius, nasenLaenge, 12]} />
            <meshStandardMaterial color={farben.haut} roughness={0.7} metalness={0.02} />
          </mesh>
          {/* Mund */}
          <group position={[0, -0.3, 0.45]}>
            <mesh>
              <boxGeometry args={[mundBreite, 0.035, 0.04]} />
              <meshStandardMaterial color="#3a2620" roughness={0.8} />
            </mesh>
            {[-1, 1].map((seite) => (
              <mesh
                key={seite}
                position={[seite * mundBreite * 0.5, mundEcke, -0.005]}
                rotation={[0, 0, seite * -0.35]}
              >
                <boxGeometry args={[0.035, 0.035, 0.035]} />
                <meshStandardMaterial color="#3a2620" roughness={0.8} />
              </mesh>
            ))}
          </group>
          <StueckListe stuecke={frisur} farben={farben} />
          <StueckListe stuecke={bart} farben={farben} />
          <StueckListe stuecke={brille} farben={farben} />
        </group>
      </group>
    </group>
  );
}
