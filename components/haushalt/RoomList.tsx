"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { HouseFloorView } from "@/lib/haushalt/house";
import { roomMeta } from "@/lib/haushalt/floorPlan";

/**
 * Räume als ruhige Kacheln: erst die Etage, darunter die Räume in zwei
 * Spalten. Kein Grundriss-Raster, keine leeren Flächen – nur Name, Zustand
 * und ein großer Tipp zum Raum.
 */
export default function RoomList({
  floors,
  active,
}: {
  floors: HouseFloorView[];
  active: string;
}) {
  const router = useRouter();
  const floor = floors.find((entry) => entry.floor === active) ?? floors[0];
  if (!floor) return null;

  return (
    <div className="rooms">
      <div className="rooms__floors" role="group" aria-label="Etage wählen">
        {floors.map((entry) => {
          const current = entry.floor === floor.floor;
          return (
            <button
              key={entry.floor}
              type="button"
              className={current ? "rooms__floor is-active" : "rooms__floor"}
              aria-pressed={current}
              onClick={() =>
                router.replace(`/haus?stock=${entry.floor}`, { scroll: false })
              }
            >
              <span className="rooms__floorshort">{entry.short}</span>
              <span className="rooms__floormeta">
                {entry.openCount > 0 ? `${entry.openCount} offen` : "frei"}
              </span>
            </button>
          );
        })}
      </div>

      <ul className="rooms__grid">
        {floor.rooms.map((room) => (
          <li key={room.areaId}>
            <Link
              href={`/haus/${room.areaId}`}
              className={`rooms__room is-${room.tone}`}
              aria-label={`${room.name}: ${roomMeta(room)}`}
            >
              <span className="rooms__name">{room.short}</span>
              <span className="rooms__meta">
                {room.tone === "open" || room.tone === "overdue" ? (
                  <span className="rooms__dot" aria-hidden />
                ) : null}
                {roomMeta(room)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
