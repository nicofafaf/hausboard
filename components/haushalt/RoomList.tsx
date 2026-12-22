"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CSSProperties } from "react";
import type { HouseFloorView } from "@/lib/haushalt/house";
import { roomState } from "@/lib/haushalt/roomState";

/**
 * Räume als ein Streifen Kacheln: erst die Etage, darunter alle Räume der
 * Etage mit Name und einem Zustand (Heute fällig, offen, alles ruhig, privat).
 * Ein Tipp auf eine Kachel öffnet den Raum.
 */
export default function RoomList({
  floors,
  active,
  todayAreaIds = [],
}: {
  floors: HouseFloorView[];
  active: string;
  todayAreaIds?: string[];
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
              onClick={() => router.replace(`/haus?stock=${entry.floor}`, { scroll: false })}
            >
              <span className="rooms__floorshort">{entry.short}</span>
              <span className="rooms__floormeta">
                {entry.openCount > 0 ? `${entry.openCount} offen` : "frei"}
              </span>
            </button>
          );
        })}
      </div>

      <ul
        className="rooms__strip"
        style={{ "--room-count": floor.rooms.length } as CSSProperties}
        aria-label={`Räume in ${floor.label}`}
      >
        {floor.rooms.map((room) => {
          const state = roomState({
            tasksVisible: room.tasksVisible,
            openCount: room.openCount,
            dueToday: todayAreaIds.includes(room.areaId),
          });
          return (
            <li key={room.areaId}>
              <Link
                href={`/haus/${room.areaId}`}
                className={`rooms__room is-${state.key}`}
                aria-label={`${room.name}: ${state.label}`}
              >
                <span className="rooms__name">{room.short}</span>
                <span className="rooms__meta">
                  {state.key === "today" || state.key === "open" ? (
                    <span className="rooms__dot" aria-hidden />
                  ) : null}
                  {state.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
