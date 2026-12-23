"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import TvHouse from "@/components/tv/TvHouse";
import type { TvHouse as TvHouseView, TvRoom } from "@/lib/haushalt/tvHouse";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvClock from "@/components/tv/TvClock";
import { Icon } from "@/components/ui/hb";

/** So lange steht eine Etage am TV, dann kommt die nächste (ohne Bedienung). */
const FLOOR_MS = 15_000;
/** Nach eigener Bedienung bleibt die gewählte Etage mindestens eine Minute. */
const MANUAL_PAUSE_MS = 60_000;

function roomMeta(room: TvRoom): string {
  if (room.private) return "privat";
  if ((room.openCount ?? 0) > 0) return `${room.openCount} offen`;
  if ((room.doneCount ?? 0) > 0) return "erledigt";
  return "frei";
}

/**
 * Haus mit Etagen am TV: derselbe Grundriss wie in /tv, eine Etage groß.
 * Bedienung ohne Maus: Links/Rechts wechselt die Etage, Oben/Unten wählt einen
 * Raum, OK wählt den ersten Raum, Zurück schließt die Auswahl oder führt zur
 * Bühne. Ohne Bedienung rückt die Etage alle 15 Sekunden ruhig weiter.
 */
export default function TvHausStage({ house }: { house: TvHouseView }) {
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const manualAt = useRef(0);

  const count = house.floors.length;
  const safeIndex = count > 0 ? ((index % count) + count) % count : 0;
  const floor = house.floors[safeIndex] ?? house.floors[0];
  const ordered = useMemo(
    () =>
      floor
        ? [...floor.rooms].sort((a, b) => a.row - b.row || a.col - b.col)
        : [],
    [floor],
  );

  useEffect(() => {
    if (count < 2) return;
    const id = window.setInterval(() => {
      if (Date.now() - manualAt.current < MANUAL_PAUSE_MS) return;
      setIndex((value) => (value + 1) % count);
      setSelected(null);
    }, FLOOR_MS);
    return () => window.clearInterval(id);
  }, [count]);

  const moveFloor = useCallback(
    (delta: number) => {
      if (count === 0 || delta === 0) return;
      manualAt.current = Date.now();
      setIndex(safeIndex + delta);
      setSelected(null);
    },
    [count, safeIndex],
  );

  const pickFloor = useCallback(
    (next: number) => {
      if (count === 0 || next === safeIndex) return;
      manualAt.current = Date.now();
      setIndex(next);
      setSelected(null);
    },
    [count, safeIndex],
  );

  const moveRoom = useCallback(
    (delta: number) => {
      if (ordered.length === 0) return;
      manualAt.current = Date.now();
      setSelected((current) => {
        const at = ordered.findIndex((room) => room.areaId === current);
        const next = at < 0 ? (delta > 0 ? 0 : ordered.length - 1) : (at + delta + ordered.length) % ordered.length;
        return ordered[next]?.areaId ?? null;
      });
    },
    [ordered],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const onButton = target?.tagName === "BUTTON";
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        moveFloor(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        moveFloor(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        moveRoom(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        moveRoom(1);
      } else if (
        event.key === "Enter" ||
        event.key === " " ||
        event.key === "OK" ||
        event.key === "Select"
      ) {
        if (onButton) return;
        event.preventDefault();
        manualAt.current = Date.now();
        setSelected((current) => current ?? ordered[0]?.areaId ?? null);
      } else if (
        event.key === "Escape" ||
        event.key === "Backspace" ||
        event.key === "BrowserBack"
      ) {
        event.preventDefault();
        if (selected) {
          setSelected(null);
          manualAt.current = Date.now();
        } else {
          router.push("/tv/buehne");
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moveFloor, moveRoom, ordered, router, selected]);

  if (!floor) {
    return (
      <section className="tvb__view tv-card">
        <div className="tvf-stagehead">
          <p className="tvb__kicker"><Icon name="home" size={26} variant="filled" /> Haus</p>
          <TvClock />
        </div>
        <div className="tvb__main">
          <h1 className="tvb__title"><Icon name="home" size={44} variant="filled" /> Keine Räume</h1>
        </div>
        <p className="tvb__hint">{TV_EMPTY.haus}</p>
      </section>
    );
  }

  const selectedRoom = ordered.find((room) => room.areaId === selected) ?? null;

  return (
    <section
      className="tvb__view tvhaus tv-haus"
      aria-label={`Haus, ${floor.label}`}
      data-selected-room={selectedRoom?.areaId ?? ""}
    >
      <div className="tvf-stagehead">
        <p className="tvb__kicker"><Icon name="home" size={26} variant="filled" /> Haus · {floor.label}</p>
        <TvClock />
      </div>
      <div className="tvb__main tvhaus__main">
        <div className="tvhaus__console">
          <div className="tvx-floors tvhaus__floors" role="group" aria-label="Etage wählen">
            {house.floors.map((entry, entryIndex) => {
              const current = entry.floor === floor.floor;
              return (
                <button
                  key={entry.floor}
                  type="button"
                  className={current ? "tvx-floorbtn is-active" : "tvx-floorbtn"}
                  aria-pressed={current}
                  onClick={() => pickFloor(entryIndex)}
                >
                  {entry.short}
                </button>
              );
            })}
          </div>
          <TvHouse
            floor={floor}
            active
            selectedId={selectedRoom?.areaId ?? null}
            onSelect={(areaId) => {
              manualAt.current = Date.now();
              setSelected((current) => (current === areaId ? null : areaId));
            }}
          />
        </div>
      </div>
      <p className="tvb__hint tvhaus__hint" role="status" aria-live="polite">
        {selectedRoom
          ? `${selectedRoom.name} · ${roomMeta(selectedRoom)} · Zurück schließt die Auswahl`
          : `Etage ${safeIndex + 1} von ${count} · ${floor.openCount} offen · Pfeile wählen`}
      </p>
    </section>
  );
}
