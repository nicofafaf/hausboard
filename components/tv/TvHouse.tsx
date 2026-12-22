import type { TvFloor } from "@/lib/haushalt/tvHouse";

/**
 * Stockwerk für den Fernseher: ein flaches, klares Raster. Jede Raumkachel
 * trägt Namen und Stand in großer Schrift (ab 28 px). Private Räume stehen
 * als neutrale Kachel „privat“ im Plan, ohne Zahlen. Kein SVG, keine
 * perspektivische Verzerrung – aus drei Metern lesbar.
 */
export default function TvHouse({ floor, active }: { floor: TvFloor; active: boolean }) {
  const ordered = [...floor.rooms].sort((a, b) => a.row - b.row || a.col - b.col);

  return (
    <div
      className={`tvx-floor${active ? " tvx-floor--active" : ""}`}
      aria-hidden={!active}
    >
      <div
        className="tvx-plan"
        role="img"
        aria-label={`${floor.label}: ${floor.openCount} offen`}
        style={{ "--cols": Math.max(1, ...ordered.map((room) => room.col + room.w)) } as React.CSSProperties}
      >
        {ordered.map((room) => {
          const meta = room.private
            ? "privat"
            : (room.openCount ?? 0) > 0
              ? `${room.openCount} offen`
              : (room.doneCount ?? 0) > 0
                ? "erledigt"
                : "frei";
          return (
            <div
              key={room.areaId}
              className={`tvx-roomtile tvx-roomtile--${room.tone}${room.compact ? " is-compact" : ""}`}
              style={{
                gridColumn: `${room.col + 1} / span ${room.w}`,
                gridRow: `${room.row + 1} / span ${room.h}`,
              }}
            >
              <span className="tvx-roomtile__name">{room.compact ? room.short : room.name}</span>
              <span className="tvx-roomtile__meta">{meta}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
