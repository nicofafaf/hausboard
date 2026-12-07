"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RANK_SHORT, SUIT_GLYPH, isRed } from "@/lib/cards/deck";
import type { Card } from "@/lib/cards/deck";
import type { TableView } from "@/lib/cards/table";

const FELT = "#21382c";
const RAIL = "#b08d3a";
const CARD_W = 0.36;
const CARD_H = 0.5;
const SEAT_RADIUS = 1.55;

/** Vorderseite als Bild: weiße Karte mit Farbe, Bild und deutschem Namen. */
function frontTexture(card: Card): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 358;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const red = isRed(card);
    ctx.fillStyle = "#f5f1e6";
    ctx.fillRect(0, 0, 256, 358);
    ctx.strokeStyle = "#d8d2c2";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 250, 352);

    ctx.fillStyle = red ? "#a8272b" : "#191c20";
    ctx.textAlign = "left";
    ctx.font = "bold 54px Inter, sans-serif";
    ctx.fillText(RANK_SHORT[card.rank], 18, 62);
    ctx.font = "44px serif";
    ctx.fillText(SUIT_GLYPH[card.suit], 20, 108);

    ctx.textAlign = "center";
    ctx.font = "120px serif";
    ctx.fillText(SUIT_GLYPH[card.suit], 128, 240);

    ctx.fillStyle = red ? "#7d2023" : "#3a4048";
    ctx.font = "600 26px Inter, sans-serif";
    ctx.fillText(`${card.suit === "herz" ? "Herz" : card.suit === "karo" ? "Karo" : card.suit === "pik" ? "Pik" : "Kreuz"}`, 128, 316);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Rückseite: dunkles Muster mit Messing-Raute. */
function backTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 358;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#2b3541";
    ctx.fillRect(0, 0, 256, 358);
    ctx.strokeStyle = "#a88b45";
    ctx.lineWidth = 3;
    for (let x = -358; x < 256; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 358, 358);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + 358, 0);
      ctx.lineTo(x, 358);
      ctx.stroke();
    }
    ctx.strokeStyle = "#d8b45c";
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 236, 338);
    ctx.beginPath();
    ctx.arc(128, 179, 44, 0, Math.PI * 2);
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function useTextures(cards: Card[]) {
  const fronts = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    for (const card of cards) map.set(card.id, frontTexture(card));
    return map;
  }, [cards]);

  const back = useMemo(() => backTexture(), []);

  useEffect(() => {
    return () => {
      fronts.forEach((texture) => texture.dispose());
      back.dispose();
    };
  }, [fronts, back]);

  return { fronts, back };
}

function CardTile({
  card,
  faceUp,
  texture,
  back,
  position,
  rotation = 0,
}: {
  card?: Card;
  faceUp: boolean;
  texture: THREE.Texture;
  back: THREE.Texture;
  position: [number, number, number];
  rotation?: number;
}) {
  const map = faceUp && card ? texture : back;
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, rotation]} castShadow receiveShadow>
      <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
      <meshStandardMaterial attach="material-0" color="#e9e4d6" roughness={0.8} />
      <meshStandardMaterial attach="material-1" color="#e9e4d6" roughness={0.8} />
      <meshStandardMaterial attach="material-2" map={map} roughness={0.7} />
      <meshStandardMaterial attach="material-3" color="#0f1318" roughness={0.9} />
      <meshStandardMaterial attach="material-4" color="#e9e4d6" roughness={0.8} />
      <meshStandardMaterial attach="material-5" color="#e9e4d6" roughness={0.8} />
    </mesh>
  );
}

/** Austeilen als Bewegung: von der Mitte zum Platz, mit Drehung und Aufsetzer. */
function FlyingCard({
  to,
  back,
  delay,
  onDone,
}: {
  to: THREE.Vector3;
  back: THREE.Texture;
  delay: number;
  onDone: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const elapsed = useRef(-delay);

  useFrame((_, delta) => {
    elapsed.current += delta;
    if (!ref.current) return;
    if (elapsed.current < 0) {
      ref.current.position.set(0, 0.9, 0);
      ref.current.visible = false;
      return;
    }
    ref.current.visible = true;
    const t = Math.min(1, elapsed.current / 0.75);
    const eased = 1 - Math.pow(1 - t, 3);
    ref.current.position.set(to.x * eased, 0.9 - eased * 0.88 + Math.sin(t * Math.PI) * 0.22, to.z * eased);
    ref.current.rotation.z = (1 - eased) * Math.PI * 2;
    ref.current.rotation.x = -Math.PI / 2 + (1 - eased) * 0.6;
    if (t >= 1) onDone();
  });

  return (
    <group ref={ref}>
      <mesh castShadow>
        <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
        <meshStandardMaterial color="#141a20" roughness={0.85} map={back} />
      </mesh>
    </group>
  );
}

function seatAngle(index: number, total: number): number {
  // Platz 0 sitzt unten (zur Kamera), dann im Uhrzeigersinn.
  return Math.PI / 2 + (index / Math.max(total, 1)) * Math.PI * 2;
}

function seatPosition(index: number, total: number): THREE.Vector3 {
  const angle = seatAngle(index, total);
  return new THREE.Vector3(Math.cos(angle) * SEAT_RADIUS, 0.02, Math.sin(angle) * SEAT_RADIUS);
}

function Tabletop({ seats }: { seats: number }) {
  return (
    <group>
      <mesh position={[0, -0.07, 0]} receiveShadow>
        <cylinderGeometry args={[2.5, 2.5, 0.14, 64]} />
        <meshStandardMaterial color={FELT} roughness={0.92} metalness={0.03} />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[2.5, 0.045, 16, 96]} />
        <meshStandardMaterial color={RAIL} roughness={0.35} metalness={0.75} />
      </mesh>
      {Array.from({ length: seats }, (_, index) => {
        const spot = seatPosition(index, seats);
        return (
          <mesh key={index} position={[spot.x, 0.012, spot.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.34, 40]} />
            <meshStandardMaterial color="#0f1b15" roughness={0.95} transparent opacity={0.85} />
          </mesh>
        );
      })}
    </group>
  );
}

function Scene({ view, deals }: { view: TableView; deals: number[] }) {
  const cards = useMemo(() => view.open, [view.open]);
  const { fronts, back } = useTextures(cards);
  const fallbackFront = useMemo(() => frontTexture({ id: "joker", suit: "pik", rank: "ass" }), []);
  const seats = Math.max(view.seats.length, 1);
  const active = Math.max(0, view.seats.findIndex((seat) => seat.active));
  const activeSpot = seatPosition(active, seats);

  const [flights, setFlights] = useState<{ id: number; to: THREE.Vector3 }[]>([]);
  const previous = useRef<number[] | null>(null);

  useEffect(() => {
    const counts = deals;
    if (previous.current === null) {
      previous.current = counts;
      return;
    }
    const grown: { id: number; to: THREE.Vector3; delay: number }[] = [];
    counts.forEach((count, index) => {
      const before = previous.current?.[index] ?? 0;
      if (count > before) {
        grown.push({ id: index * 10 + count, to: seatPosition(index, seats), delay: 0 });
      }
    });
    previous.current = counts;
    if (grown.length === 0) return;
    setFlights((current) => [
      ...current,
      ...grown.map((entry, order) => ({
        id: entry.id + order,
        to: entry.to,
      })),
    ]);
  }, [deals, seats]);

  return (
    <>
      <color attach="background" args={["#0b0d10"]} />
      <ambientLight intensity={0.75} color="#f2efe9" />
      <directionalLight position={[2.6, 5, 2.4]} intensity={2.1} color="#ffe9c8" castShadow />
      <directionalLight position={[-3, 2.4, -2]} intensity={0.35} color="#c9a227" />
      {/* Lichtkegel über dem aktiven Platz: sichtbarer Kegel plus Licht. */}
      <spotLight
        position={[activeSpot.x, 3.6, activeSpot.z]}
        angle={0.5}
        penumbra={0.65}
        intensity={45}
        color="#ffe3b0"
        distance={9}
        castShadow
      />
      <mesh position={[activeSpot.x, 1.65, activeSpot.z]}>
        <coneGeometry args={[0.62, 2.6, 36, 1, true]} />
        <meshBasicMaterial color="#ffe3b0" transparent opacity={0.08} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[activeSpot.x, 0.02, activeSpot.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.44, 0.52, 48]} />
        <meshBasicMaterial color="#e8c873" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>

      <Tabletop seats={seats} />

      {/* Stapel in der Mitte: je fünf Karten ein Rücken. */}
      <group position={[-0.62, 0, 0]}>
        {Array.from({ length: Math.min(10, Math.max(1, Math.ceil(view.deckCount / 5))) }, (_, index) => (
          <mesh key={index} position={[0, 0.006 + index * 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
            <meshStandardMaterial map={back} roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Ablage: die letzte Karte des Ablagestapels bleibt sichtbar. */}
      {view.discardTop ? (
        <CardTile
          card={view.discardTop}
          faceUp
          texture={fronts.get(view.discardTop.id) ?? fallbackFront}
          back={back}
          position={[0.66, 0.008, 0.42]}
          rotation={0.12}
        />
      ) : null}

      {/* Offene Karten in einer Reihe. */}
      {view.open.slice(-4).map((card, index) => (
        <CardTile
          key={card.id}
          card={card}
          faceUp
          texture={fronts.get(card.id) ?? fallbackFront}
          back={back}
          position={[(index - (Math.min(view.open.length, 4) - 1) / 2) * 0.36, 0.05 + index * 0.004, -0.35]}
          rotation={(index - 1.5) * 0.04}
        />
      ))}

      {/* Handkarten je Platz: gestapelte Rücken, nur die Anzahl ist öffentlich. */}
      {view.seats.map((seat, index) => {
        const spot = seatPosition(index, seats);
        return (
          <group key={seat.id} position={[spot.x * 0.86, 0, spot.z * 0.86]}>
            {Array.from({ length: Math.min(seat.handCount, 6) }, (_, card) => (
              <mesh
                key={card}
                position={[(card - 2) * 0.055, 0.01 + card * 0.008, (card - 2) * 0.03]}
                rotation={[-Math.PI / 2, 0, (card - 2) * 0.06]}
              >
                <boxGeometry args={[CARD_W, 0.006, CARD_H]} />
                <meshStandardMaterial map={back} roughness={0.85} />
              </mesh>
            ))}
          </group>
        );
      })}

      {flights.map((flight) => (
        <FlyingCard
          key={flight.id}
          to={flight.to}
          back={back}
          delay={0}
          onDone={() => setFlights((current) => current.filter((entry) => entry.id !== flight.id))}
        />
      ))}
    </>
  );
}

export default function CardTable({ view }: { view: TableView }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      camera={{ position: [0, 5.6, 5.4], fov: 40 }}
      gl={{ antialias: true, powerPreference: "low-power" }}
      onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      style={{ width: "100%", height: "100%" }}
    >
      <Scene view={view} deals={view.seats.map((seat) => seat.handCount)} />
    </Canvas>
  );
}
