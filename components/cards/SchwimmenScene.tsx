"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Card } from "@/lib/cards/deck";
import type { SchwimmenView } from "@/lib/cards/schwimmen";
import { CARD_H, CARD_W, backTexture, frontTexture } from "./cardTextures";
import { DEFAULT_BOUNDS, DrawnTable, PokerTableModel, TableBoundary } from "./PokerTableModel";
import type { TableBounds } from "./PokerTableModel";

/** Plätze liegen auf einer Ellipse innerhalb des Filzes – nicht auf der Bande. */
function seatPosition(index: number, total: number, bounds: TableBounds): THREE.Vector3 {
  const angle = Math.PI / 2 + (index / Math.max(total, 1)) * Math.PI * 2;
  return new THREE.Vector3(
    Math.cos(angle) * bounds.halfWidth * 0.62,
    0,
    Math.sin(angle) * bounds.halfDepth * 0.56,
  );
}

function CardFace({
  card,
  front,
  position,
  rotation = 0,
}: {
  card: Card;
  front: THREE.Texture;
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]} castShadow receiveShadow>
      <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
      <meshStandardMaterial attach="material-0" color="#e9e4d6" roughness={0.8} />
      <meshStandardMaterial attach="material-1" color="#e9e4d6" roughness={0.8} />
      <meshStandardMaterial attach="material-2" map={front} roughness={0.65} />
      <meshStandardMaterial attach="material-3" color="#0f1318" roughness={0.9} />
      <meshStandardMaterial attach="material-4" color="#e9e4d6" roughness={0.8} />
      <meshStandardMaterial attach="material-5" color="#e9e4d6" roughness={0.8} />
    </mesh>
  );
}

function CardBack({
  back,
  position,
  rotation = 0,
}: {
  back: THREE.Texture;
  position: [number, number, number];
  rotation?: number;
}) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
      <meshStandardMaterial map={back} roughness={0.85} />
    </mesh>
  );
}

/** Austeilen: die Karte fliegt aus der Mitte, dreht sich und setzt auf. */
function DealCard({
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
      ref.current.visible = false;
      return;
    }
    ref.current.visible = true;
    const t = Math.min(1, elapsed.current / 0.7);
    const eased = 1 - Math.pow(1 - t, 3);
    ref.current.position.set(to.x * eased, 0.95 - eased * 0.93 + Math.sin(t * Math.PI) * 0.2, to.z * eased);
    ref.current.rotation.z = (1 - eased) * Math.PI * 2;
    ref.current.rotation.x = -Math.PI / 2 + (1 - eased) * 0.55;
    if (t >= 1) onDone();
  });

  return (
    <group ref={ref}>
      <mesh>
        <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
        <meshStandardMaterial map={back} roughness={0.85} />
      </mesh>
    </group>
  );
}

function Scene({ view, dim }: { view: SchwimmenView; dim: boolean }) {
  const back = useMemo(() => backTexture(), []);
  const fronts = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    const seen = new Set<string>();
    for (const row of view.reveal ?? []) {
      for (const card of row.cards) {
        if (seen.has(card.id)) continue;
        seen.add(card.id);
        map.set(card.id, frontTexture(card));
      }
    }
    if (view.discardTop && !seen.has(view.discardTop.id)) {
      map.set(view.discardTop.id, frontTexture(view.discardTop));
    }
    return map;
  }, [view.reveal, view.discardTop]);

  useEffect(() => {
    return () => {
      fronts.forEach((texture) => texture.dispose());
      back.dispose();
    };
  }, [fronts, back]);

  const [bounds, setBounds] = useState<TableBounds>(DEFAULT_BOUNDS);
  const handleBounds = useCallback((next: TableBounds) => setBounds(next), []);

  const seats = Math.max(view.seats.length, 1);
  const activeIndex = view.seats.findIndex((seat) => seat.active);
  const activeSpot = seatPosition(Math.max(activeIndex, 0), seats, bounds);

  // Austeilen als Bewegung: steigende Kartenzahlen lösen einen Flug aus.
  const counts = view.seats.map((seat) => seat.cards);
  const previous = useRef<number[] | null>(null);
  const [flights, setFlights] = useState<{ id: number; to: THREE.Vector3 }[]>([]);

  useEffect(() => {
    if (previous.current === null) {
      previous.current = counts;
      return;
    }
    const grown: { id: number; to: THREE.Vector3 }[] = [];
    counts.forEach((count, index) => {
      const before = previous.current?.[index] ?? 0;
      if (count > before) grown.push({ id: index * 20 + count + grown.length, to: seatPosition(index, seats, bounds) });
    });
    previous.current = counts;
    if (grown.length > 0) setFlights((current) => [...current, ...grown]);
  }, [counts, seats, bounds]);

  const light = dim ? 0.35 : 1;

  return (
    <>
      <color attach="background" args={["#0b0d10"]} />
      <ambientLight intensity={0.7 * light} color="#f2efe9" />
      <directionalLight
        position={[2.6, 5, 2.4]}
        intensity={2.1 * light}
        color="#ffe9c8"
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <directionalLight position={[-3, 2.4, -2]} intensity={0.35 * light} color="#c9a227" />

      <Suspense fallback={<DrawnTable />}>
        <TableBoundary fallback={<DrawnTable />}>
          <PokerTableModel onBounds={handleBounds} />
        </TableBoundary>
      </Suspense>

      {/* Lichtkegel über dem Platz, der am Zug ist. */}
      <spotLight
        position={[activeSpot.x, 3.6, activeSpot.z]}
        angle={0.5}
        penumbra={0.65}
        intensity={45 * light}
        color="#ffe3b0"
        distance={9}
        castShadow
      />
      <mesh position={[activeSpot.x, 1.65, activeSpot.z]}>
        <coneGeometry args={[0.62, 2.6, 36, 1, true]} />
        <meshBasicMaterial color="#ffe3b0" transparent opacity={0.08 * light} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <mesh position={[activeSpot.x, 0.012, activeSpot.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.34, 0.42, 48]} />
        <meshBasicMaterial color="#e8c873" transparent opacity={0.35 * light} side={THREE.DoubleSide} />
      </mesh>

      {/* Stapel und Ablage links und rechts der Tischmitte. */}
      <group position={[-bounds.halfWidth * 0.24, 0, -bounds.halfDepth * 0.12]}>
        {Array.from({ length: Math.min(8, Math.max(1, Math.ceil(view.deckCount / 8))) }, (_, index) => (
          <mesh key={index} position={[0, 0.006 + index * 0.008, 0]}>
            <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
            <meshStandardMaterial map={back} roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Ablage in der Mitte rechts. */}
      {view.discardTop ? (
        <CardFace
          card={view.discardTop}
          front={fronts.get(view.discardTop.id) ?? back}
          position={[bounds.halfWidth * 0.24, 0.014, -bounds.halfDepth * 0.12]}
          rotation={0.08}
        />
      ) : null}

      {view.seats.map((seat, index) => {
        const spot = seatPosition(index, seats, bounds);
        const inward = Math.atan2(-spot.x, -spot.z);
        const revealed = view.reveal?.find((row) => row.playerId === seat.id) ?? null;
        const cards = revealed?.cards ?? [];
        const hand = Math.max(seat.cards, 0);

        return (
          <group key={seat.id} position={[spot.x, 0, spot.z]} rotation={[0, inward, 0]}>
            {revealed
              ? cards.map((card, cardIndex) => (
                  <CardFace
                    key={card.id}
                    card={card}
                    front={fronts.get(card.id) ?? back}
                    position={[(cardIndex - 1) * 0.4, 0.02 + cardIndex * 0.004, 0.28]}
                    rotation={(cardIndex - 1) * 0.02}
                  />
                ))
              : Array.from({ length: Math.min(hand, 4) }, (_, cardIndex) => (
                  <CardBack
                    key={cardIndex}
                    back={back}
                    position={[(cardIndex - (Math.min(hand, 4) - 1) / 2) * 0.09, 0.01 + cardIndex * 0.008, 0.3]}
                    rotation={(cardIndex - 1) * 0.06}
                  />
                ))}
          </group>
        );
      })}

      {flights.map((flight) => (
        <DealCard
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

export default function SchwimmenScene({ view, dim }: { view: SchwimmenView; dim: boolean }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      camera={{ position: [0, 4.3, 4.2], fov: 42 }}
      gl={{ antialias: true, powerPreference: "low-power" }}
      onCreated={({ camera }) => camera.lookAt(0, 0, 0)}
      style={{ width: "100%", height: "100%" }}
    >
      <Scene view={view} dim={dim} />
    </Canvas>
  );
}
