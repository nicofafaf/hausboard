"use client";

/**
 * Das Haus als kleines 3D-Modell: eine Ebene zugleich, alle Räume als offene
 * Baukörper, Geräte als eigene Platzhalter. Alles ist hier aus Grundkörpern
 * gebaut (keine GLB- oder Bilddateien) und lässt sich später über die feste
 * Kennung (`room.*` / `dev.*`) gegen ein echtes Modell tauschen.
 *
 * Ruhig animiert: das warme Licht atmet langsam (6 s), Statuszeichen atmen im
 * selben Takt, der Fernseher leuchtet nur, wenn er läuft. Keine Dauerrotation,
 * keine Schatten, wenig Dreiecke – damit es auch am Handy flüssig bleibt.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Haus3dDevice, Haus3dFloor, Haus3dRoom } from "@/lib/haus3d/model";

const CELL = 1.55;
const GAP = 0.1;
const WALL_H = 0.36;

const C = {
  base: 0x161b21,
  baseEdge: 0x2a3038,
  ground: 0x0d1014,
  wall: 0x333b45,
  wallTop: 0x414a55,
  wood: 0x7d6142,
  woodDark: 0x5a4630,
  linen: 0xc9c2b5,
  white: 0xb9b7b1,
  stone: 0x4c545e,
  stoneDark: 0x2f363f,
  dark: 0x20262e,
  brass: 0xc9a227,
  warm: 0xf2efe9,
  green: 0x4d6652,
  greenDeep: 0x3a4e3f,
  water: 0x3b515c,
  screenOff: 0x0f1318,
} as const;

const FLOOR_TINT: Record<string, number> = {
  kueche: 0x54483a,
  wohnen: 0x4c443c,
  schlafen: 0x3f4551,
  bad: 0x3e4a52,
  flur: 0x353c46,
  nebenraum: 0x3c444f,
  aussen: 0x36493c,
};

function lambert(color: number, options: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number } = {}) {
  // Lambert statt PBR: deutlich günstiger zu rechnen (auch ohne GPU) und für
  // das matte Architekturmodell völlig ausreichend.
  void options.rough;
  void options.metal;
  return (
    <meshLambertMaterial
      color={color}
      emissive={options.emissive ?? 0x000000}
      emissiveIntensity={options.emissiveIntensity ?? 0}
    />
  );
}

function Box({
  size,
  position,
  color,
  rotation,
  options,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: number;
  rotation?: [number, number, number];
  options?: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number };
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={size} />
      {lambert(color, options)}
    </mesh>
  );
}

function Cylinder({
  radius,
  height,
  position,
  color,
  segments = 16,
  rotation,
  options,
}: {
  radius: number;
  height: number;
  position: [number, number, number];
  color: number;
  segments?: number;
  rotation?: [number, number, number];
  options?: { rough?: number; metal?: number; emissive?: number; emissiveIntensity?: number };
}) {
  return (
    <mesh position={position} rotation={rotation}>
      <cylinderGeometry args={[radius, radius, height, segments]} />
      {lambert(color, options)}
    </mesh>
  );
}

/** Einfache Möbel je Raumtyp – nur so viel, dass der Raum lesbar ist. */
function RoomFurniture({ room, w, d }: { room: Haus3dRoom; w: number; d: number }) {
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
          <Box size={[sx * 0.3, 0.03, sz * 0.34]} position={[0, 0.07, 0]} color={C.stoneDark} options={{ rough: 0.95 }} />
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
          <Cylinder radius={0.07} height={0.06} position={[sx * 0.22, 0.3, -sz * 0.28]} color={C.white} />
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
          <Cylinder radius={0.14} height={0.035} position={[-sx * 0.22, 0.27, 0]} color={C.woodDark} />
          <Cylinder radius={0.03} height={0.16} position={[-sx * 0.22, 0.18, 0]} color={C.woodDark} />
          <Box size={[0.12, 0.14, 0.12]} position={[-sx * 0.36, 0.14, sz * 0.24]} color={C.green} />
          <Box size={[0.12, 0.18, 0.12]} position={[sx * 0.12, 0.16, -sz * 0.26]} color={C.greenDeep} />
          <Cylinder radius={0.07} height={0.3} position={[sx * 0.34, 0.22, sz * 0.22]} color={C.greenDeep} />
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
  onSelect,
}: {
  device: Haus3dDevice;
  room: Haus3dRoom;
  selected: boolean;
  animate: boolean;
  onSelect?: (id: string) => void;
}) {
  // Lokale Lage im Raum: u/v von links oben nach rechts unten.
  const x = (device.u - 0.5) * (room.w * CELL - 0.6);
  const z = (device.v - 0.5) * (room.h * CELL - 0.6);
  const phase = (device.id.charCodeAt(0) % 7) * 0.37;

  const lightMat = useRef<THREE.MeshLambertMaterial>(null);
  const ringMat = useRef<THREE.MeshBasicMaterial>(null);
  const screenMat = useRef<THREE.MeshLambertMaterial>(null);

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
            />
            <Cylinder
              radius={0.085}
              height={0.032}
              position={[0, 0.24, 0.202]}
              rotation={[Math.PI / 2, 0, 0]}
              color={C.water}
            />
            <Box size={[0.3, 0.05, 0.02]} position={[0, 0.42, 0.196]} color={C.stoneDark} />
          </>
        );
      case "herd":
        return (
          <>
            <Box size={[0.52, 0.34, 0.36]} position={[0, 0.19, 0]} color={C.stoneDark} />
            <Box size={[0.52, 0.04, 0.38]} position={[0, 0.38, 0]} color={C.stone} />
            <Cylinder radius={0.052} height={0.016} position={[-0.13, 0.406, -0.07]} color={C.dark} />
            <Cylinder radius={0.052} height={0.016} position={[0.13, 0.406, -0.07]} color={C.dark} />
            <Cylinder radius={0.046} height={0.016} position={[-0.13, 0.406, 0.09]} color={C.dark} />
            <Cylinder radius={0.046} height={0.016} position={[0.13, 0.406, 0.09]} color={C.dark} />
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
              <meshLambertMaterial
                ref={screenMat}
                color={status.kind === "tv" && status.on ? 0xd9d2c4 : C.screenOff}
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
            <Cylinder radius={0.05} height={0.28} position={[0.2, 0.17, -0.14]} color={C.stone} />
          </>
        );
      case "terrasse":
        return (
          <>
            <Cylinder radius={0.17} height={0.035} position={[0, 0.26, 0]} color={C.wood} />
            <Cylinder radius={0.03} height={0.18} position={[0, 0.16, 0]} color={C.woodDark} />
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
          <sphereGeometry args={[0.032, 12, 10]} />
          <meshLambertMaterial
            ref={lightMat}
            color={active ? C.brass : C.stone}
            emissive={active ? C.brass : 0x000000}
            emissiveIntensity={active ? 0.8 : 0.05}
          />
        </mesh>
      ) : null}
      {/* Auswahlring am Boden, nur sichtbar, wenn das Gerät gewählt ist. */}
      <mesh position={[0, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.3, 0.35, 32]} />
        <meshBasicMaterial ref={ringMat} color={C.brass} transparent opacity={selected ? 0.7 : 0} />
      </mesh>
    </group>
  );
}

function RoomBlock({
  room,
  selected,
  animate,
  onSelect,
}: {
  room: Haus3dRoom;
  selected: boolean;
  animate: boolean;
  onSelect?: (id: string) => void;
}) {
  const w = room.w * CELL;
  const d = room.h * CELL;
  const sx = w - GAP;
  const sz = d - GAP;
  const markMat = useRef<THREE.MeshBasicMaterial>(null);
  const interior = room.archetype === "aussen";
  const open = room.tasksVisible && (room.openCount ?? 0) > 0;

  useFrame(({ clock }) => {
    if (!animate) return;
    const t = clock.getElapsedTime();
    const wave = 0.5 + 0.5 * Math.sin(t * ((Math.PI * 2) / 6) + 1.1);
    if (markMat.current && open) {
      markMat.current.opacity = (room.tone === "overdue" ? 0.75 : 0.42) + wave * 0.16;
    }
  });

  return (
    <group
      position={[0, 0, 0]}
      onClick={(event) => {
        event.stopPropagation();
        onSelect?.(room.placeholderId);
      }}
    >
      {/* Bodenplatte des Raums */}
      <Box
        size={[sx, 0.08, sz]}
        position={[0, 0.04, 0]}
        color={FLOOR_TINT[room.archetype] ?? 0x3c444f}
        options={{ rough: 0.9 }}
      />
      {/* Rückwände: Nord und West, niedrig geschnitten wie ein Architekturmodell */}
      {!interior ? (
        <>
          <Box
            size={[sx, WALL_H, 0.06]}
            position={[0, WALL_H / 2 + 0.08, -sz / 2 + 0.03]}
            color={C.wall}
          />
          <Box
            size={[0.06, WALL_H, sz]}
            position={[-sx / 2 + 0.03, WALL_H / 2 + 0.08, 0]}
            color={C.wall}
          />
          <Box
            size={[sx, 0.025, 0.07]}
            position={[0, WALL_H + 0.075, -sz / 2 + 0.03]}
            color={C.wallTop}
          />
        </>
      ) : null}
      <RoomFurniture room={room} w={w} d={d} />
      {/* Offene Aufgaben: schmale Messingkante vorn; überfällig etwas heller. */}
      {open ? (
        <mesh position={[0, 0.09, sz / 2 - 0.015]}>
          <boxGeometry args={[sx * 0.84, 0.045, 0.03]} />
          <meshBasicMaterial
            ref={markMat}
            color={C.brass}
            transparent
            opacity={room.tone === "overdue" ? 0.85 : 0.5}
          />
        </mesh>
      ) : null}
      {/* Auswahlrahmen um den Raum */}
      {selected ? (
        <>
          <Box
            size={[sx + 0.08, 0.035, 0.045]}
            position={[0, 0.095, -sz / 2 - 0.02]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.6, rough: 0.45, metal: 0.4 }}
          />
          <Box
            size={[sx + 0.08, 0.035, 0.045]}
            position={[0, 0.095, sz / 2 + 0.02]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.6, rough: 0.45, metal: 0.4 }}
          />
          <Box
            size={[0.045, 0.035, sz + 0.08]}
            position={[-sx / 2 - 0.02, 0.095, 0]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.6, rough: 0.45, metal: 0.4 }}
          />
          <Box
            size={[0.045, 0.035, sz + 0.08]}
            position={[sx / 2 + 0.02, 0.095, 0]}
            color={C.brass}
            options={{ emissive: C.brass, emissiveIntensity: 0.6, rough: 0.45, metal: 0.4 }}
          />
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

function FitCamera({ cols, rows }: { cols: number; rows: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.OrthographicCamera;
    const width = cols * CELL;
    const depth = rows * CELL;
    const spanX = (width + depth) * 0.72 + 1.4;
    const spanY = (width + depth) * 0.44 + 2.1;
    cam.position.set(9, 9, 9);
    cam.lookAt(0, 0.28, 0);
    cam.zoom = Math.max(20, Math.min(size.width / spanX, size.height / spanY) * 1.1);
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height, cols, rows]);
  return null;
}

function FloorScene({
  floor,
  selectedId,
  onSelect,
  animate,
}: {
  floor: Haus3dFloor;
  selectedId: string | null;
  onSelect?: (id: string) => void;
  animate: boolean;
}) {
  const sun = useRef<THREE.DirectionalLight>(null);

  const cols = Math.max(1, ...floor.rooms.map((room) => room.col + room.w));
  const rows = Math.max(1, ...floor.rooms.map((room) => room.row + room.h));
  const cx = cols / 2;
  const cz = rows / 2;

  useFrame(({ clock }) => {
    if (!animate || !sun.current) return;
    const t = clock.getElapsedTime();
    // Das warme Licht atmet langsam (6 s): nur die Schräge leicht heller/dunkler.
    sun.current.intensity = 1.32 + Math.sin(t * ((Math.PI * 2) / 6)) * 0.2;
  });

  return (
    <>
      <ambientLight intensity={0.86} color={C.warm} />
      <directionalLight ref={sun} position={[5, 8, 4]} intensity={1.32} color={C.warm} />
      <FitCamera cols={cols} rows={rows} />
      {/* Grundfläche unter der Ebene */}
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cols * CELL + 2.4, rows * CELL + 2.4]} />
        <meshLambertMaterial color={C.ground} />
      </mesh>
      {/* Sockel der Ebene */}
      <Box
        size={[cols * CELL + 0.24, 0.05, rows * CELL + 0.24]}
        position={[0, -0.015, 0]}
        color={C.base}
        options={{ rough: 0.95 }}
      />
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[cols * CELL, rows * CELL]} />
        <meshBasicMaterial color={C.baseEdge} transparent opacity={0.18} />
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
              onSelect={onSelect}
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
                  onSelect={onSelect}
                />
              ))}
          </group>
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
}

export default function HausScene({
  floor,
  selectedId = null,
  onSelect,
  animate = true,
  dpr = [1, 1.4],
  antialias = false,
}: HausSceneProps) {
  return (
    <Canvas
      orthographic
      camera={{ position: [9, 9, 9], zoom: 60, near: 0.1, far: 60 }}
      dpr={dpr}
      gl={{ antialias, alpha: true, powerPreference: "low-power" }}
      onCreated={({ gl }) => {
        gl.setClearColor(0x000000, 0);
      }}
      style={{ width: "100%", height: "100%" }}
    >
      <FloorScene floor={floor} selectedId={selectedId} onSelect={onSelect} animate={animate} />
    </Canvas>
  );
}
