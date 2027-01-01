"use client";

/**
 * Das Haus als Schau-Stück: eine Ebene zugleich, alle Räume als offene
 * Baukörper, Geräte als eigene Platzhalter. Alles ist hier aus Grundkörpern
 * gebaut (keine GLB- oder Bilddateien) und lässt sich später über die feste
 * Kennung (`room.*` / `dev.*`) gegen ein echtes Modell tauschen.
 *
 * Welle X: warme Materialien und Licht aus den Tokens, klare Raumbeschriftung,
 * ein ausgewählter Raum hebt sich sichtbar ab und die Kamera fährt langsam
 * dorthin. LOD: kleine Geräte zeichnen weniger Segmente, die Szene nutzt DPR 1.
 * Bei `prefers-reduced-motion` steht das Modell still.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import {
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  Vector3,
} from "three";
import type { Haus3dDevice, Haus3dFloor, Haus3dRoom } from "@/lib/haus3d/model";
import { HAUS3D_PALETTE } from "@/lib/haus3d/model";
import { HAUS_LEUCHTE, raumLeuchte } from "@/lib/haus3d/leuchte";
import type { HausTagesLicht } from "@/lib/haus3d/licht";
import {
  HAUS_BAUTEILE,
  HAUS_FIGUREN,
  HAUS_LICHT,
  HAUS_MATERIALIEN,
  HAUS_PALETTE,
  figurenSignatur,
  hexToNumber,
  lichtSignatur,
  materialienSignatur,
  palettenMischung,
  type Bauteil,
  type HausFigurDef,
} from "@/lib/haus/licht";
import {
  offeneHausReaktionen,
  REAKTION_DAUER_MS,
  REAKTION_EVENT,
  verbraucheHausReaktion,
  type HausReaktion,
} from "@/lib/haus3d/reaktion";

const CELL = 1.55;
const GAP = 0.1;
const WALL_H = 0.36;

function tokenHex(value: string): number {
  return parseInt(value.replace("#", ""), 16);
}

const C = {
  base: 0x1c1713,
  baseEdge: 0x44372a,
  ground: tokenHex(HAUS3D_PALETTE.grund),
  wall: 0x5c4b39,
  wallTop: 0x8a6f4d,
  wood: 0x8f6238,
  woodDark: 0x5c3f25,
  linen: 0xd8cdb8,
  white: 0xd6cec0,
  stone: 0x6c6255,
  stoneDark: 0x3d362d,
  dark: 0x1c1915,
  brass: tokenHex(HAUS3D_PALETTE.messing),
  warm: tokenHex(HAUS3D_PALETTE.licht),
  muted: tokenHex(HAUS3D_PALETTE.grau),
  green: 0x516b4d,
  greenDeep: 0x364b38,
  water: 0x3f6068,
  screenOff: 0x0e1115,
} as const;

const FLOOR_TINT: Record<string, number> = {
  kueche: 0x6a5740,
  wohnen: 0x5c4e3e,
  schlafen: 0x514b47,
  bad: 0x4a565a,
  flur: 0x4a4036,
  nebenraum: 0x4f463a,
  aussen: 0x40533b,
};

type HausLod = "low" | "high";

function standardColor(
  mat: Bauteil,
  color?: number,
  options: { emissive?: number; emissiveIntensity?: number } = {},
) {
  const def = HAUS_MATERIALIEN[mat];
  return (
    <meshStandardMaterial
      color={color ?? hexToNumber(def.color)}
      roughness={def.roughness}
      metalness={def.metalness}
      emissive={options.emissive ?? (def.emissive ? hexToNumber(def.emissive) : undefined)}
      emissiveIntensity={options.emissiveIntensity ?? def.emissiveIntensity ?? 0}
    />
  );
}

function Box({
  size,
  position,
  color,
  rotation,
  options,
  mat = "moebel",
  castShadow,
  receiveShadow,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: number;
  rotation?: [number, number, number];
  options?: { emissive?: number; emissiveIntensity?: number };
  mat?: Bauteil;
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow={castShadow} receiveShadow={receiveShadow}>
      <boxGeometry args={size} />
      {standardColor(mat, color, options)}
    </mesh>
  );
}

function Cylinder({
  radius,
  height,
  position,
  color,
  segments = 12,
  rotation,
  options,
  mat = "moebel",
}: {
  radius: number;
  height: number;
  position: [number, number, number];
  color: number;
  segments?: number;
  rotation?: [number, number, number];
  options?: { emissive?: number; emissiveIntensity?: number };
  mat?: Bauteil;
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <cylinderGeometry args={[radius, radius, height, segments]} />
      {standardColor(mat, color, options)}
    </mesh>
  );
}

/** Einfache Möbel je Raumtyp – warm und nur so viel, dass der Raum lesbar ist. */
function RoomFurniture({ room, w, d, segments }: { room: Haus3dRoom; w: number; d: number; segments: number }) {
  const sx = w - GAP;
  const sz = d - GAP;
  switch (room.archetype) {
    case "kueche":
      return (
        <>
          <Box size={[sx * 0.5, 0.3, 0.22]} position={[-sx * 0.2, 0.21, -sz / 2 + 0.22]} color={C.wood} />
          <Box size={[sx * 0.5, 0.04, 0.26]} position={[-sx * 0.2, 0.38, -sz / 2 + 0.22]} color={C.stone} />
          <Box size={[sx * 0.22, 0.14, 0.2]} position={[sx * 0.22, 0.13, sz * 0.22]} color={C.woodDark} />
        </>
      );
    case "wohnen":
      return (
        <>
          <Box size={[sx * 0.44, 0.14, 0.26]} position={[-sx * 0.16, 0.1, sz * 0.16]} color={C.linen} />
          <Box size={[sx * 0.44, 0.12, 0.08]} position={[-sx * 0.16, 0.2, sz * 0.16 - 0.12]} color={C.linen} />
          <Box size={[sx * 0.3, 0.03, sz * 0.34]} position={[0, 0.07, 0]} color={C.stoneDark} />
          <Box size={[sx * 0.22, 0.12, 0.16]} position={[-sx * 0.22, 0.1, -sz * 0.24]} color={C.woodDark} />
        </>
      );
    case "schlafen":
      return (
        <>
          <Box size={[sx * 0.42, 0.12, sz * 0.46]} position={[-sx * 0.12, 0.13, -sz * 0.06]} color={C.stoneDark} />
          <Box size={[sx * 0.4, 0.08, sz * 0.42]} position={[-sx * 0.12, 0.2, -sz * 0.06]} color={C.linen} />
          <Box size={[sx * 0.18, 0.07, 0.14]} position={[-sx * 0.12, 0.26, -sz * 0.2]} color={C.white} />
          <Box size={[sx * 0.16, 0.2, 0.16]} position={[sx * 0.28, 0.15, -sz * 0.26]} color={C.woodDark} />
        </>
      );
    case "bad":
      return (
        <>
          <Box size={[sx * 0.36, 0.16, 0.24]} position={[-sx * 0.16, 0.14, -sz * 0.22]} color={C.linen} />
          <Box size={[sx * 0.3, 0.02, 0.18]} position={[-sx * 0.16, 0.22, -sz * 0.22]} color={C.water} />
          <Cylinder radius={0.07} height={0.06} position={[sx * 0.22, 0.3, -sz * 0.28]} color={C.white} segments={segments} />
          <Box size={[0.24, 0.24, 0.02]} position={[sx * 0.22, 0.44, -sz / 2 + 0.06]} color={C.stone} />
        </>
      );
    case "flur":
      return (
        <>
          <Box size={[0.22, 0.06, sz * 0.5]} position={[sx * 0.18, 0.08, 0]} color={C.stone} />
          <Box size={[0.18, 0.12, sz * 0.34]} position={[-sx * 0.22, 0.1, sz * 0.1]} color={C.woodDark} />
        </>
      );
    case "aussen":
      return (
        <>
          <Box size={[sx * 0.3, 0.05, sz * 0.42]} position={[-sx * 0.22, 0.09, 0]} color={C.wood} />
          <Cylinder radius={0.14} height={0.035} position={[-sx * 0.22, 0.27, 0]} color={C.woodDark} segments={segments} />
          <Cylinder radius={0.03} height={0.16} position={[-sx * 0.22, 0.18, 0]} color={C.woodDark} segments={8} />
          <Box size={[0.12, 0.14, 0.12]} position={[-sx * 0.36, 0.14, sz * 0.24]} color={C.green} />
          <Box size={[0.12, 0.18, 0.12]} position={[sx * 0.12, 0.16, -sz * 0.26]} color={C.greenDeep} />
          <Cylinder radius={0.07} height={0.3} position={[sx * 0.34, 0.22, sz * 0.22]} color={C.greenDeep} segments={segments} />
        </>
      );
    default:
      return (
        <>
          <Box size={[sx * 0.34, 0.22, 0.2]} position={[-sx * 0.2, 0.17, -sz * 0.24]} color={C.woodDark} />
          <Box size={[sx * 0.26, 0.12, 0.22]} position={[sx * 0.18, 0.12, sz * 0.2]} color={C.stoneDark} />
        </>
      );
  }
}

function DeviceMesh({
  device,
  room,
  selected,
  animate,
  lod,
  onSelect,
}: {
  device: Haus3dDevice;
  room: Haus3dRoom;
  selected: boolean;
  animate: boolean;
  lod: HausLod;
  onSelect?: (id: string) => void;
}) {
  const x = (device.u - 0.5) * (room.w * CELL - 0.6);
  const z = (device.v - 0.5) * (room.h * CELL - 0.6);
  const phase = (device.id.charCodeAt(0) % 7) * 0.37;

  const lightMat = useRef<MeshStandardMaterial>(null);
  const ringMat = useRef<MeshBasicMaterial>(null);
  const screenMat = useRef<MeshStandardMaterial>(null);

  const status = device.status;
  const active =
    status.kind === "rotation"
      ? status.personName !== null
      : status.kind === "tv"
        ? status.on
        : status.tasksVisible && (status.openCount ?? 0) > 0;

  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.getElapsedTime();
    const wave = 0.5 + 0.5 * Math.sin(t * ((Math.PI * 2) / 6) + phase);
    if (lightMat.current && status.kind !== "tv") {
      lightMat.current.emissiveIntensity = active ? 0.55 + wave * 0.75 : 0.08;
    }
    if (screenMat.current && status.kind === "tv") {
      screenMat.current.emissiveIntensity = status.on ? 0.65 + wave * 0.35 : 0.02;
    }
    if (ringMat.current) {
      ringMat.current.opacity = selected ? 0.6 + wave * 0.35 : 0;
    }
  });

  const segments = lod === "low" ? 8 : 14;

  const body = () => {
    switch (device.type) {
      case "spuelmaschine":
        return (
          <>
            <Box size={[0.44, 0.42, 0.34]} position={[0, 0.23, 0]} color={C.white} />
            <Box size={[0.36, 0.05, 0.02]} position={[0, 0.38, 0.178]} color={C.stoneDark} />
            <Box size={[0.36, 0.22, 0.02]} position={[0, 0.22, 0.178]} color={C.stone} />
          </>
        );
      case "waschmaschine":
        return (
          <>
            <Box size={[0.42, 0.46, 0.38]} position={[0, 0.25, 0]} color={C.white} />
            <Cylinder
              radius={0.12}
              height={0.03}
              position={[0, 0.24, 0.2]}
              rotation={[Math.PI / 2, 0, 0]}
              color={C.stoneDark}
              segments={segments}
            />
            <Cylinder
              radius={0.085}
              height={0.032}
              position={[0, 0.24, 0.202]}
              rotation={[Math.PI / 2, 0, 0]}
              color={C.water}
              segments={segments}
            />
            <Box size={[0.3, 0.05, 0.02]} position={[0, 0.42, 0.196]} color={C.stoneDark} />
          </>
        );
      case "herd":
        return (
          <>
            <Box size={[0.52, 0.34, 0.36]} position={[0, 0.19, 0]} color={C.stoneDark} />
            <Box size={[0.52, 0.04, 0.38]} position={[0, 0.38, 0]} color={C.stone} />
            <Cylinder radius={0.052} height={0.016} position={[-0.13, 0.406, -0.07]} color={C.dark} segments={segments} />
            <Cylinder radius={0.052} height={0.016} position={[0.13, 0.406, -0.07]} color={C.dark} segments={segments} />
            <Cylinder radius={0.046} height={0.016} position={[-0.13, 0.406, 0.09]} color={C.dark} segments={segments} />
            <Cylinder radius={0.046} height={0.016} position={[0.13, 0.406, 0.09]} color={C.dark} segments={segments} />
            <Box size={[0.4, 0.18, 0.02]} position={[0, 0.2, 0.185]} color={C.dark} />
          </>
        );
      case "kuehlschrank":
        return (
          <>
            <Box size={[0.36, 0.66, 0.34]} position={[0, 0.35, 0]} color={C.linen} />
            <Box size={[0.03, 0.24, 0.02]} position={[0.13, 0.4, 0.176]} color={C.stone} />
            <Box size={[0.36, 0.012, 0.02]} position={[0, 0.52, 0.176]} color={C.stone} />
          </>
        );
      case "tv":
        return (
          <>
            <Box size={[0.56, 0.1, 0.22]} position={[0, 0.08, 0]} color={C.woodDark} />
            <Box size={[0.64, 0.38, 0.045]} position={[0, 0.47, -0.02]} color={C.dark} />
            <mesh position={[0, 0.47, 0.006]}>
              <boxGeometry args={[0.58, 0.32, 0.012]} />
              <meshStandardMaterial
                ref={screenMat}
                color={status.kind === "tv" && status.on ? 0xd9d2c4 : C.screenOff}
                roughness={0.35}
                metalness={0.1}
                emissive={C.warm}
                emissiveIntensity={status.kind === "tv" && status.on ? 0.85 : 0.02}
              />
            </mesh>
          </>
        );
      case "bad":
        return (
          <>
            <Box size={[0.34, 0.22, 0.34]} position={[0, 0.14, 0]} color={C.linen} />
            <Box size={[0.26, 0.04, 0.26]} position={[0, 0.255, 0]} color={C.water} />
            <Cylinder radius={0.05} height={0.28} position={[0.2, 0.17, -0.14]} color={C.stone} segments={segments} />
          </>
        );
      case "terrasse":
        return (
          <>
            <Cylinder radius={0.17} height={0.035} position={[0, 0.26, 0]} color={C.wood} segments={segments} />
            <Cylinder radius={0.03} height={0.18} position={[0, 0.16, 0]} color={C.woodDark} segments={8} />
            <Box size={[0.14, 0.14, 0.14]} position={[-0.24, 0.14, 0.02]} color={C.woodDark} />
            <Box size={[0.14, 0.14, 0.14]} position={[0.24, 0.14, 0.02]} color={C.woodDark} />
            <Box size={[0.16, 0.2, 0.16]} position={[0.12, 0.17, -0.24]} color={C.green} />
          </>
        );
      default:
        return <Box size={[0.4, 0.36, 0.34]} position={[0, 0.2, 0]} color={C.stone} />;
    }
  };

  return (
    <group
      position={[x, 0, z]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(device.placeholderId);
      }}
    >
      {body()}
      {/* Statuszeichen: kleiner Messingpunkt atmet, wenn das Gerät etwas tut. */}
      {device.type !== "tv" ? (
        <mesh position={[0, device.type === "kuehlschrank" ? 0.7 : 0.5, 0.1]}>
          <sphereGeometry args={[0.032, lod === "low" ? 8 : 12, lod === "low" ? 6 : 10]} />
          <meshStandardMaterial
            ref={lightMat}
            color={active ? C.brass : C.stone}
            roughness={0.4}
            metalness={active ? 0.4 : 0}
            emissive={active ? C.brass : undefined}
            emissiveIntensity={active ? 0.8 : 0.05}
          />
        </mesh>
      ) : null}
      {/* Auswahlring am Boden, nur sichtbar, wenn das Gerät gewählt ist. */}
      <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.35, lod === "low" ? 20 : 32]} />
        <meshBasicMaterial ref={ringMat} color={C.brass} transparent opacity={selected ? 0.7 : 0} />
      </mesh>
    </group>
  );
}

/* ---------- Runde 54: Ruhige Haushalts-Animationen je Raum ---------- */

type HaushaltTyp = "kueche" | "bad" | "waschkueche" | "wohnzimmer";

const HAUSHALT_FX: Record<
  HaushaltTyp,
  { zyklusS: number; amplitude: number; einheit: "m" | "opacity"; phaseS: number }
> = {
  kueche: { zyklusS: 6.2, amplitude: 0.04, einheit: "m", phaseS: 0.3 },
  bad: { zyklusS: 7.2, amplitude: 0.025, einheit: "m", phaseS: 1.2 },
  waschkueche: { zyklusS: 6, amplitude: 0.04, einheit: "m", phaseS: 2.1 },
  wohnzimmer: { zyklusS: 6.4, amplitude: 0.06, einheit: "opacity", phaseS: 0.8 },
};

function haushaltTyp(room: Haus3dRoom): HaushaltTyp | null {
  if (room.areaId === "kueche" || room.archetype === "kueche") return "kueche";
  if (room.areaId === "waschkueche") return "waschkueche";
  if (room.archetype === "bad" || room.areaId.startsWith("bad_")) return "bad";
  if (room.archetype === "wohnen" || room.areaId === "wohnzimmer") return "wohnzimmer";
  return null;
}

/**
 * Kleine, ruhige Bewegung nur in Räumen mit heutiger Aufgabe:
 * Küche = feiner Dampf über dem Herd, Bad = feiner Dampf am Becken,
 * Waschküche = drehende Trommel mit Messingmarke, Wohnzimmer = warmes,
 * ruhiges Flackern auf dem Fernseher. Keine Partikelwolken, keine Assets.
 */
function RoomHaushaltFx({
  room,
  sx,
  sz,
  animate,
  lod,
}: {
  room: Haus3dRoom;
  sx: number;
  sz: number;
  animate: boolean;
  lod: HausLod;
}) {
  const typ = haushaltTyp(room);
  const cfg = typ ? HAUSHALT_FX[typ] : null;
  const aktiv = Boolean(room.todayActive && cfg);
  const wispA = useRef<Mesh>(null);
  const wispB = useRef<Mesh>(null);
  const matA = useRef<MeshBasicMaterial>(null);
  const matB = useRef<MeshBasicMaterial>(null);
  const drum = useRef<Group>(null);
  const screen = useRef<MeshBasicMaterial>(null);
  const deviceX = (u: number) => (u - 0.5) * (room.w * CELL - 0.6);
  const deviceZ = (v: number) => (v - 0.5) * (room.h * CELL - 0.6);
  const seg = lod === "low" ? 6 : 9;

  // Räume ohne heutige Aufgabe (und Räume ohne Haushalts-Typ) schreiben ihren
  // statischen Messwert einmal beim Einbau; pro Frame läuft nur echte Bewegung.
  useEffect(() => {
    if (typeof window === "undefined" || (room.todayActive && cfg)) return;
    const target = window as unknown as { __haus3dHaushalt?: Record<string, unknown> };
    const registry = (target.__haus3dHaushalt ??= {});
    registry[room.placeholderId] = {
      id: room.placeholderId,
      areaId: room.areaId,
      name: room.name,
      floor: room.floor,
      typ: typ ?? "keine",
      aktivHeute: room.todayActive,
      aktiv: false,
      bewegt: false,
      reduziert: !animate,
      zyklusS: cfg?.zyklusS ?? 0,
      amplitude: 0,
      einheit: cfg?.einheit ?? "m",
      phaseS: cfg?.phaseS ?? 0,
      wert: 0,
      x: 0,
      y: 0,
      z: 0,
    };
  }, [room.placeholderId, room.areaId, room.name, room.floor, room.todayActive, animate, typ, cfg]);

  useFrame(({ clock }) => {
    if (!typ || !cfg || !aktiv) return;
    const t = clock.getElapsedTime();
    const aus =
      typeof window !== "undefined" &&
      (window as unknown as { __haus3dHaushaltAus?: boolean }).__haus3dHaushaltAus === true;
    const moving = animate && !aus;
    let wert = 0;
    let x = 0;
    let y = 0;
    let z = 0;
    if (typ) {
      if (typ === "kueche" || typ === "bad") {
        const baseX = typ === "kueche" ? deviceX(0.3) : -sx * 0.16;
        const baseZ = typ === "kueche" ? deviceZ(0.74) : -sz * 0.22;
        const baseY = typ === "kueche" ? 0.46 : 0.29;
        const angle = moving ? ((t + cfg.phaseS) / cfg.zyklusS) * Math.PI * 2 : 0;
        const s = Math.sin(angle);
        const drift = moving ? Math.sin(angle * 0.5 + 0.4) * (typ === "kueche" ? 0.009 : 0.005) : 0;
        y = baseY + (moving ? s * cfg.amplitude : 0);
        x = baseX + drift;
        z = baseZ;
        wert = y;
        if (wispA.current) wispA.current.position.set(x, y, z);
        if (matA.current) matA.current.opacity = 0.11 + (moving ? (0.5 + 0.5 * s) * 0.10 : 0);
        const s2 = moving ? Math.sin(angle + Math.PI) : 0;
        if (wispB.current) {
          wispB.current.position.set(
            baseX + (moving ? Math.sin(angle * 0.5 + 1.4) * (typ === "kueche" ? 0.006 : 0.004) : 0),
            baseY + (typ === "kueche" ? 0.02 : 0.015) + (moving ? s2 * cfg.amplitude * 0.8 : 0),
            baseZ,
          );
        }
        if (matB.current) matB.current.opacity = 0.08 + (moving ? (0.5 + 0.5 * s2) * 0.08 : 0);
      } else if (typ === "waschkueche") {
        const dx = deviceX(0.56);
        const dz = deviceZ(0.56);
        const angle = moving ? ((t + cfg.phaseS) / cfg.zyklusS) * Math.PI * 2 : 0;
        if (drum.current) drum.current.rotation.z = -angle;
        x = dx + Math.cos(angle) * cfg.amplitude;
        y = 0.24 + Math.sin(angle) * cfg.amplitude;
        z = dz + 0.232;
        wert = x;
      } else {
        const dx = deviceX(0.64);
        const dz = deviceZ(0.26);
        const angle = moving ? ((t + cfg.phaseS) / cfg.zyklusS) * Math.PI * 2 : 0;
        const welle = 0.82 * Math.sin(angle) + 0.18 * Math.sin(2 * angle + 0.6);
        const opacity = 0.14 + welle * cfg.amplitude;
        x = dx;
        y = 0.47;
        z = dz + 0.02;
        wert = opacity;
        if (screen.current) screen.current.opacity = opacity;
      }
    }
    if (typeof window !== "undefined") {
      const target = window as unknown as { __haus3dHaushalt?: Record<string, unknown> };
      const registry = (target.__haus3dHaushalt ??= {});
      registry[room.placeholderId] = {
        id: room.placeholderId,
        areaId: room.areaId,
        name: room.name,
        floor: room.floor,
        typ: typ ?? "keine",
        aktivHeute: room.todayActive,
        aktiv,
        bewegt: moving,
        reduziert: !animate,
        zyklusS: cfg?.zyklusS ?? 0,
        amplitude: aktiv && cfg ? cfg.amplitude : 0,
        einheit: cfg?.einheit ?? "m",
        phaseS: cfg?.phaseS ?? 0,
        wert: +wert.toFixed(5),
        x: +x.toFixed(5),
        y: +y.toFixed(5),
        z: +z.toFixed(5),
      };
    }
  });

  if (!typ || !cfg || !aktiv) return null;
  const dxK = deviceX(0.3);
  const dzK = deviceZ(0.74);
  const dxW = deviceX(0.56);
  const dzW = deviceZ(0.56);
  const dxTv = deviceX(0.64);
  const dzTv = deviceZ(0.26);
  return (
    <>
      {typ === "kueche" || typ === "bad" ? (
        <>
          <mesh ref={wispA} position={[typ === "kueche" ? dxK : -sx * 0.16, typ === "kueche" ? 0.46 : 0.29, typ === "kueche" ? dzK : -sz * 0.22]}>
            <sphereGeometry args={[typ === "kueche" ? 0.034 : 0.024, seg, Math.max(4, seg - 1)]} />
            <meshBasicMaterial ref={matA} color={C.warm} transparent opacity={0.13} depthWrite={false} />
          </mesh>
          <mesh ref={wispB} position={[typ === "kueche" ? dxK : -sx * 0.16, typ === "kueche" ? 0.48 : 0.305, typ === "kueche" ? dzK : -sz * 0.22]}>
            <sphereGeometry args={[typ === "kueche" ? 0.026 : 0.018, seg, Math.max(4, seg - 1)]} />
            <meshBasicMaterial ref={matB} color={C.warm} transparent opacity={0.09} depthWrite={false} />
          </mesh>
        </>
      ) : null}
      {typ === "waschkueche" ? (
        <group ref={drum} position={[dxW, 0.24, dzW + 0.232]}>
          <mesh>
            <ringGeometry args={[0.028, 0.06, lod === "low" ? 12 : 18]} />
            <meshBasicMaterial color={C.brass} transparent opacity={0.4} depthWrite={false} />
          </mesh>
          <mesh position={[0.04, 0, 0.002]}>
            <sphereGeometry args={[0.013, seg, Math.max(4, seg - 1)]} />
            <meshBasicMaterial color={C.warm} />
          </mesh>
          <mesh position={[-0.04, 0, 0.002]}>
            <sphereGeometry args={[0.009, seg, Math.max(4, seg - 1)]} />
            <meshBasicMaterial color={C.brass} transparent opacity={0.7} />
          </mesh>
        </group>
      ) : null}
      {typ === "wohnzimmer" ? (
        <mesh position={[dxTv, 0.47, dzTv + 0.02]}>
          <planeGeometry args={[0.54, 0.28]} />
          <meshBasicMaterial ref={screen} color={C.warm} transparent opacity={0.14} depthWrite={false} />
        </mesh>
      ) : null}
    </>
  );
}

interface AktiveReaktion {
  seq: number;
  id: string;
  art: "erledigt" | "angelegt";
  areaId: string;
  personId: string | null;
  start: number;
}

interface FigurReaktion extends AktiveReaktion {
  zielX?: number;
  zielZ?: number;
}

/* Runde 55: ruhige, einmalige Reaktion. Der Kopf nickt oder dreht sich einmal
   in Richtung Raum; die Dauer bleibt sicher unter 600 ms. */
const FIGUR_REAKTION_MS = REAKTION_DAUER_MS - 40;
const FIGUR_NICKEN = 0.22;
const FIGUR_KOPF_MAX = 0.7;

function RoomBlock({
  room,
  selected,
  animate,
  lod,
  onSelect,
  reaktion,
}: {
  room: Haus3dRoom;
  selected: boolean;
  animate: boolean;
  lod: HausLod;
  onSelect?: (id: string) => void;
  reaktion?: AktiveReaktion | null;
}) {
  const w = room.w * CELL;
  const d = room.h * CELL;
  const sx = w - GAP;
  const sz = d - GAP;
  const lampMat = useRef<MeshBasicMaterial>(null);
  const haloMat = useRef<MeshBasicMaterial>(null);
  const glowMat = useRef<MeshBasicMaterial>(null);
  const liftRef = useRef<Group>(null);
  const lift = useRef(0);
  const interior = room.archetype === "aussen";
  const open = room.tasksVisible && (room.openCount ?? 0) > 0;
  const leuchte = raumLeuchte(room);
  const hell = useRef(leuchte.helligkeit);
  const segments = lod === "low" ? 8 : 14;

  useFrame((_, delta) => {
    const goal = selected ? 0.11 : 0;
    const dt = Math.min(delta, 0.1);
    if (liftRef.current) {
      if (animate) {
        lift.current = MathUtils.damp(lift.current, goal, 5, dt);
      } else {
        lift.current = goal;
      }
      liftRef.current.position.y = lift.current;
    }
    // Runde 52: ruhige Blende (höchstens 400 ms). Keine Dauer-Animation,
    // bei reduzierter Bewegung springt der Wert direkt auf das Ziel.
    if (animate) {
      const diff = leuchte.helligkeit - hell.current;
      hell.current = Math.abs(diff) < 0.002 ? leuchte.helligkeit : MathUtils.damp(hell.current, leuchte.helligkeit, 16, dt);
    } else {
      hell.current = leuchte.helligkeit;
    }
    // Runde 55: kurze Messingspitze, genau einmal, danach exakt der normale Wert.
    let flash = 0;
    if (reaktion && reaktion.areaId === room.areaId) {
      const elapsed = performance.now() - reaktion.start;
      if (elapsed >= 0 && elapsed < REAKTION_DAUER_MS) {
        flash = Math.sin(Math.PI * (elapsed / REAKTION_DAUER_MS)) * 0.4;
      }
    }
    const aktuell = hell.current + flash;
    const spampe = Math.max(0, Math.min(1, aktuell));
    if (lampMat.current) {
      lampMat.current.opacity = 0.3 + spampe * 0.7;
      lampMat.current.color.set(flash > 0 ? "#c9a227" : leuchte.farbe);
    }
    if (haloMat.current) {
      haloMat.current.opacity = 0.05 + aktuell * 0.24;
      haloMat.current.color.set(flash > 0 ? "#c9a227" : leuchte.farbe);
    }
    if (glowMat.current) {
      glowMat.current.opacity = 0.03 + aktuell * 0.3;
      glowMat.current.color.set(flash > 0 ? "#c9a227" : leuchte.farbe);
    }
    if (typeof window !== "undefined") {
      const target = window as unknown as { __haus3dLeuchten?: Record<string, unknown> };
      const registry = (target.__haus3dLeuchten ??= {});
      registry[room.placeholderId] = {
        name: room.name,
        areaId: room.areaId,
        floor: room.floor,
        stufe: leuchte.stufe,
        offen: leuchte.offen,
        heute: leuchte.heute,
        ziel: leuchte.helligkeit,
        helligkeit: +aktuell.toFixed(4),
        basis: +hell.current.toFixed(4),
        flash: +flash.toFixed(4),
        messing: flash > 0,
        farbe: flash > 0 ? "#c9a227" : leuchte.farbe,
        blendMs: HAUS_LEUCHTE.blendMs,
        reduziert: !animate,
      };
    }
  });

  return (
    <group
      ref={liftRef}
      position={[0, 0, 0]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(room.placeholderId);
      }}
    >
      {/* Bodenplatte des Raums: warmes Material je Raumtyp */}
      <Box
        size={[sx, 0.08, sz]}
        position={[0, 0.04, 0]}
        color={FLOOR_TINT[room.archetype] ?? hexToNumber(HAUS_MATERIALIEN.boden.color)}
        mat="boden"
        receiveShadow
      />
      {/* Rückwände: Nord und West, niedrig geschnitten wie ein Architekturmodell */}
      {!interior ? (
        <>
          <Box
            size={[sx, WALL_H, 0.06]}
            position={[0, WALL_H / 2 + 0.08, -sz / 2 + 0.03]}
            color={hexToNumber(HAUS_MATERIALIEN.waende.color)}
            mat="waende"
            receiveShadow
          />
          <Box
            size={[0.06, WALL_H, sz]}
            position={[-sx / 2 + 0.03, WALL_H / 2 + 0.08, 0]}
            color={hexToNumber(HAUS_MATERIALIEN.waende.color)}
            mat="waende"
          />
          <Box
            size={[sx, 0.025, 0.07]}
            position={[0, WALL_H + 0.075, -sz / 2 + 0.03]}
            color={hexToNumber(HAUS_MATERIALIEN.dach.color)}
            mat="dach"
          />
          {/* Dachkante: kurze, dunkle Dachlinie über der Nordwand. */}
          <Box
            size={[sx + 0.05, 0.045, 0.14]}
            position={[0, WALL_H + 0.11, -sz / 2 + 0.05]}
            color={hexToNumber(HAUS_MATERIALIEN.dach.color)}
            mat="dach"
          />
          {/* Fenster: warmes Glas, das nach draußen leuchtet. */}
          <mesh position={[sx * 0.14, 0.255, -sz / 2 + 0.066]}>
            <boxGeometry args={[Math.min(0.56, sx * 0.36), 0.15, 0.014]} />
            {standardColor("fenster")}
          </mesh>
          {/* Tür mit Messinggriff an der Vorderkante. */}
          <Box
            size={[0.18, 0.28, 0.035]}
            position={[sx / 2 - 0.22, 0.22, sz / 2 - 0.015]}
            color={hexToNumber(HAUS_MATERIALIEN.tueren.color)}
            mat="tueren"
          />
          <mesh position={[sx / 2 - 0.17, 0.22, sz / 2 + 0.008]}>
            <sphereGeometry args={[0.024, 10, 8]} />
            {standardColor("griff")}
          </mesh>
          {/* Treppe im Flur/Treppenhaus. */}
          {room.archetype === "flur" || room.areaId === "treppenhaus"
            ? [0, 1, 2].map((step) => (
                <Box
                  key={`stufe-${step}`}
                  size={[0.3, 0.055, 0.13]}
                  position={[-sx / 2 + 0.3 + step * 0.13, 0.11 + step * 0.075, sz / 2 - 0.3]}
                  color={hexToNumber(HAUS_MATERIALIEN.treppe.color)}
                  mat="treppe"
                />
              ))
            : null}
        </>
      ) : null}
      <RoomFurniture room={room} w={w} d={d} segments={segments} />
      <RoomHaushaltFx room={room} sx={sx} sz={sz} animate={animate} lod={lod} />
      {/* Runde 52: Raumleuchte. Grundlicht bei 0 Aufgaben, warm bei einer,
          hell und warm bei mehreren oder heute fälligen Aufgaben. */}
      <mesh position={[0, WALL_H + 0.22, 0]}>
        <sphereGeometry args={[lod === "low" ? 0.06 : 0.075, lod === "low" ? 8 : 12, lod === "low" ? 6 : 8]} />
        <meshBasicMaterial
          ref={lampMat}
          color={leuchte.farbe}
          transparent
          opacity={0.3 + leuchte.helligkeit * 0.7}
        />
      </mesh>
      {/* Weicher Hof um die Leuchte, ohne zusätzliches Licht in der Szene:
          so bleibt die Framerate am Handy hoch. */}
      <mesh position={[0, WALL_H + 0.22, 0]}>
        <sphereGeometry args={[lod === "low" ? 0.11 : 0.135, lod === "low" ? 8 : 12, lod === "low" ? 6 : 8]} />
        <meshBasicMaterial
          ref={haloMat}
          color={leuchte.farbe}
          transparent
          opacity={0.1 + leuchte.helligkeit * 0.24}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.092, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[sx * 0.86, sz * 0.86]} />
        <meshBasicMaterial
          ref={glowMat}
          color={leuchte.farbe}
          transparent
          opacity={0.03 + leuchte.helligkeit * 0.3}
          depthWrite={false}
        />
      </mesh>
      {/* Offene Aufgaben: schmale, ruhige Messingkante vorn; ohne Pulsieren. */}
      {open ? (
        <mesh position={[0, 0.09, sz / 2 - 0.015]}>
          <boxGeometry args={[sx * 0.84, 0.045, 0.03]} />
          <meshBasicMaterial
            color={C.brass}
            transparent
            opacity={room.tone === "overdue" ? 0.8 : 0.55}
          />
        </mesh>
      ) : null}
      {/* Auswahl: warmes Messingfeld, kräftiger Rahmen und ein weiches Licht. */}
      {selected ? (
        <>
          <mesh position={[0, 0.086, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[sx - 0.05, sz - 0.05]} />
            <meshBasicMaterial color={C.brass} transparent opacity={0.15} depthWrite={false} />
          </mesh>
          <Box
            size={[sx + 0.1, 0.05, 0.06]}
            position={[0, 0.105, -sz / 2 - 0.02]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.55 }}
          />
          <Box
            size={[sx + 0.1, 0.05, 0.06]}
            position={[0, 0.105, sz / 2 + 0.02]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.55 }}
          />
          <Box
            size={[0.06, 0.05, sz + 0.1]}
            position={[-sx / 2 - 0.02, 0.105, 0]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.55 }}
          />
          <Box
            size={[0.06, 0.05, sz + 0.1]}
            position={[sx / 2 + 0.02, 0.105, 0]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.55 }}
          />
          <pointLight position={[0, 1.15, 0]} intensity={0.5} distance={2.6} decay={2} color={C.brass} />
        </>
      ) : null}
      {/* Vordere Kante als dezente Linie bei Räumen ohne offene Arbeit */}
      {!open && !interior ? (
        <Box
          size={[sx * 0.5, 0.02, 0.025]}
          position={[0, 0.085, sz / 2 - 0.012]}
          color={C.baseEdge}
        />
      ) : null}
    </group>
  );
}

/* ---------- Runde 45: Mii-artige Figuren aus einfachen, abgerundeten Formen ---------- */

const FIGUR_FARBEN = {
  haut: palettenMischung(HAUS_PALETTE.licht, HAUS_PALETTE.messing, 0.3),
  haare: palettenMischung(HAUS_PALETTE.grund, HAUS_PALETTE.grau, 0.3),
  detailDunkel: palettenMischung(HAUS_PALETTE.grund, HAUS_PALETTE.grau, 0.38),
};

/**
 * Runde 53: Ruhige Leerlauf-Bewegung der Figuren. Ein gemeinsamer, versetzter
 * 8,4-s-Takt; die Auslenkung bleibt unter 2 % der Körperhöhe. Kein Hüpfen,
 * kein Zappeln; reduced motion setzt alles direkt auf die Ruhelage.
 */
const FIGUR_IDLE = {
  zyklusS: 8.4,
  atemHub: 0.011,
  gewichtHub: 0.01,
  lehneHub: 0.014,
  bobHub: 0.005,
  kopfHub: 0.06,
  kopfNicken: 0.012,
  blinzelnS: 0.16,
} as const;

function FigurMaterial({ color, roughness = 0.78 }: { color: string; roughness?: number }) {
  return <meshStandardMaterial color={hexToNumber(color)} roughness={roughness} metalness={0} />;
}

function FigurMesh({
  figur,
  target,
  animate,
  reaktion,
}: {
  figur: HausFigurDef;
  target: [number, number, number];
  animate: boolean;
  reaktion?: FigurReaktion | null;
}) {
  const root = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const head = useRef<Group>(null);
  const legL = useRef<Group>(null);
  const legR = useRef<Group>(null);
  const eyeL = useRef<Mesh>(null);
  const eyeR = useRef<Mesh>(null);
  const pos = useRef(new Vector3(target[0], 0, target[2]));
  const primed = useRef(false);

  const beine = palettenMischung(figur.color, HAUS_PALETTE.grund, 0.42);
  const detailFarbe = figur.detail === "haarband" ? HAUS_PALETTE.messing : FIGUR_FARBEN.detailDunkel;
  const koerperHoehe = 1.02 * figur.height * 1.18;
  const amplitudePct = +(
    ((FIGUR_IDLE.gewichtHub + FIGUR_IDLE.bobHub) / koerperHoehe) * 100
  ).toFixed(3);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    if (!primed.current) {
      primed.current = true;
      pos.current.set(target[0], 0, target[2]);
    }
    const figurenAus =
      typeof window !== "undefined" &&
      (window as unknown as { __haus3dFigurenAus?: boolean }).__haus3dFigurenAus === true;
    const moving = animate && !figurenAus;
    let walking = false;
    if (animate) {
      const beforeX = pos.current.x;
      const beforeZ = pos.current.z;
      const step = Math.min(delta, 0.1);
      pos.current.x = MathUtils.damp(pos.current.x, target[0], 2.4, step);
      pos.current.z = MathUtils.damp(pos.current.z, target[2], 2.4, step);
      walking = Math.hypot(pos.current.x - beforeX, pos.current.z - beforeZ) > 0.0006;
    } else {
      pos.current.set(target[0], 0, target[2]);
    }
    // Versetzter Takt je Figur: phase 0 / 1,7 / 3,1 s.
    const tt = t + figur.phase;
    const angle = moving ? (tt / FIGUR_IDLE.zyklusS) * Math.PI * 2 : 0;
    const atem = moving ? Math.sin(angle) : 0;
    const gewicht = moving ? Math.sin(angle + 1.1) : 0;
    const bob = moving ? Math.sin(angle + 0.3) : 0;
    const blinzeln =
      moving && tt % FIGUR_IDLE.zyklusS > FIGUR_IDLE.zyklusS - FIGUR_IDLE.blinzelnS
        ? Math.sin(((tt % FIGUR_IDLE.zyklusS - (FIGUR_IDLE.zyklusS - FIGUR_IDLE.blinzelnS)) / FIGUR_IDLE.blinzelnS) * Math.PI)
        : 0;
    const weightX = gewicht * FIGUR_IDLE.gewichtHub;
    const bobY = bob * FIGUR_IDLE.bobHub;
    if (root.current) {
      root.current.position.set(
        pos.current.x + weightX,
        animate && walking ? Math.abs(Math.sin(t * 9 + figur.phase)) * 0.022 : bobY,
        pos.current.z,
      );
    }
    if (torso.current) {
      torso.current.scale.y = 1 + atem * FIGUR_IDLE.atemHub;
      torso.current.rotation.z = gewicht * FIGUR_IDLE.lehneHub;
    }
    // Runde 55: einmalige Reaktion, nur wenn diese Figur gemeint ist und
    // Bewegung erlaubt ist. Reduced motion lässt die Figur exakt still.
    let nicken = 0;
    let kopfReaktion = 0;
    if (animate && reaktion && reaktion.personId === figur.id) {
      const elapsed = performance.now() - reaktion.start;
      if (elapsed >= 0 && elapsed < FIGUR_REAKTION_MS) {
        const p = elapsed / FIGUR_REAKTION_MS;
        const hub = Math.sin(Math.PI * p);
        if (reaktion.art === "erledigt") {
          nicken = hub * FIGUR_NICKEN;
        } else {
          const dx = (reaktion.zielX ?? pos.current.x) - pos.current.x;
          const dz = (reaktion.zielZ ?? pos.current.z) - pos.current.z;
          let ziel = Math.atan2(dx, dz) - Math.PI / 4;
          ziel = Math.atan2(Math.sin(ziel), Math.cos(ziel));
          ziel = Math.max(-FIGUR_KOPF_MAX, Math.min(FIGUR_KOPF_MAX, ziel));
          kopfReaktion = hub * ziel;
        }
      }
    }
    if (head.current) {
      // Leichte Kopfdrehung zur Kamera (isometrische Ansicht von +x/+z).
      head.current.rotation.y =
        Math.PI / 4 + (moving ? Math.sin(angle + 0.5) * FIGUR_IDLE.kopfHub : 0) + kopfReaktion;
      head.current.rotation.x =
        (moving ? Math.sin(angle - 0.4) * FIGUR_IDLE.kopfNicken : 0) + nicken;
    }
    if (eyeL.current) eyeL.current.scale.y = 1 - blinzeln * 0.9;
    if (eyeR.current) eyeR.current.scale.y = 1 - blinzeln * 0.9;
    const swing = animate && walking ? Math.sin(t * 9 + figur.phase) * 0.52 : 0;
    if (legL.current) legL.current.rotation.x = swing;
    if (legR.current) legR.current.rotation.x = -swing;
    if (typeof window !== "undefined") {
      const targetWindow = window as unknown as { __haus3dFiguren?: Record<string, unknown> };
      const registry = (targetWindow.__haus3dFiguren ??= {});
      registry[figur.id] = {
        id: figur.id,
        name: figur.name,
        zyklusS: FIGUR_IDLE.zyklusS,
        phase: figur.phase,
        versatzS: figur.phase,
        versatzProzent: +((figur.phase / FIGUR_IDLE.zyklusS) * 100).toFixed(1),
        amplitudePct,
        koerperHoehe: +koerperHoehe.toFixed(4),
        bewegt: moving,
        reduziert: !animate,
        an: moving,
        x: +(root.current?.position.x ?? pos.current.x).toFixed(5),
        y: +(root.current?.position.y ?? 0).toFixed(5),
        z: +(root.current?.position.z ?? pos.current.z).toFixed(5),
        basisX: +pos.current.x.toFixed(5),
        basisZ: +pos.current.z.toFixed(5),
        atem: +atem.toFixed(4),
        gewicht: +gewicht.toFixed(4),
        blinzeln: +blinzeln.toFixed(4),
        nicken: +nicken.toFixed(4),
        kopfReaktion: +kopfReaktion.toFixed(4),
        reaktionAktiv: nicken !== 0 || kopfReaktion !== 0,
      };
    }
  });

  return (
    <group
      ref={root}
      position={[target[0], 0, target[2]]}
      scale={[figur.build * 1.18, figur.height * 1.18, figur.build * 1.18]}
    >
      {/* Beine: zwei abgerundete Kapseln, schwingen beim Schritt. */}
      <group ref={legL} position={[-0.085, 0.28, 0]}>
        <mesh position={[0, -0.14, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.17, 4, 10]} />
          <FigurMaterial color={beine} />
        </mesh>
      </group>
      <group ref={legR} position={[0.085, 0.28, 0]}>
        <mesh position={[0, -0.14, 0]} castShadow>
          <capsuleGeometry args={[0.058, 0.17, 4, 10]} />
          <FigurMaterial color={beine} />
        </mesh>
      </group>

      {/* Arme: schmale Kapseln seitlich am Oberkörper. */}
      <mesh position={[-0.21, 0.5, 0]} rotation={[0, 0, 0.24]} castShadow>
        <capsuleGeometry args={[0.048, 0.19, 4, 9]} />
        <FigurMaterial color={figur.color} />
      </mesh>
      <mesh position={[0.21, 0.5, 0]} rotation={[0, 0, -0.24]} castShadow>
        <capsuleGeometry args={[0.048, 0.19, 4, 9]} />
        <FigurMaterial color={figur.color} />
      </mesh>

      {/* Oberkörper: runde Mii-Form in der eigenen Personfarbe. */}
      <group ref={torso} position={[0, 0.5, 0]}>
        <mesh scale={[1.05, 1, 0.74]} castShadow>
          <capsuleGeometry args={[0.15, 0.17, 5, 12]} />
          <FigurMaterial color={figur.color} />
        </mesh>
        {/* Gürtel in dunkler Palettenmischung: trennt Oberkörper und Beine. */}
        <mesh position={[0, -0.19, 0]} scale={[1.02, 0.5, 0.72]}>
          <cylinderGeometry args={[0.14, 0.14, 0.05, 14]} />
          <FigurMaterial color={FIGUR_FARBEN.detailDunkel} />
        </mesh>
      </group>

      {/* Hals. */}
      <mesh position={[0, 0.73, 0]}>
        <cylinderGeometry args={[0.055, 0.06, 0.08, 10]} />
        <FigurMaterial color={FIGUR_FARBEN.haut} />
      </mesh>

      {/* Kopf mit Haaransatz, Augen und dem eigenen Detail. */}
      <group ref={head} position={[0, 0.87, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.15, 18, 14]} />
          <FigurMaterial color={FIGUR_FARBEN.haut} roughness={0.7} />
        </mesh>
        <mesh position={[0, 0.075, -0.012]} scale={[1, 0.58, 1.01]}>
          <sphereGeometry args={[0.151, 16, 10]} />
          <FigurMaterial color={FIGUR_FARBEN.haare} roughness={0.85} />
        </mesh>
        <mesh ref={eyeL} position={[-0.052, 0.02, 0.134]}>
          <sphereGeometry args={[0.017, 8, 6]} />
          <FigurMaterial color={FIGUR_FARBEN.detailDunkel} />
        </mesh>
        <mesh ref={eyeR} position={[0.052, 0.02, 0.134]}>
          <sphereGeometry args={[0.017, 8, 6]} />
          <FigurMaterial color={FIGUR_FARBEN.detailDunkel} />
        </mesh>

        {figur.detail === "brille" ? (
          <>
            <mesh position={[-0.052, 0.03, 0.15]}>
              <torusGeometry args={[0.04, 0.008, 6, 14]} />
              <FigurMaterial color={detailFarbe} roughness={0.5} />
            </mesh>
            <mesh position={[0.052, 0.03, 0.15]}>
              <torusGeometry args={[0.04, 0.008, 6, 14]} />
              <FigurMaterial color={detailFarbe} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.03, 0.152]}>
              <boxGeometry args={[0.05, 0.008, 0.008]} />
              <FigurMaterial color={detailFarbe} roughness={0.5} />
            </mesh>
          </>
        ) : null}

        {figur.detail === "haarband" ? (
          <>
            <mesh position={[0, 0.065, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.15, 0.02, 8, 18]} />
              <FigurMaterial color={detailFarbe} roughness={0.45} />
            </mesh>
            <mesh position={[0, 0.085, -0.132]}>
              <sphereGeometry args={[0.062, 12, 10]} />
              <FigurMaterial color={FIGUR_FARBEN.haare} roughness={0.85} />
            </mesh>
          </>
        ) : null}

        {figur.detail === "kopfhoerer" ? (
          <>
            <mesh position={[0, 0.055, 0]}>
              <torusGeometry args={[0.168, 0.024, 8, 20, Math.PI]} />
              <FigurMaterial color={detailFarbe} roughness={0.55} />
            </mesh>
            <mesh position={[-0.168, 0.015, 0]} scale={[0.58, 1, 1]}>
              <sphereGeometry args={[0.058, 12, 10]} />
              <FigurMaterial color={detailFarbe} roughness={0.55} />
            </mesh>
            <mesh position={[0.168, 0.015, 0]} scale={[0.58, 1, 1]}>
              <sphereGeometry args={[0.058, 12, 10]} />
              <FigurMaterial color={detailFarbe} roughness={0.55} />
            </mesh>
          </>
        ) : null}
      </group>
    </group>
  );
}

const HAUS3D_KAMERA = {
  tourDauerS: 12,
  tourAbstand: 1.2,
  tourZoom: 0.055,
} as const;

type LabelMode = "all" | "selected" | "none";

/**
 * Kamera: ruhige orthographische Ansicht. Ohne Auswahl atmet sie minimal,
 * mit Auswahl fährt sie langsam auf den Raum zu (Ziel und Zoom weich genähert).
 */
function CameraRig({
  cols,
  rows,
  floor,
  selectedId,
  animate,
}: {
  cols: number;
  rows: number;
  floor: Haus3dFloor;
  selectedId: string | null;
  animate: boolean;
}) {
  const { camera, size } = useThree();
  const look = useRef(new Vector3(0, 0.3, 0));
  const zoom = useRef(0);
  const primed = useRef(false);
  const goalVec = useRef(new Vector3(0, 0.34, 0));
  const tourWeight = useRef(0);

  const goal = useMemo(() => {
    const width = cols * CELL;
    const depth = rows * CELL;
    const spanX = (width + depth) * 0.72 + 1.6;
    // Breite, kurze Flächen (TV-Bühne) dürfen das Modell größer zeigen;
    // schmale Handyflächen bleiben über spanX begrenzt.
    const spanY = (width + depth) * 0.39 + 1.8;
    const fitZoom = Math.max(20, Math.min(size.width / spanX, size.height / spanY) * 1.1);

    let room: Haus3dRoom | undefined = floor.rooms.find(
      (entry) => entry.placeholderId === selectedId,
    );
    if (!room && selectedId) {
      const device = floor.devices.find((entry) => entry.placeholderId === selectedId);
      if (device) room = floor.rooms.find((entry) => entry.areaId === device.areaId);
    }

    if (!room) {
      return {
        x: 0,
        z: 0,
        zoom: fitZoom,
        selected: false,
        bounds: null as { minX: number; maxX: number; minZ: number; maxZ: number } | null,
      };
    }

    const cx = cols / 2;
    const cz = rows / 2;
    const x = (room.col + room.w / 2 - cx) * CELL;
    const z = (room.row + room.h / 2 - cz) * CELL;
    const rw = room.w * CELL;
    const rd = room.h * CELL;
    const roomFit =
      Math.min(size.width / ((rw + rd) * 0.85 + 2.3), size.height / ((rw + rd) * 0.52 + 2.5)) * 1.06;
    const targetZoom = Math.min(fitZoom * 2.15, Math.max(fitZoom * 1.25, roomFit));
    return {
      x,
      z,
      zoom: targetZoom,
      selected: true,
      bounds: { minX: x - rw / 2, maxX: x + rw / 2, minZ: z - rd / 2, maxZ: z + rd / 2 },
    };
  }, [cols, rows, floor, selectedId, size.width, size.height]);

  /*
   * Runde 51: Pro Stockwerk ein ruhiger Rundgang (12 s, Bahnradius 1,2 m,
   * ein sanfter Zoom). Kein Sinus-Zittern mehr; beim Fokus auf einen Raum
   * blendet die Bahn weich aus und die Kamera bleibt im Raum. Bei reduzierter
   * Bewegung steht alles still und Zielwerte landen sofort.
   */
  useFrame(({ clock }, delta) => {
    const cam = camera as OrthographicCamera;
    const dt = Math.min(delta, 0.1);
    const t = clock.getElapsedTime();
    goalVec.current.set(goal.x, 0.34, goal.z);

    if (!primed.current) {
      primed.current = true;
      look.current.copy(goalVec.current);
      zoom.current = goal.zoom;
      tourWeight.current = animate && !goal.selected ? 1 : 0;
    }

    if (!animate) {
      look.current.copy(goalVec.current);
      zoom.current = goal.zoom;
      tourWeight.current = 0;
    } else {
      const k = 1 - Math.exp(-dt * 2.1);
      look.current.lerp(goalVec.current, k);
      zoom.current = MathUtils.damp(zoom.current, goal.zoom, 1.8, dt);
      tourWeight.current = MathUtils.damp(tourWeight.current, goal.selected ? 0 : 1, 1.8, dt);
    }

    const angle = (t / HAUS3D_KAMERA.tourDauerS) * Math.PI * 2;
    const w = animate ? tourWeight.current : 0;
    const ox = Math.cos(angle) * HAUS3D_KAMERA.tourAbstand * w;
    const oz = Math.sin(angle) * HAUS3D_KAMERA.tourAbstand * w;
    const pulse = 1 + HAUS3D_KAMERA.tourZoom * (0.5 - 0.5 * Math.cos(angle)) * w;
    const actualZoom = zoom.current * pulse;

    cam.position.set(look.current.x + 9 + ox, 9, look.current.z + 9 + oz);
    cam.zoom = actualZoom;
    cam.lookAt(look.current);
    cam.updateProjectionMatrix();

    const bounds = goal.bounds;
    const imRaum =
      goal.selected && bounds
        ? look.current.x >= bounds.minX - 0.001 &&
          look.current.x <= bounds.maxX + 0.001 &&
          look.current.z >= bounds.minZ - 0.001 &&
          look.current.z <= bounds.maxZ + 0.001
        : null;
    if (typeof window !== "undefined") {
      (window as unknown as { __haus3dKamera?: unknown }).__haus3dKamera = {
        floor: floor.floor,
        floorLabel: floor.label,
        selectedId,
        modus: !animate ? "still" : goal.selected ? "fokus" : "fahrt",
        t: +t.toFixed(3),
        x: +cam.position.x.toFixed(4),
        y: +cam.position.y.toFixed(4),
        z: +cam.position.z.toFixed(4),
        lookX: +look.current.x.toFixed(4),
        lookY: +look.current.y.toFixed(4),
        lookZ: +look.current.z.toFixed(4),
        zoom: +actualZoom.toFixed(4),
        zoomZiel: +goal.zoom.toFixed(4),
        orbitX: +ox.toFixed(4),
        orbitZ: +oz.toFixed(4),
        abstand: +Math.hypot(ox, oz).toFixed(4),
        tourDauerS: HAUS3D_KAMERA.tourDauerS,
        tourAbstand: HAUS3D_KAMERA.tourAbstand,
        tourZoom: HAUS3D_KAMERA.tourZoom,
        w: +w.toFixed(4),
        imRaum,
      };
    }
  });

  return null;
}

type LabelPosition = [number, number, number];

/**
 * Projiziert die Raumnamen einmal pro Frame auf Bildschirmpunkte. Die Namen
 * liegen als eigene, ruhige Flächen über der Szene – ohne Portal in den
 * 3D-Baum, damit Etagenwechsel und React sauber aufräumen können.
 */
function LabelProjector({
  positionsRef,
  labelEls,
}: {
  positionsRef: RefObject<LabelPosition[]>;
  labelEls: RefObject<Array<HTMLSpanElement | null>>;
}) {
  const { camera, size } = useThree();
  const vector = useRef(new Vector3());

  useFrame(() => {
    const positions = positionsRef.current ?? [];
    const els = labelEls.current;
    if (!els) return;
    for (let index = 0; index < positions.length; index += 1) {
      const el = els[index];
      if (!el) continue;
      const [x, y, z] = positions[index];
      vector.current.set(x, y, z).project(camera);
      const px = (vector.current.x * 0.5 + 0.5) * size.width;
      const py = (-vector.current.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  });

  return null;
}

function FloorScene({
  floor,
  selectedId,
  onSelect,
  animate,
  lod,
  reaktion,
  tageslicht,
}: {
  floor: Haus3dFloor;
  selectedId: string | null;
  onSelect?: (id: string) => void;
  animate: boolean;
  lod: HausLod;
  reaktion: AktiveReaktion | null;
  /** Welle W4: Tageslicht-Stimmung; ohne Angabe gilt die feste Abendsetzung. */
  tageslicht?: HausTagesLicht | null;
}) {
  const cols = Math.max(1, ...floor.rooms.map((room) => room.col + room.w));
  const rows = Math.max(1, ...floor.rooms.map((room) => room.row + room.h));
  const cx = cols / 2;
  const cz = rows / 2;
  const zielRaum = reaktion ? floor.rooms.find((room) => room.areaId === reaktion.areaId) : undefined;
  const zielX = zielRaum ? (zielRaum.col + zielRaum.w / 2 - cx) * CELL : undefined;
  const zielZ = zielRaum ? (zielRaum.row + zielRaum.h / 2 - cz) * CELL : undefined;

  const selectedRoom = selectedId
    ? floor.rooms.find((room) => room.placeholderId === selectedId) ??
      floor.rooms.find((room) =>
        floor.devices.some((device) => device.placeholderId === selectedId && device.areaId === room.areaId),
      )
    : undefined;

  return (
    <>
      <hemisphereLight
        args={[
          hexToNumber(tageslicht ? tageslicht.hemiSky : HAUS_LICHT.hemi.sky),
          hexToNumber(tageslicht ? tageslicht.hemiGround : HAUS_LICHT.hemi.ground),
          tageslicht ? tageslicht.hemiIntensity : HAUS_LICHT.hemi.intensity,
        ]}
      />
      <ambientLight
        color={hexToNumber(tageslicht ? tageslicht.ambientColor : HAUS_LICHT.ambient.color)}
        intensity={tageslicht ? tageslicht.ambientIntensity : HAUS_LICHT.ambient.intensity}
      />
      <directionalLight
        position={HAUS_LICHT.key.position}
        intensity={tageslicht ? tageslicht.keyIntensity : HAUS_LICHT.key.intensity}
        color={hexToNumber(tageslicht ? tageslicht.keyColor : HAUS_LICHT.key.color)}
        castShadow
        shadow-mapSize-width={HAUS_LICHT.shadow.mapSize}
        shadow-mapSize-height={HAUS_LICHT.shadow.mapSize}
        shadow-radius={HAUS_LICHT.shadow.radius}
        shadow-bias={HAUS_LICHT.shadow.bias}
        shadow-camera-left={-HAUS_LICHT.shadow.extent}
        shadow-camera-right={HAUS_LICHT.shadow.extent}
        shadow-camera-top={HAUS_LICHT.shadow.extent}
        shadow-camera-bottom={-HAUS_LICHT.shadow.extent}
        shadow-camera-near={0.5}
        shadow-camera-far={28}
      />
      <directionalLight
        position={HAUS_LICHT.fill.position}
        intensity={tageslicht ? tageslicht.fillIntensity : HAUS_LICHT.fill.intensity}
        color={hexToNumber(tageslicht ? tageslicht.fillColor : HAUS_LICHT.fill.color)}
      />
      <CameraRig cols={cols} rows={rows} floor={floor} selectedId={selectedId} animate={animate} />
      {/* Grundfläche unter der Ebene */}
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[cols * CELL + 2.6, rows * CELL + 2.6]} />
        <meshStandardMaterial
          color={hexToNumber(HAUS_PALETTE.grund)}
          roughness={0.95}
          metalness={0}
        />
      </mesh>
      {/* Sockel der Ebene mit warmer Messingkante */}
      <Box
        size={[cols * CELL + 0.24, 0.05, rows * CELL + 0.24]}
        position={[0, -0.015, 0]}
        color={C.base}
      />
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cols * CELL, rows * CELL]} />
        <meshBasicMaterial color={C.baseEdge} transparent opacity={0.22} />
      </mesh>

      {floor.rooms.map((room) => {
        const x = (room.col + room.w / 2 - cx) * CELL;
        const z = (room.row + room.h / 2 - cz) * CELL;
        return (
          <group key={room.placeholderId} position={[x, 0, z]}>
            <RoomBlock
              room={room}
              selected={selectedId === room.placeholderId}
              animate={animate}
              lod={lod}
              onSelect={onSelect}
              reaktion={reaktion}
            />
            {floor.devices
              .filter((device) => device.areaId === room.areaId)
              .map((device) => (
                <DeviceMesh
                  key={device.placeholderId}
                  device={device}
                  room={{ ...room, col: 0, row: 0 }}
                  selected={selectedId === device.placeholderId}
                  animate={animate}
                  lod={lod}
                  onSelect={onSelect}
                />
              ))}
          </group>
        );
      })}

      {/* Runde 45: die drei Haushaltsmitglieder, je mit eigener Farbe und Detail. */}
      {HAUS_FIGUREN.map((figur, index) => {
        const home =
          floor.rooms.find((room) => room.areaId === figur.rooms[floor.floor]) ?? floor.rooms[0];
        const room = selectedRoom ?? home;
        if (!room) return null;
        // Im gewählten Raum stehen die drei an den Rändern, damit das
        // Raumschild in der Mitte keinen verdecken kann.
        const spots: Array<[number, number]> = [
          [0.22, 0.72],
          [0.5, 0.24],
          [0.8, 0.72],
        ];
        const [su, sv] = spots[index % spots.length];
        const u = selectedRoom ? su : figur.u;
        const v = selectedRoom ? sv : figur.v;
        const x = (room.col + room.w * u - cx) * CELL;
        const z = (room.row + room.h * v - cz) * CELL;
        return (
          <FigurMesh
            key={figur.id}
            figur={figur}
            target={[x, 0, z]}
            animate={animate}
            reaktion={reaktion ? { ...reaktion, zielX, zielZ } : null}
          />
        );
      })}
    </>
  );
}

export interface HausSceneProps {
  floor: Haus3dFloor;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** false bei reduzierter Bewegung: das Modell steht still. */
  animate?: boolean;
  dpr?: number | [number, number];
  antialias?: boolean;
  /** Beschriftung: alle Räume (Handy), nur die Auswahl (TV) oder keine. */
  labels?: LabelMode;
  /** Detailstufe: kleine Geräte zeichnen weniger Segmente. */
  lod?: HausLod;
  /** Meldet, sobald die Szene gezeichnet und benutzbar ist. */
  onReady?: () => void;
  /** Welle W4: Tageslicht-Stimmung am TV-Haus. */
  tageslicht?: HausTagesLicht | null;
}

export default function HausScene({
  floor,
  selectedId = null,
  onSelect,
  animate = true,
  dpr = [1, 1.2],
  antialias = false,
  labels = "all",
  lod = "low",
  onReady,
  tageslicht = null,
}: HausSceneProps) {
  const labelData = useMemo(() => {
    if (labels === "none") return [];
    const cols = Math.max(1, ...floor.rooms.map((room) => room.col + room.w));
    const rows = Math.max(1, ...floor.rooms.map((room) => room.row + room.h));
    const cx = cols / 2;
    const cz = rows / 2;
    return floor.rooms
      .filter((room) => labels === "all" || room.placeholderId === selectedId)
      .map((room) => ({
        id: room.placeholderId,
        short: room.short,
        selected: room.placeholderId === selectedId,
        position: [
          (room.col + room.w / 2 - cx) * CELL,
          WALL_H + 0.78,
          (room.row + room.h / 2 - cz) * CELL,
        ] as LabelPosition,
      }));
  }, [floor.rooms, labels, selectedId]);

  const labelPositions = useRef<LabelPosition[]>([]);
  labelPositions.current = labelData.map((entry) => entry.position);
  const labelEls = useRef<Array<HTMLSpanElement | null>>([]);

  // Runde 55: Reaktion nur einmal annehmen, für die aktuelle Ebene vormerken
  // und nach 600 ms wieder vollständig auf den Ausgangszustand zurückfallen.
  const [reaktion, setReaktion] = useState<AktiveReaktion | null>(null);
  const gesehen = useRef<Set<string>>(new Set());
  const seq = useRef(0);

  useEffect(() => {
    const uebernehmen = (meldung: HausReaktion): boolean => {
      if (gesehen.current.has(meldung.id)) return false;
      if (!floor.rooms.some((room) => room.areaId === meldung.areaId)) return false;
      gesehen.current.add(meldung.id);
      verbraucheHausReaktion(meldung.id);
      seq.current += 1;
      const start = performance.now();
      setReaktion({
        seq: seq.current,
        id: meldung.id,
        art: meldung.art,
        areaId: meldung.areaId,
        personId: meldung.personId,
        start,
      });
      if (typeof window !== "undefined") {
        (window as unknown as { __haus3dReaktion?: Record<string, unknown> }).__haus3dReaktion = {
          id: meldung.id,
          art: meldung.art,
          areaId: meldung.areaId,
          personId: meldung.personId,
          start: +start.toFixed(2),
          dauerMs: REAKTION_DAUER_MS,
          status: "laeuft",
          reduziert: !animate,
          anzahl: seq.current,
        };
      }
      return true;
    };

    for (const meldung of offeneHausReaktionen()) uebernehmen(meldung);

    const onReaktion = (event: Event) => {
      const meldung = (event as CustomEvent<HausReaktion>).detail;
      if (meldung && typeof meldung.id === "string") uebernehmen(meldung);
    };
    window.addEventListener(REAKTION_EVENT, onReaktion);
    return () => window.removeEventListener(REAKTION_EVENT, onReaktion);
  }, [floor, animate]);

  useEffect(() => {
    if (!reaktion) return;
    const rest = Math.max(0, REAKTION_DAUER_MS + 60 - (performance.now() - reaktion.start));
    const timer = window.setTimeout(() => {
      setReaktion((current) => (current && current.seq === reaktion.seq ? null : current));
      if (typeof window !== "undefined") {
        const debug = (window as unknown as { __haus3dReaktion?: Record<string, unknown> }).__haus3dReaktion;
        if (debug && debug.id === reaktion.id) {
          debug.status = "fertig";
          debug.abgeschlossen = true;
          debug.ende = +performance.now().toFixed(2);
        }
      }
    }, rest + 10);
    return () => window.clearTimeout(timer);
  }, [reaktion]);

  useEffect(() => {
    if (!onReady) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => onReady());
    });
    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
    };
  }, [onReady]);

  return (
    <div
      className="h3d-canvas-wrap"
      data-haus-licht={HAUS_LICHT.id}
      data-haus-licht-werte={lichtSignatur()}
      data-haus-tageslicht={tageslicht ? tageslicht.phase : ""}
      data-haus-materialien={HAUS_BAUTEILE.join(",")}
      data-haus-material-werte={materialienSignatur()}
      data-haus-figuren={figurenSignatur()}
      data-haus-bewegung={animate ? "an" : "aus"}
    >
      <Canvas
        shadows
        orthographic
        camera={{ position: [9, 9, 9], zoom: 60, near: 0.1, far: 80 }}
        dpr={dpr}
        gl={{ antialias, alpha: true, powerPreference: "low-power" }}
        onCreated={({ gl }) => {
          gl.setClearColor(hexToNumber(HAUS_PALETTE.grund), 0);
        }}
        style={{ width: "100%", height: "100%" }}
      >
        <FloorScene
          floor={floor}
          selectedId={selectedId}
          onSelect={onSelect}
          animate={animate}
          lod={lod}
          reaktion={reaktion}
          tageslicht={tageslicht}
        />
        <LabelProjector positionsRef={labelPositions} labelEls={labelEls} />
      </Canvas>
      <div className="h3d-labels">
        {labelData.map((label, index) => (
          <span
            key={label.id}
            ref={(el) => {
              labelEls.current[index] = el;
            }}
            className={label.selected ? "h3d-roomlabel is-selected" : "h3d-roomlabel"}
            data-room-label={label.id}
          >
            {label.short}
          </span>
        ))}
      </div>
    </div>
  );
}
