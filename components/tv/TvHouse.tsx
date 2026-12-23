import type { TvFloor } from "@/lib/haushalt/tvHouse";

/**
 * Stockwerk für den Fernseher: ein flaches, klares Raster. Jede Raumkachel
 * trägt Namen und Stand in großer Schrift (ab 28 px). Private Räume stehen
 * als neutrale Kachel „privat“ im Plan, ohne Zahlen. Kein SVG, keine
 * perspektivische Verzerrung – aus drei Metern lesbar.
 *
 * Mit `onSelect` werden die Kacheln antippbare Flächen mit sichtbarer Auswahl.
 */
export default function TvHouse({
  floor,
  active,
  selectedId,
  onSelect,
}: {
  floor: TvFloor;
  active: boolean;
  selectedId?: string | null;
  onSelect?: (areaId: string) => void;
}) {
  const ordered = [...floor.rooms].sort((a, b) => a.row - b.row || a.col - b.col);
  const interactive = Boolean(onSelect);

  return (
    <div
      className={`tvx-floor${active ? " tvx-floor--active" : ""}`}
      aria-hidden={!active}
    >
      <div
        className="tvx-plan"
        role={interactive ? "group" : "img"}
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
          const on = interactive && selectedId === room.areaId;
          const className = `tvx-roomtile tvx-roomtile--${room.tone}${room.compact ? " is-compact" : ""}${on ? " is-selected" : ""}`;
          const style = {
            gridColumn: `${room.col + 1} / span ${room.w}`,
            gridRow: `${room.row + 1} / span ${room.h}`,
          };
          const content = (
            <>
              <span className="tvx-roomtile__name">{room.compact ? room.short : room.name}</span>
              <span className="tvx-roomtile__meta">{meta}</span>
            </>
          );
          if (interactive) {
            return (
              <button
                key={room.areaId}
                type="button"
                className={className}
                style={style}
                data-room-id={room.areaId}
                aria-pressed={on}
                aria-label={`${room.name}: ${meta}`}
                onClick={() => onSelect?.(room.areaId)}
              >
                {content}
              </button>
            );
          }
          return (
            <div key={room.areaId} className={className} style={style}>
              {content}
            </div>
          );
        })}
      </div>
    </div>
  );
}
