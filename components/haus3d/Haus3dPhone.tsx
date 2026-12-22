"use client";

import { useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import type { Haus3dDevice, Haus3dFloor, Haus3dRoom, Haus3dView } from "@/lib/haus3d/model";
import { deviceStatusLine, roomMetaLine, visibleRoomTasks } from "@/lib/haus3d/model";
import Haus3dStage from "./Haus3dStage";

function FloorFallback({
  floor,
  selectedId,
  onSelect,
}: {
  floor: Haus3dFloor;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const cols = Math.max(1, ...floor.rooms.map((room) => room.col + room.w));
  const rows = Math.max(1, ...floor.rooms.map((room) => room.row + room.h));
  return (
    <div
      className="h3d-fallback"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(64px, auto))`,
      }}
    >
      {floor.rooms.map((room) => (
        <button
          key={room.placeholderId}
          type="button"
          className={`h3d-fallback__room is-${room.tone}${selectedId === room.placeholderId ? " is-selected" : ""}`}
          style={{
            gridColumn: `${room.col + 1} / span ${room.w}`,
            gridRow: `${room.row + 1} / span ${room.h}`,
          }}
          onClick={() => onSelect(room.placeholderId)}
        >
          <span className="h3d-fallback__name">{room.short}</span>
          <span className="h3d-fallback__meta">{roomMetaLine(room)}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Handy-Ansicht des 3D-Hauses: Ebenen-Tasten und Wischen wechseln die Ebene,
 * ein Tipp auf Raum oder Gerät (im Modell oder in der Liste) zeigt dessen
 * Zustand aus der Datenbank. Text und Ziele bleiben app-typisch groß.
 */
export default function Haus3dPhone({ view }: { view: Haus3dView }) {
  const [floorIndex, setFloorIndex] = useState(Math.max(0, view.floors.findIndex((f) => f.floor === "1")));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const floor = view.floors[floorIndex] ?? view.floors[0];

  const selectFloor = (index: number) => {
    const count = view.floors.length;
    if (count === 0) return;
    const next = ((index % count) + count) % count;
    if (next === floorIndex) return;
    setFloorIndex(next);
    setSelectedId(null);
  };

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
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
    selectFloor(floorIndex + (dx < 0 ? 1 : -1));
  };

  const select = (id: string) => setSelectedId((current) => (current === id ? null : id));

  const room: Haus3dRoom | undefined = floor.rooms.find((entry) => entry.placeholderId === selectedId);
  const device: Haus3dDevice | undefined = floor.devices.find(
    (entry) => entry.placeholderId === selectedId,
  );

  return (
    <div className="h3d">
      <div className="h3d__floors" role="group" aria-label="Ebene wählen">
        {view.floors.map((entry, index) => {
          const current = entry.floor === floor.floor;
          return (
            <button
              key={entry.floor}
              type="button"
              className={current ? "h3d__floor is-active" : "h3d__floor"}
              aria-pressed={current}
              onClick={() => selectFloor(index)}
            >
              <span className="h3d__floor-label">{entry.label}</span>
              <span className="h3d__floor-meta">
                {entry.openCount > 0 ? `${entry.openCount} offen` : "frei"}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="h3d__stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        <Haus3dStage
          floor={floor}
          selectedId={selectedId}
          onSelect={select}
          label={`${floor.name} als 3D-Modell`}
          className="h3d__canvas"
          fallback={<FloorFallback floor={floor} selectedId={selectedId} onSelect={select} />}
        />
        <p className="h3d__hint">
          {floor.name} · Wischen wechselt die Ebene, Tippen wählt Raum oder Gerät.
        </p>
      </div>

      <section className="h3d__card" aria-live="polite" aria-label="Auswahl">
        {room ? (
          <>
            <header className="h3d__cardhead">
              <div>
                <p className="h3d__kicker">Raum</p>
                <h2 className="h3d__title">{room.name}</h2>
              </div>
              <Link className="h3d__link" href={`/haus/${room.areaId}`}>
                Aufgaben
              </Link>
            </header>
            <p className="h3d__status">{roomMetaLine(room)}</p>
            {room.openPoints !== null && room.openPoints > 0 ? (
              <p className="h3d__sub">
                {room.openPoints} {room.openPoints === 1 ? "Punkt" : "Punkte"} offen
              </p>
            ) : null}
            {room.tasksVisible && visibleRoomTasks(room).length > 0 ? (
              <ul className="h3d__tasks">
                {visibleRoomTasks(room).slice(0, 5).map((task) => (
                  <li key={task.id} className={task.overdue ? "is-overdue" : undefined}>
                    <span>{task.title}</span>
                    {task.points > 0 ? <span className="h3d__points">{task.points} P.</span> : null}
                  </li>
                ))}
              </ul>
            ) : !room.tasksVisible ? (
              <p className="h3d__sub">Privater Bereich: Zahlen nur für die zugeordneten Personen.</p>
            ) : room.openTasks.length === 0 ? (
              <p className="h3d__sub">Gerade nichts offen.</p>
            ) : null}
          </>
        ) : device ? (
          <>
            <header className="h3d__cardhead">
              <div>
                <p className="h3d__kicker">Gerät</p>
                <h2 className="h3d__title">{device.label}</h2>
              </div>
            </header>
            <p className="h3d__status">{deviceStatusLine(device)}</p>
            <p className="h3d__sub">
              {device.status.kind === "rotation"
                ? "Wochenrotation: dieselbe Reihenfolge wie im Haushalt, 3 Wochen im Umlauf."
                : device.status.kind === "tv"
                  ? "Der Fernseher meldet sich selbst, wenn er läuft."
                  : `Raum: ${device.status.roomName}`}
            </p>
            {device.status.kind === "tv" ? (
              <p className={device.status.on ? "h3d__sub is-on" : "h3d__sub"}>
                {device.status.on ? "Bildschirm leuchtet warm." : "Bildschirm ist dunkel."}
              </p>
            ) : null}
          </>
        ) : (
          <>
            <header className="h3d__cardhead">
              <div>
                <p className="h3d__kicker">Ebene</p>
                <h2 className="h3d__title">
                  {floor.label} · {floor.name}
                </h2>
              </div>
            </header>
            <p className="h3d__status">
              {floor.openCount} {floor.openCount === 1 ? "Aufgabe" : "Aufgaben"} offen ·{" "}
              {floor.weekPoints} Punkte diese Woche
            </p>
            <p className="h3d__sub">
              TV {view.tvOn ? "läuft" : "aus"} · Rotation diese Woche: {view.rotationName ?? "niemand"}
            </p>
          </>
        )}
      </section>

      <section className="h3d__list" aria-label={`Räume in ${floor.label}`}>
        <h2 className="h3d__sectiontitle">Räume</h2>
        <div className="h3d__rows">
          {floor.rooms.map((entry) => {
            const on = selectedId === entry.placeholderId;
            return (
              <button
                key={entry.placeholderId}
                type="button"
                className={`h3d__row is-${entry.tone}${on ? " is-active" : ""}`}
                aria-pressed={on}
                onClick={() => select(entry.placeholderId)}
              >
                <span className="h3d__rowname">{entry.short}</span>
                <span className="h3d__rowmeta">{roomMetaLine(entry)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {floor.devices.length > 0 ? (
        <section className="h3d__list" aria-label={`Geräte in ${floor.label}`}>
          <h2 className="h3d__sectiontitle">Geräte</h2>
          <div className="h3d__rows">
            {floor.devices.map((entry) => {
              const on = selectedId === entry.placeholderId;
              return (
                <button
                  key={entry.placeholderId}
                  type="button"
                  className={`h3d__row h3d__row--device${on ? " is-active" : ""}`}
                  aria-pressed={on}
                  onClick={() => select(entry.placeholderId)}
                >
                  <span className="h3d__rowname">{entry.label}</span>
                  <span className="h3d__rowmeta">{deviceStatusLine(entry)}</span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      <p className="h3d__note">
        Alle Räume und Geräte sind eigene Platzhalter aus Code. Jeder trägt eine feste Kennung und
        lässt sich später durch ein Foto oder GLB ersetzen.
      </p>
    </div>
  );
}
