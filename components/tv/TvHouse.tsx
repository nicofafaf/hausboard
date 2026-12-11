import { boundsForRooms, roomShape } from "@/lib/haushalt/house";
import type { TvFloor } from "@/lib/haushalt/tvHouse";

/**
 * Isometrisches Stockwerk für den Fernseher: reines SVG, keine Links, keine
 * Hover-Zustände, keine WebGL-Szene. Eine Kachel trägt ihren Status als
 * Fläche, der Punkt daneben ist das dezente Signal.
 */
export default function TvHouse({ floor, active }: { floor: TvFloor; active: boolean }) {
  // Nur die sichtbaren Räume bestimmen den Ausschnitt: ein einzelnes
  // Gästezimmer soll die Fläche füllen, nicht winzig in der Ecke stehen.
  const bounds = boundsForRooms(floor.rooms, 12);
  const ordered = [...floor.rooms].sort((a, b) => a.col + a.row - (b.col + b.row));

  return (
    <div
      className={`tvx-floor${active ? " tvx-floor--active" : ""}${
        floor.rooms.length <= 3 ? " tvx-floor--few" : ""
      }`}
      aria-hidden={!active}
    >
      <svg
        className="tvx-svg"
        viewBox={`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`${floor.label}: ${floor.openCount} offen`}
      >
        <ellipse
          className="tvx-shadow"
          cx={bounds.x + bounds.width / 2}
          cy={bounds.y + bounds.height - 30}
          rx={bounds.width * 0.34}
          ry={20}
        />

        {ordered.map((room) => {
          const shape = roomShape(room);
          return (
            <g key={room.areaId} className={`tvx-room tvx-room--${room.tone}`}>
              <polygon className="tvx-face tvx-face--right" points={shape.right} />
              <polygon className="tvx-face tvx-face--left" points={shape.left} />
              <polygon className="tvx-face tvx-face--top" points={shape.top} />
            </g>
          );
        })}

        {ordered.map((room) => {
          const shape = roomShape(room);
          const compact = room.compact;
          return (
            <g
              key={`label-${room.areaId}`}
              className={`tvx-label tvx-label--${room.tone}${
                compact ? " tvx-label--compact" : ""
              }`}
            >
              <circle
                className="tvx-dot"
                cx={shape.label.x}
                cy={shape.label.y - (compact ? 14 : 17)}
                r={compact ? 2.6 : 3.2}
              />
              <text
                className="tvx-name"
                x={shape.label.x}
                y={shape.label.y + 1}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={compact ? 15.5 : 17}
              >
                {room.short}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
