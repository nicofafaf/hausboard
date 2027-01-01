"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Icon } from "@/components/ui/hb";
import type { Haus3dDevice, Haus3dRoom, Haus3dView } from "@/lib/haus3d/model";
import {
  deviceStatusLine,
  deviceStatusShort,
  roomMetaLine,
  roomMetaShort,
  visibleRoomTasks,
} from "@/lib/haus3d/model";
import Haus3dStage from "./Haus3dStage";
import { REAKTION_EVENT, type HausReaktion } from "@/lib/haus3d/reaktion";
import { berlinerMinute, hausTagesLicht, type HausTagesLicht } from "@/lib/haus3d/licht";
import TvClock from "@/components/tv/TvClock";

type Haus3dFloorLike = Haus3dView["floors"][number];

function TvFallback({ floor }: { floor: Haus3dFloorLike }) {
  return (
    <div className="h3tv__fallback">
      {floor.rooms.map((room) => (
        <div key={room.placeholderId} className={`h3tv__fallbackrow is-${room.tone}`}>
          <span>{room.short}</span>
          <span>{roomMetaLine(room)}</span>
        </div>
      ))}
    </div>
  );
}

type Item =
  | { kind: "room"; room: Haus3dRoom; id: string }
  | { kind: "device"; device: Haus3dDevice; id: string };

/**
 * Die TV-Ansicht des 3D-Hauses: eine Ebene groß im Bild, rechts getrennt die
 * Räume und Geräte. Bedienung ohne Maus: Links/Rechts wechselt die Ebene,
 * Oben/Unten wählt, OK öffnet die Auswahl, Zurück schließt sie. Kein Scrollen,
 * Text ab 28 px, Tasten und Ziele mindestens 48 px hoch.
 */
export default function Haus3dTv({ view }: { view: Haus3dView }) {
  const defaultIndex = Math.max(0, view.floors.findIndex((floor) => floor.floor === "1"));
  const [floorIndex, setFloorIndex] = useState(defaultIndex);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [detailOpen, setDetailOpen] = useState(false);
  const overviewRef = useRef<HTMLDivElement | null>(null);
  const [overviewRows, setOverviewRows] = useState<number | null>(null);

  // Welle W4: Tageslicht am TV-Haus. Die Uhrzeit kommt aus Europe/Berlin und
  // wird jede halbe Minute neu gelesen; der Übergang bleibt ruhig, bei
  // reduzierter Bewegung wechselt das Licht ohne Übergang.
  const [tagesMinute, setTagesMinute] = useState<number | null>(null);
  const [ruhig, setRuhig] = useState(false);
  useEffect(() => {
    const tick = () => setTagesMinute(berlinerMinute(new Date()));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setRuhig(Boolean(query.matches));
    apply();
    query.addEventListener?.("change", apply);
    return () => query.removeEventListener?.("change", apply);
  }, []);
  const tageslicht: HausTagesLicht | null = tagesMinute === null ? null : hausTagesLicht(tagesMinute);
  const lichtStil = {
    "--h3-licht-filter": `brightness(${tageslicht?.helligkeit ?? 1}) saturate(${tageslicht?.saettigung ?? 1})`,
    "--h3-licht-schleier": tageslicht?.schleier ?? "#0b0d10",
    "--h3-licht-deckung": String(tageslicht?.schleierDeckung ?? 0),
    "--h3-licht-uebergang": `${ruhig ? 0 : tageslicht?.uebergangMs ?? 0}ms`,
  } as CSSProperties;

  const floor = view.floors[floorIndex] ?? view.floors[0];

  // Runde 55: Der Raum der Reaktion liegt vielleicht auf einer anderen Ebene.
  useEffect(() => {
    const onReaktion = (event: Event) => {
      const meldung = (event as CustomEvent<HausReaktion>).detail;
      if (!meldung?.areaId) return;
      const index = view.floors.findIndex((entry) =>
        entry.rooms.some((room) => room.areaId === meldung.areaId),
      );
      if (index >= 0 && index !== floorIndex) {
        setFloorIndex(index);
        setSelectedIndex(0);
        setDetailOpen(false);
      }
    };
    window.addEventListener(REAKTION_EVENT, onReaktion);
    return () => window.removeEventListener(REAKTION_EVENT, onReaktion);
  }, [view.floors, floorIndex]);

  const items: Item[] = useMemo(
    () => [
      ...floor.rooms.map((room) => ({ kind: "room" as const, room, id: room.placeholderId })),
      ...floor.devices.map((device) => ({ kind: "device" as const, device, id: device.placeholderId })),
    ],
    [floor],
  );
  const selected = items[Math.min(selectedIndex, Math.max(0, items.length - 1))] ?? null;

  const changeFloor = useCallback(
    (delta: number) => {
      const count = view.floors.length;
      if (count === 0) return;
      setFloorIndex((current) => ((current + delta) % count + count) % count);
      setSelectedIndex(0);
      setDetailOpen(false);
    },
    [view.floors.length],
  );

  const pickFloor = (index: number) => {
    if (index === floorIndex) return;
    setFloorIndex(index);
    setSelectedIndex(0);
    setDetailOpen(false);
  };

  const moveSelection = useCallback(
    (delta: number) => {
      const count = items.length;
      if (count === 0) return;
      setSelectedIndex((current) => (Math.min(current, count - 1) + delta + count) % count);
    },
    [items.length],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        changeFloor(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        changeFloor(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        moveSelection(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        moveSelection(1);
      } else if (event.key === "Enter" || event.key === " " || event.key === "OK" || event.key === "Select") {
        event.preventDefault();
        setDetailOpen(true);
      } else if (event.key === "Escape" || event.key === "Backspace" || event.key === "BrowserBack") {
        event.preventDefault();
        setDetailOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [changeFloor, moveSelection]);

  const selectById = useCallback(
    (id: string) => {
      const index = items.findIndex((item) => item.id === id);
      if (index < 0) return;
      setSelectedIndex(index);
      setDetailOpen(true);
    },
    [items],
  );

  const shownTasks = selected?.kind === "room" ? visibleRoomTasks(selected.room) : [];

  const roomItems = items.filter((item): item is Extract<Item, { kind: "room" }> => item.kind === "room");
  const deviceItems = items.filter(
    (item): item is Extract<Item, { kind: "device" }> => item.kind === "device",
  );

  // Runde 19: Auf 1280x720 passen nicht alle Zeilen in die Seitenspalte.
  // Statt abzuschneiden zeigt die Übersicht ein Fenster um die Auswahl,
  // darunter ruhig „+N weitere“. Die Pfeiltasten wandern weiter durch alle.
  useEffect(() => {
    if (detailOpen) return;
    const el = overviewRef.current;
    if (!el) return;
    const measure = () => {
      const row = el.querySelector<HTMLElement>(".h3tv__row");
      const kicker = el.querySelector<HTMLElement>(".h3tv__kicker");
      if (!row || !kicker) return;
      const gap = parseFloat(getComputedStyle(el).rowGap) || 0;
      const rowH = row.getBoundingClientRect().height;
      const kickerH = kicker.getBoundingClientRect().height;
      const total = items.length;
      const headings = 2;
      const reserve = 1;
      const fit = Math.floor(
        (el.clientHeight - headings * (kickerH + gap) - reserve * (rowH + gap)) / (rowH + gap),
      );
      setOverviewRows(fit >= total ? null : Math.max(1, fit));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [items, detailOpen]);

  const windowed = overviewRows !== null && items.length > overviewRows;
  const windowStart = windowed
    ? Math.max(
        0,
        Math.min(
          items.length - overviewRows,
          selectedIndex - Math.floor(overviewRows / 2),
        ),
      )
    : 0;
  const overviewItems = windowed
    ? items.slice(windowStart, windowStart + overviewRows)
    : items;
  const hiddenItems = items.length - overviewItems.length;
  const visibleRooms = overviewItems.filter(
    (item): item is Extract<Item, { kind: "room" }> => item.kind === "room",
  );
  const visibleDevices = overviewItems.filter(
    (item): item is Extract<Item, { kind: "device" }> => item.kind === "device",
  );

  return (
    <section
      className={ruhig ? "h3tv is-ruhig" : "h3tv"}
      aria-label="Haus in 3D"
      data-haus-tageslicht={tageslicht ? tageslicht.phase : ""}
      data-haus-tageslicht-label={tageslicht ? tageslicht.label : ""}
      data-haus-ruhig={ruhig ? "true" : "false"}
      style={lichtStil}
    >
      <header className="h3tv__head">
        <div className="h3tv__headline">
          <p className="h3tv__kicker"><Icon name="house3d" size={26} variant="filled" /> Haus 3D</p>
          <h1 className="h3tv__title">
            {floor.label} · {floor.name}
          </h1>
        </div>
        <div className="h3tv__floors" role="group" aria-label="Ebene wählen">
          {view.floors.map((entry, index) => {
            const current = entry.floor === floor.floor;
            return (
              <button
                key={entry.floor}
                type="button"
                className={current ? "h3tv__floor is-active" : "h3tv__floor"}
                aria-pressed={current}
                onClick={() => pickFloor(index)}
              >
                {entry.label}
              </button>
            );
          })}
        </div>
        <p className="h3tv__summary">
          {floor.openCount} offen · {floor.weekPoints} Punkte
        </p>
        <TvClock />
      </header>

      <div className="h3tv__body">
        <div className="h3tv__stage">
          <Haus3dStage
            floor={floor}
            selectedId={detailOpen ? selected?.id ?? null : null}
            onSelect={selectById}
            label={`${floor.name} als 3D-Modell`}
            className="h3tv__canvas"
            dpr={1}
            labels="selected"
            tageslicht={tageslicht}
            fallback={<TvFallback floor={floor} />}
          />
        </div>

        <aside className="h3tv__panel" aria-label="Räume und Geräte">
          {detailOpen && selected ? (
            <div className="h3tv__detail">
              <p className="h3tv__kicker">{selected.kind === "room" ? "Raum" : "Gerät"}</p>
              {selected.kind === "room" ? (
                <>
                  <h2 className="h3tv__detailname">{selected.room.name}</h2>
                  <p className="h3tv__detailmeta">{roomMetaLine(selected.room)}</p>
                  {selected.room.openPoints !== null && selected.room.openPoints > 0 ? (
                    <p className="h3tv__detailmeta">
                      {selected.room.openPoints} {selected.room.openPoints === 1 ? "Punkt" : "Punkte"} offen
                    </p>
                  ) : null}
                  {!selected.room.tasksVisible ? (
                    <p className="h3tv__detailmeta">Privater Bereich: am TV ohne Zahlen.</p>
                  ) : shownTasks.length > 0 ? (
                    <ul className="h3tv__tasklist">
                      {shownTasks.slice(0, 4).map((task) => (
                        <li key={task.id} className={task.overdue ? "is-overdue" : undefined}>
                          {task.title}
                        </li>
                      ))}
                    </ul>
                  ) : selected.room.openTasks.length === 0 ? (
                    <p className="h3tv__detailmeta">Gerade nichts offen.</p>
                  ) : null}
                  {shownTasks.length > 4 ? (
                    <p className="h3tv__detailmeta">+{shownTasks.length - 4} weitere</p>
                  ) : null}
                </>
              ) : (
                <>
                  <h2 className="h3tv__detailname">{selected.device.label}</h2>
                  <p className="h3tv__detailmeta">{deviceStatusLine(selected.device)}</p>
                  <p className="h3tv__detailmeta">
                    {selected.device.status.kind === "rotation"
                      ? "Wochenrotation im Haushalt"
                      : selected.device.status.kind === "tv"
                        ? "Fernseher"
                        : `Raum: ${selected.device.status.roomName}`}
                  </p>
                </>
              )}
              <p className="h3tv__backhint">Zurück schließt die Auswahl.</p>
            </div>
          ) : (
            <div className="h3tv__overview" ref={overviewRef}>
              {visibleRooms.length > 0 ? (
                <>
                  <p className="h3tv__kicker">Räume</p>
                  <ul className="h3tv__list">
                    {visibleRooms.map((item) => {
                      const on = selected?.id === item.id;
                      const index = roomItems.indexOf(item);
                      return (
                        <li
                          key={item.id}
                          className={on ? "h3tv__row is-selected" : "h3tv__row"}
                          data-item={`room-${index}`}
                        >
                          <span className="h3tv__rowname">{item.room.short}</span>
                          <span className="h3tv__rowmeta">{roomMetaLine(item.room)}</span>
                          <span className="h3tv__rowshort">{roomMetaShort(item.room)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : null}
              {visibleDevices.length > 0 ? (
                <>
                  <p className="h3tv__kicker h3tv__kicker--gap">Geräte</p>
                  <ul className="h3tv__list">
                    {visibleDevices.map((item) => {
                      const on = selected?.id === item.id;
                      const index = deviceItems.indexOf(item);
                      return (
                        <li
                          key={item.id}
                          className={on ? "h3tv__row is-selected" : "h3tv__row"}
                          data-item={`device-${index}`}
                        >
                          <span className="h3tv__rowname">{item.device.label}</span>
                          <span className="h3tv__rowmeta">{deviceStatusLine(item.device)}</span>
                          <span className="h3tv__rowshort">{deviceStatusShort(item.device)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : null}
              {hiddenItems > 0 ? (
                <p className="h3tv__more">+{hiddenItems} weitere</p>
              ) : null}
            </div>
          )}
        </aside>
      </div>

      <footer className="h3tv__foot">
        <p><Icon name="chevron-left" size={18} /> <Icon name="chevron-right" size={18} /> Ebene · ▲ ▼ Auswahl · OK Öffnen · Zurück Schließen</p>
        <p>
          TV {view.tvOn ? "läuft" : "aus"} · Rotation {view.rotationName ?? "niemand"}
        </p>
      </footer>
    </section>
  );
}
