"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type PointerEvent } from "react";
import type { HouseFloorView } from "@/lib/haushalt/house";
import { nextFloor, previousFloor, roomMeta } from "@/lib/haushalt/floorPlan";

/**
 * Ein Geschoss flach gezeichnet: Räume als Kacheln im Raster, Tiefe nur über
 * Schatten und Licht. Wischen und Pfeiltasten wechseln das Geschoss, ein Tipp
 * auf den Raum öffnet seine Aufgaben.
 */
export default function FloorPlan({
  floors,
  active,
}: {
  floors: HouseFloorView[];
  active: string;
}) {
  const router = useRouter();
  const order = floors.map((floor) => floor.floor);
  const floor = floors.find((entry) => entry.floor === active) ?? floors[0];
  const drag = useRef<{ x: number; y: number } | null>(null);
  const suppress = useRef(0);

  const change = (target: string) => {
    if (!target || target === floor.floor) return;
    router.replace(`/haus?stock=${target}`, { scroll: false });
  };

  const go = (delta: number) =>
    change(delta > 0 ? nextFloor(floor.floor, order) : previousFloor(floor.floor, order));

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    drag.current = { x: event.clientX, y: event.clientY };
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = drag.current;
    drag.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy)) return;
    suppress.current = Date.now() + 400;
    go(dx < 0 ? 1 : -1);
  };

  if (!floor) return null;

  const columns = Math.max(...floor.rooms.map((room) => room.col + room.w), 1);
  const rows = Math.max(...floor.rooms.map((room) => room.row + room.h), 1);

  return (
    <div className="haus-plan">
      <div className="haus-plan__bar">
        <button
          type="button"
          className="haus-plan__arrow"
          onClick={() => go(-1)}
          aria-label="Vorheriges Geschoss"
        >
          ‹
        </button>
        <div className="haus-plan__chips">
          {floors.map((entry) => {
            const current = entry.floor === floor.floor;
            return (
              <button
                key={entry.floor}
                type="button"
                className={current ? "haus-plan__chip is-active" : "haus-plan__chip"}
                aria-pressed={current}
                onClick={() => change(entry.floor)}
              >
                <span className="haus-plan__chip-short">{entry.short}</span>
                <span className="haus-plan__chip-meta">
                  {entry.openCount > 0 ? `${entry.openCount} offen` : "frei"}
                </span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="haus-plan__arrow"
          onClick={() => go(1)}
          aria-label="Nächstes Geschoss"
        >
          ›
        </button>
      </div>

      <div
        className="haus-plan__grid"
        style={{
          gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
        tabIndex={0}
        role="group"
        aria-label={`${floor.label}: Räume`}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            go(1);
          } else if (event.key === "ArrowLeft") {
            event.preventDefault();
            go(-1);
          }
        }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {floor.rooms.map((room) => (
          <Link
            key={room.areaId}
            href={`/haus/${room.areaId}`}
            className={`haus-plan__room is-${room.tone}`}
            style={{
              gridColumn: `${room.col + 1} / span ${room.w}`,
              gridRow: `${room.row + 1} / span ${room.h}`,
            }}
            aria-label={`${room.name}: ${roomMeta(room)}`}
            onClick={(event) => {
              if (Date.now() < suppress.current) event.preventDefault();
            }}
          >
            <span className="haus-plan__name">{room.short}</span>
            <span className="haus-plan__meta">
              {room.tone === "open" || room.tone === "overdue" ? (
                <span className="haus-plan__dot" aria-hidden />
              ) : null}
              {roomMeta(room)}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
