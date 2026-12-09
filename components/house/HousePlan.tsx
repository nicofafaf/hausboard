import type { CSSProperties } from "react";
import Link from "next/link";
import {
  floorBounds,
  floorDef,
  roomShape,
  type HouseFloorView,
  type HouseRoom,
} from "@/lib/haushalt/house";

function metaFor(room: HouseRoom): string {
  if (!room.tasksVisible) return "privat";
  if (room.openCount > 0) return `${room.openCount} offen`;
  if (room.doneCount > 0) return "erledigt";
  return "frei";
}

/**
 * Isometrischer Grundriss eines Stockwerks. Die Flächen zeichnet SVG, die
 * Beschriftung liegt als HTML-Ebene exakt darüber – so bleibt die Schrift auf
 * Handy und Desktop gleich gut lesbar (SVG-Text würde mitskalieren).
 */
export default function HousePlan({ floor }: { floor: HouseFloorView }) {
  const def = floorDef(floor.floor);
  const bounds = floorBounds(def);
  // Tab-Reihenfolge folgt der sichtbaren Lage: erst oben, dann links nach rechts.
  const ordered = [...floor.rooms].sort((a, b) => {
    const left = roomShape(a).label;
    const right = roomShape(b).label;
    return left.y - right.y || left.x - right.x;
  });

  const percentX = (x: number) => ((x - bounds.x) / bounds.width) * 100;
  const percentY = (y: number) => ((y - bounds.y) / bounds.height) * 100;

  return (
    <div className="plan">
      <div
        className="plan__stage"
        style={{ aspectRatio: `${bounds.width} / ${bounds.height}` }}
      >
        <svg
          className="plan__svg"
          viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <filter id="plan-blur" x="-30%" y="-60%" width="160%" height="240%">
              <feGaussianBlur stdDeviation="14" />
            </filter>
          </defs>

          <ellipse
            className="plan__shadow"
            cx={bounds.x + bounds.width / 2}
            cy={bounds.y + bounds.height - 34}
            rx={bounds.width * 0.35}
            ry={22}
            filter="url(#plan-blur)"
          />

          {ordered.map((room) => {
            const shape = roomShape(room);
            return (
              <a
                key={room.areaId}
                className={`plan__room plan__room--${room.tone}`}
                href={`/haus/${room.areaId}`}
                aria-label={`${room.name}: ${metaFor(room)}`}
                style={{ "--shade": 0.92 + (room.col + room.row) * 0.045 } as CSSProperties}
              >
                <polygon className="plan__face plan__face--right" points={shape.right} />
                <polygon className="plan__face plan__face--left" points={shape.left} />
                <polygon className="plan__face plan__face--top" points={shape.top} />
              </a>
            );
          })}
        </svg>

        <div className="plan__labels" aria-hidden="true">
          {ordered.map((room) => {
            const shape = roomShape(room);
            return (
              <span
                key={`tag-${room.areaId}`}
                className={`plan__tag plan__tag--${room.tone}`}
                style={{
                  left: `${percentX(shape.label.x)}%`,
                  top: `${percentY(shape.label.y)}%`,
                }}
              >
                <span className="plan__tag-name">{room.short}</span>
                <span className="plan__tag-meta">{metaFor(room)}</span>
              </span>
            );
          })}
        </div>
      </div>

      <p className="plan__note">
        Schematischer Grundriss · Raum antippen für die 3D-Ansicht
      </p>
    </div>
  );
}

export function HouseRoomLink({ room }: { room: HouseRoom }) {
  return (
    <Link href={`/haus/${room.areaId}`} className={`roomcard roomcard--${room.tone}`}>
      <span className="roomcard__dot" aria-hidden />
      <span className="roomcard__main">
        <span className="roomcard__name">{room.name}</span>
        <span className="roomcard__meta">
          {room.tasksVisible
            ? `${room.openCount} offen · ${room.doneCount} erledigt${
                room.pointsOpen > 0 ? ` · ${room.pointsOpen} P.` : ""
              }`
            : `Privat${room.owners.length > 0 ? ` · ${room.owners.join(", ")}` : ""}`}
        </span>
      </span>
      <span className="roomcard__side">
        {room.lastCompletedOn
          ? `zuletzt ${room.lastCompletedOn.slice(8, 10)}.${room.lastCompletedOn.slice(5, 7)}.`
          : "noch nie"}
        <span className="roomcard__arrow" aria-hidden>
          →
        </span>
      </span>
    </Link>
  );
}
