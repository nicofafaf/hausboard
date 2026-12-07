"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useCallback, useMemo, useState } from "react";
import * as THREE from "three";
import type { Card } from "@/lib/cards/deck";
import type { PokerView } from "@/lib/cards/poker";
import { CARD_H, CARD_W, backTexture, frontTexture } from "./cardTextures";
import { DEFAULT_BOUNDS, DrawnTable, PokerTableModel, TableBoundary } from "./PokerTableModel";
import type { TableBounds } from "./PokerTableModel";

function seatPosition(index: number, total: number, bounds: TableBounds): THREE.Vector3 {
  const angle = Math.PI / 2 + (index / Math.max(total, 1)) * Math.PI * 2;
  return new THREE.Vector3(
    Math.cos(angle) * bounds.halfWidth * 0.63,
    0,
    Math.sin(angle) * bounds.halfDepth * 0.58,
  );
}

function CardFaceTile({
  front,
  position,
  rotation = 0,
}: {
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

function CardBackTile({ back, position, rotation = 0 }: { back: THREE.Texture; position: [number, number, number]; rotation?: number }) {
  return (
    <mesh position={position} rotation={[0, rotation, 0]}>
      <boxGeometry args={[CARD_W, 0.008, CARD_H]} />
      <meshStandardMaterial map={back} roughness={0.85} />
    </mesh>
  );
}

/** Ein kleiner Chipstapel: so viele Plättchen, wie der Einsatz hergibt. */
function ChipStack({ amount, position, color = "#c9a227" }: { amount: number; position: [number, number, number]; color?: string }) {
  if (amount <= 0) return null;
  const count = Math.max(1, Math.min(7, Math.round(amount / 10)));
  return (
    <group position={position}>
      {Array.from({ length: count }, (_, index) => (
        <mesh key={index} position={[0, 0.012 + index * 0.016, 0]} castShadow>
          <cylinderGeometry args={[0.055, 0.055, 0.014, 20]} />
          <meshStandardMaterial color={index % 2 === 0 ? color : "#1f2b2a"} roughness={0.45} metalness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({ view }: { view: PokerView }) {
  const back = useMemo(() => backTexture(), []);
  const fronts = useMemo(() => {
    const map = new Map<string, THREE.CanvasTexture>();
    for (const row of view.showdown ?? []) {
      for (const card of row.cards) {
        if (!map.has(card.id)) map.set(card.id, frontTexture(card));
      }
    }
    return map;
  }, [view.showdown]);

  const [bounds, setBounds] = useState<TableBounds>(DEFAULT_BOUNDS);
  const handleBounds = useCallback((next: TableBounds) => setBounds(next), []);

  const seats = Math.max(view.seats.length, 1);
  const activeIndex = view.seats.findIndex((seat) => seat.active);
  const activeSpot = activeIndex >= 0 ? seatPosition(activeIndex, seats, bounds) : null;
  const shown = new Map((view.showdown ?? []).map((row) => [row.playerId, row]));
  const winners = new Set(view.winners ?? []);

  return (
    <>
      <color attach="background" args={["#0b0d10"]} />
      <ambientLight intensity={0.75} color="#f2efe9" />
      <directionalLight position={[2.6, 5, 2.4]} intensity={2} color="#ffe9c8" castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 2.4, -2]} intensity={0.35} color="#c9a227" />

      <Suspense fallback={<DrawnTable />}>
        <TableBoundary fallback={<DrawnTable />}>
          <PokerTableModel onBounds={handleBounds} />
        </TableBoundary>
      </Suspense>

      {activeSpot ? (
        <>
          <spotLight position={[activeSpot.x, 3.4, activeSpot.z]} angle={0.5} penumbra={0.65} intensity={40} color="#ffe3b0" distance={9} />
          <mesh position={[activeSpot.x, 0.012, activeSpot.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.36, 0.44, 48]} />
            <meshBasicMaterial color="#e8c873" transparent opacity={0.35} side={THREE.DoubleSide} />
          </mesh>
        </>
      ) : null}

      {/* Der Topf in der Mitte. */}
      <ChipStack amount={view.pot} position={[0, 0.01, -bounds.halfDepth * 0.05]} color="#d8b464" />
      <mesh position={[0, -0.06, -bounds.halfDepth * 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.34, 40]} />
        <meshStandardMaterial color="#123121" roughness={0.9} />
      </mesh>

      {view.seats.map((seat, index) => {
        const spot = seatPosition(index, seats, bounds);
        const inward = Math.atan2(-spot.x, -spot.z);
        const row = shown.get(seat.id);
        const cardCount = row ? row.cards.length : Math.min(seat.cards, 5);
        const winner = winners.has(seat.id);
        return (
          <group key={seat.id} position={[spot.x, 0, spot.z]} rotation={[0, inward, 0]}>
            {Array.from({ length: cardCount }, (_, cardIndex) => {
              const x = (cardIndex - (cardCount - 1) / 2) * 0.415;
              const position: [number, number, number] = [x, 0.012 + cardIndex * 0.002, 0.3];
              if (row) {
                const card = row.cards[cardIndex] as Card;
                const front = fronts.get(card.id);
                return front ? (
                  <CardFaceTile key={card.id} front={front} position={position} rotation={(cardIndex - 2) * 0.01} />
                ) : null;
              }
              return (
                <CardBackTile
                  key={cardIndex}
                  back={back}
                  position={[x, 0.012, 0.3]}
                  rotation={(cardIndex - 2) * 0.02}
                />
              );
            })}
            <ChipStack amount={seat.bet} position={[0, 0.01, 0.02]} color={winner ? "#e8c873" : "#c9a227"} />
            {winner ? (
              <mesh position={[0, 0.006, 0.16]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.5, 0.58, 48]} />
                <meshBasicMaterial color="#f0d47a" transparent opacity={0.55} side={THREE.DoubleSide} />
              </mesh>
            ) : null}
          </group>
        );
      })}
    </>
  );
}

export default function PokerScene({ view }: { view: PokerView }) {
  return (
    <Canvas
      shadows
      dpr={[1, 1.6]}
      camera={{ position: [0, 3.5, 3.4], fov: 42 }}
      gl={{ antialias: true, powerPreference: "low-power" }}
      onCreated={({ camera }) => camera.lookAt(0, -0.1, 0)}
      style={{ width: "100%", height: "100%" }}
    >
      <Scene view={view} />
    </Canvas>
  );
}
