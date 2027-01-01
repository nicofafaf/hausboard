"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import type { Haus3dDevice, Haus3dFloor, Haus3dRoom, Haus3dView } from "@/lib/haus3d/model";
import { visibleRoomTasks } from "@/lib/haus3d/model";
import {
  HAUS3D_MODE_KEY,
  prefersStrip,
  resolveHaus3dMode,
  type Haus3dMode,
} from "@/lib/haus3d/mode";
import { roomState, type RoomStateKey } from "@/lib/haushalt/roomState";
import {
  Icon,
  Karte,
  Laden,
  Leer,
  SekundaerKnopf,
  type IconName,
} from "@/components/ui/hb";
import Haus3dStage from "./Haus3dStage";
import { REAKTION_EVENT, type HausReaktion } from "@/lib/haus3d/reaktion";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

type Uebersetzer = (deutsch: string, werte?: Record<string, string | number>) => string;

/** Statuszeile eines Raums, übersetzt über das Wörterbuch. */
function metaRoom(room: Pick<Haus3dRoom, "tasksVisible" | "openCount" | "weekPoints">, s: Uebersetzer): string {
  if (!room.tasksVisible) return s("Privat");
  const open = room.openCount ?? 0;
  return s(open === 1 ? "{n} Aufgabe offen · {m} Punkte diese Woche" : "{n} Aufgaben offen · {m} Punkte diese Woche", {
    n: open,
    m: room.weekPoints ?? 0,
  });
}

/** Statuszeile eines Geräts, übersetzt über das Wörterbuch. */
function metaDevice(device: Pick<Haus3dDevice, "status">, s: Uebersetzer): string {
  const status = device.status;
  if (status.kind === "tv") return s(status.on ? "läuft" : "aus");
  if (status.kind === "rotation") {
    return s("Diese Woche {a} · nächste Woche {b}", {
      a: status.personName ?? s("niemand"),
      b: status.nextName ?? s("niemand"),
    });
  }
  if (!status.tasksVisible) return s("privat");
  return s("{n} offen · {m} Punkte diese Woche", { n: status.openCount ?? 0, m: status.weekPoints ?? 0 });
}

const STATE_ICON: Record<RoomStateKey, IconName> = {
  today: "sun",
  open: "clock",
  quiet: "check",
  private: "user",
};

function FloorFallback({
  floor,
  selectedId,
  onSelect,
}: {
  floor: Haus3dFloor;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const s = sFuer(useSprache());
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
        <SekundaerKnopf
          key={room.placeholderId}
          type="button"
          className={`h3d-fallback__btn is-${room.tone}${selectedId === room.placeholderId ? " is-active" : ""}`}
          style={{
            gridColumn: `${room.col + 1} / span ${room.w}`,
            gridRow: `${room.row + 1} / span ${room.h}`,
          }}
          aria-pressed={selectedId === room.placeholderId}
          onClick={() => onSelect(room.placeholderId)}
        >
          <span className="h3d-fallback__name">{s(room.short)}</span>
          <span className="h3d-fallback__meta">{s(stateFor(room).label)}</span>
        </SekundaerKnopf>
      ))}
    </div>
  );
}

function stateFor(room: Pick<Haus3dRoom, "tasksVisible" | "openCount" | "tone">) {
  return roomState({
    tasksVisible: room.tasksVisible,
    openCount: room.openCount ?? 0,
    dueToday: room.tone === "overdue",
  });
}

function readCapability() {
  let webgl = false;
  let renderer: string | null = null;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    webgl = Boolean(gl);
    if (gl) {
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const value = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      renderer = typeof value === "string" ? value : null;
    }
  } catch {
    webgl = false;
  }
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    width: window.innerWidth,
    height: window.innerHeight,
    webgl,
    cores: typeof nav.hardwareConcurrency === "number" ? nav.hardwareConcurrency : null,
    memory: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    renderer,
  };
}

/**
 * Haus 3D: Ebenen-Tasten, Modell und ein sichtbarer Umschalter auf den
 * Räume-Streifen. Auf kleinen Flächen und bei schwacher Grafik ist der
 * Streifen voreingestellt; die Wahl des Nutzers wird im Speicher gemerkt.
 * Der Streifen zeigt dieselben Räume mit denselben Zuständen.
 */
export default function Haus3dPhone({ view }: { view: Haus3dView }) {
  const s = sFuer(useSprache());
  const [floorIndex, setFloorIndex] = useState(
    Math.max(0, view.floors.findIndex((f) => f.floor === "1")),
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<Haus3dMode | null>(null);
  const [autoNote, setAutoNote] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const floor = view.floors[floorIndex] ?? view.floors[0];

  // Runde 55: Bei einer Reaktion in einem Raum auf anderer Ebene dorthin wechseln.
  useEffect(() => {
    const onReaktion = (event: Event) => {
      const meldung = (event as CustomEvent<HausReaktion>).detail;
      if (!meldung?.areaId) return;
      const index = view.floors.findIndex((entry) =>
        entry.rooms.some((room) => room.areaId === meldung.areaId),
      );
      if (index >= 0 && index !== floorIndex) {
        setFloorIndex(index);
        setSelectedId(null);
      }
    };
    window.addEventListener(REAKTION_EVENT, onReaktion);
    return () => window.removeEventListener(REAKTION_EVENT, onReaktion);
  }, [view.floors, floorIndex]);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(HAUS3D_MODE_KEY);
    } catch {
      stored = null;
    }
    const auto = prefersStrip(readCapability());
    setMode(resolveHaus3dMode(stored, auto));
    setAutoNote(stored !== "3d" && stored !== "strip" && auto);
  }, []);

  const chooseMode = (next: Haus3dMode) => {
    setMode(next);
    setAutoNote(false);
    try {
      window.localStorage.setItem(HAUS3D_MODE_KEY, next);
    } catch {
      // Kein Speicher: die Wahl gilt für diese Sitzung.
    }
  };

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

  const room: Haus3dRoom | undefined = floor.rooms.find(
    (entry) => entry.placeholderId === selectedId,
  );
  const device: Haus3dDevice | undefined = floor.devices.find(
    (entry) => entry.placeholderId === selectedId,
  );

  return (
    <div
      className="h3d"
      data-mode={mode ?? "loading"}
      data-floor={floor.floor}
      data-selected-room={selectedId ?? ""}
    >
      <div className="h3d__bar">
        <div className="h3d__floors" role="group" aria-label={s("Ebene wählen")}>
          {view.floors.map((entry, index) => {
            const current = entry.floor === floor.floor;
            return (
              <SekundaerKnopf
                key={entry.floor}
                type="button"
                className={current ? "h3d__floorbtn is-active" : "h3d__floorbtn"}
                aria-pressed={current}
                onClick={() => selectFloor(index)}
              >
                <span className="h3d__floor-label">{entry.label}</span>
                <span className="h3d__floor-meta">
                  {entry.openCount > 0 ? s("{n} offen", { n: entry.openCount }) : s("frei")}
                </span>
              </SekundaerKnopf>
            );
          })}
        </div>

        <div className="h3d__mode" role="group" aria-label={s("Ansicht wählen")}>
          <SekundaerKnopf
            type="button"
            className={mode === "3d" ? "h3d__togglebtn is-active" : "h3d__togglebtn"}
            aria-pressed={mode === "3d"}
            onClick={() => chooseMode("3d")}
          >
            <Icon name="house3d" size={18} /> 3D
          </SekundaerKnopf>
          <SekundaerKnopf
            type="button"
            className={mode === "strip" ? "h3d__togglebtn is-active" : "h3d__togglebtn"}
            aria-pressed={mode === "strip"}
            onClick={() => chooseMode("strip")}
          >
            <Icon name="grid" size={18} /> {s("Räume-Streifen")}
          </SekundaerKnopf>
        </div>
      </div>

      {autoNote ? (
        <p className="h3d__autonote" role="status">
          <Icon name="info" size={18} />
          {s("Kleine Fläche oder schwache Grafik: Räume-Streifen ist voreingestellt.")}
        </p>
      ) : null}

      {mode === null ? (
        <Laden label={s("Haus 3D wird geladen")} />
      ) : mode === "strip" ? (
        <section className="h3d__strip" aria-label={s("Räume in {x}", { x: s(floor.name) })}>
          <h2 className="h3d__sectiontitle">{s("Räume")} · {s(floor.label)}</h2>
          <ul className="h3d__striprow">
            {floor.rooms.map((entry) => {
              const state = stateFor(entry);
              return (
                <li key={entry.placeholderId}>
                  <Karte as="div" className={`h3d__stripcard is-${state.key}`}>
                    <Link
                      href={`/haus/${entry.areaId}`}
                      className="h3d__striplink"
                      aria-label={`${s(entry.name)}: ${s(state.label)}`}
                    >
                      <span className="h3d__stripname">{s(entry.short)}</span>
                      <span className="h3d__stripmeta">
                        <Icon name={STATE_ICON[state.key]} size={16} />
                        {s(state.label)}
                      </span>
                    </Link>
                  </Karte>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <>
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
              label={s("{x} als 3D-Modell", { x: s(floor.name) })}
              className="h3d__canvas"
              fallback={<FloorFallback floor={floor} selectedId={selectedId} onSelect={select} />}
            />
            <p className="h3d__hint">
              {s(floor.name)} · {s("Wischen wechselt die Ebene, Tippen wählt Raum oder Gerät.")}
            </p>
          </div>

          <Karte as="section" className="h3d__detailcard" aria-live="polite" aria-label={s("Auswahl")}>
            {room ? (
              <>
                <header className="h3d__cardhead">
                  <div>
                    <p className="h3d__kicker">{s("Raum")}</p>
                    <h2 className="h3d__title">{s(room.name)}</h2>
                  </div>
                  <SekundaerKnopf className="h3d__cardlink" href={`/haus/${room.areaId}`}>
                    <Icon name="list" size={18} /> {s("Aufgaben")}
                  </SekundaerKnopf>
                </header>
                <p className="h3d__status">{metaRoom(room, s)}</p>
                {room.openPoints !== null && room.openPoints > 0 ? (
                  <p className="h3d__sub">
                    {room.openPoints === 1 ? s("1 Punkt offen") : s("{n} Punkte offen", { n: room.openPoints })}
                  </p>
                ) : null}
                {room.tasksVisible && visibleRoomTasks(room).length > 0 ? (
                  <ul className="h3d__tasks">
                    {visibleRoomTasks(room)
                      .slice(0, 5)
                      .map((task) => (
                        <li key={task.id} className={task.overdue ? "is-overdue" : undefined}>
                          <span>{task.title}</span>
                          {task.points > 0 ? (
                            <span className="h3d__points">{task.points} P.</span>
                          ) : null}
                        </li>
                      ))}
                  </ul>
                ) : !room.tasksVisible ? (
                  <p className="h3d__sub">
                    {s("Privater Bereich: Zahlen nur für die zugeordneten Personen.")}
                  </p>
                ) : room.openTasks.length === 0 ? (
                  <Leer
                    title={s("Gerade nichts offen.")}
                    text={s("In diesem Raum ist alles ruhig.")}
                    symbol="check"
                  />
                ) : null}
              </>
            ) : device ? (
              <>
                <header className="h3d__cardhead">
                  <div>
                    <p className="h3d__kicker">{s("Gerät")}</p>
                    <h2 className="h3d__title">{s(device.label)}</h2>
                  </div>
                </header>
                <p className="h3d__status">{metaDevice(device, s)}</p>
                <p className="h3d__sub">
                  {device.status.kind === "rotation"
                    ? s("Wochenrotation: dieselbe Reihenfolge wie im Haushalt, 3 Wochen im Umlauf.")
                    : device.status.kind === "tv"
                      ? s("Der Fernseher meldet sich selbst, wenn er läuft.")
                      : s("Raum: {x}", { x: device.status.roomName })}
                </p>
                {device.status.kind === "tv" ? (
                  <p className={device.status.on ? "h3d__sub is-on" : "h3d__sub"}>
                    {device.status.on ? s("Bildschirm leuchtet warm.") : s("Bildschirm ist dunkel.")}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <header className="h3d__cardhead">
                  <div>
                    <p className="h3d__kicker">{s("Ebene")}</p>
                    <h2 className="h3d__title">
                      {s(floor.label)} · {s(floor.name)}
                    </h2>
                  </div>
                </header>
                <p className="h3d__status">
                  {s(floor.openCount === 1 ? "{n} Aufgabe offen · {m} Punkte diese Woche" : "{n} Aufgaben offen · {m} Punkte diese Woche", {
                    n: floor.openCount,
                    m: floor.weekPoints,
                  })}
                </p>
                <p className="h3d__sub">
                  TV {s(view.tvOn ? "läuft" : "aus")} · {s("Rotation diese Woche:")}{" "}
                  {view.rotationName ?? s("niemand")}
                </p>
              </>
            )}
          </Karte>

          <section className="h3d__list" aria-label={s("Räume in {x}", { x: s(floor.name) })}>
            <h2 className="h3d__sectiontitle">{s("Räume")}</h2>
            <div className="h3d__rows">
              {floor.rooms.map((entry) => {
                const on = selectedId === entry.placeholderId;
                const state = stateFor(entry);
                return (
                  <SekundaerKnopf
                    key={entry.placeholderId}
                    type="button"
                    className={`h3d__rowbtn is-${state.key}${on ? " is-active" : ""}`}
                    aria-pressed={on}
                    onClick={() => select(entry.placeholderId)}
                  >
                    <span className="h3d__rowname">{s(entry.short)}</span>
                    <span className="h3d__rowmeta">
                      <Icon name={STATE_ICON[state.key]} size={16} />
                      {s(state.label)}
                    </span>
                  </SekundaerKnopf>
                );
              })}
            </div>
          </section>

          {floor.devices.length > 0 ? (
            <section className="h3d__list h3d__list--devices" aria-label={s("Geräte in {x}", { x: s(floor.name) })}>
              <h2 className="h3d__sectiontitle">{s("Geräte")}</h2>
              <div className="h3d__rows">
                {floor.devices.map((entry) => {
                  const on = selectedId === entry.placeholderId;
                  return (
                    <SekundaerKnopf
                      key={entry.placeholderId}
                      type="button"
                      className={`h3d__rowbtn h3d__rowbtn--device${on ? " is-active" : ""}`}
                      aria-pressed={on}
                      onClick={() => select(entry.placeholderId)}
                    >
                      <span className="h3d__rowname">{s(entry.label)}</span>
                      <span className="h3d__rowmeta">
                        <Icon name="settings" size={16} />
                        {metaDevice(entry, s)}
                      </span>
                    </SekundaerKnopf>
                  );
                })}
              </div>
            </section>
          ) : null}

          <p className="h3d__note">
            {s("Alle Räume und Geräte sind eigene Platzhalter aus Code. Jeder trägt eine feste Kennung ")}
            
          </p>
        </>
      )}
    </div>
  );
}
