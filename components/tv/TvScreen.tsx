"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { avatarWithStyles, resolveStyles } from "@/lib/characters/assets";
import { useCallback, useEffect, useRef, useState } from "react";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { TV_EMPTY } from "@/lib/tv/welleF";
import Avatar3dStage from "@/components/avatar3d/Avatar3dStage";
import TvHouse from "@/components/tv/TvHouse";
import TvAnnouncement from "@/components/tv/TvAnnouncement";
import TvDayGreeting from "@/components/tv/TvDayGreeting";
import TvWeekStart from "@/components/tv/TvWeekStart";
import TvFace from "@/components/tv/TvFace";
import { Icon } from "@/components/ui/hb";
import { logoutTvAction } from "@/lib/authActions";
import type { TvAmbientTask, TvColumn, TvGuest, TvTask, TvWeekItem } from "@/lib/tv";
import type { TvAnnouncement as TvAnnouncementView } from "@/lib/tv/announcements";
import type { TvHouse as TvHouseView } from "@/lib/haushalt/tvHouse";
import type { ReminderKind } from "@/lib/haushalt/reminders";
import type { WeekStartScreen } from "@/lib/haushalt/weekStartScreen";
import { isTvStage, tvStagePath } from "@/lib/tv/buehne";

interface TvScreenProps {
  initialTime: string;
  dateLabel: string;
  weekLabel: string;
  columns: TvColumn[];
  pool: TvTask[];
  poolOpenCount: number;
  team: { done: number; total: number; open: number };
  weekItems: TvWeekItem[];
  points: { personId: string; name: string; week: number }[];
  ambientTasks: TvAmbientTask[];
  /** Gäste als Figur im Haus – ohne Spalte, Punkte oder Rang. */
  guests?: TvGuest[];
  initialAmbient: boolean;
  reminderKind?: ReminderKind | null;
  house: TvHouseView;
  stock?: string | null;
  wasteLine?: string | null;
  openWasteLine?: string | null;
  /** Wie viele Meldungen auf Bestätigung warten. */
  pendingCount?: number;
  /** Ruhiger Hinweis auf heute fällige gemeinsame Aufgaben. */
  dueHint?: string | null;
  /** Paket 31: höchstens zwei ruhige Ansagen pro Abend, nur im Abendfenster. */
  announcements?: TvAnnouncementView[];
  /** Tag für das Abend-Gedächtnis (localStorage). */
  announcementDayKey: string;
  announcementVolume?: number;
  /** Streifen im Kopf: „In 7 Tagen: Selina hat Geburtstag“. */
  daysHint?: string[];
  /** Am Tag selbst, einmal pro Tag. */
  dayGreeting?: string | null;
  dayGreetingAllowed?: boolean;
  /** Sonntag 18:00 bis Montag 06:00: eigener Wochenstart-Bildschirm. */
  weekStart?: WeekStartScreen | null;
  weekStartSound?: { enabled: boolean; allowed: boolean; volume: number };
}

/** Ambient nach 10 Minuten ohne Änderung, stiller Fallback-Refresh jede Minute. */
const IDLE_MS = 10 * 60 * 1000;
const FALLBACK_MS = 60 * 1000;
const CLOCK_MS = 15 * 1000;
/** Ruhiger Etagen-Wechsel: eine Etage alle 15 Sekunden. */
const FLOOR_MS = 15 * 1000;

const RAIL_TASKS = 2;
const POOL_ITEMS = 2;
/**
 * Stufen der rechten Spalte, von üppig nach knapp. Erst weichen Aufgabenzeilen,
 * dann der Gemeinsam-Pool, zuletzt die Punktezeile – Kopf und Fortschrittsbalken
 * bleiben immer vollständig.
 */
const RAIL_STEPS = [
  { rows: RAIL_TASKS, pool: "items" },
  { rows: 1, pool: "items" },
  { rows: 1, pool: "label" },
  { rows: 1, pool: "none" },
  { rows: 0, pool: "none" },
  { rows: 0, pool: "none" },
] as const;

function TvLogout({ fixed = false }: { fixed?: boolean }) {
  return (
    <form action={logoutTvAction} className={fixed ? "tv-logout tv-logout--fixed" : "tv-logout"}>
      <button type="submit" className="tv-logout__button">
        Abmelden
      </button>
    </form>
  );
}

function readClock(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvScreen({
  initialTime,
  dateLabel,
  weekLabel,
  columns,
  pool,
  poolOpenCount,
  team,
  weekItems,
  points,
  ambientTasks,
  guests = [],
  initialAmbient,
  reminderKind = null,
  house,
  stock = null,
  wasteLine = null,
  openWasteLine = null,
  pendingCount = 0,
  dueHint = null,
  announcements = [],
  announcementDayKey,
  announcementVolume = 0.6,
  daysHint = [],
  dayGreeting = null,
  dayGreetingAllowed = false,
  weekStart = null,
  weekStartSound = { enabled: false, allowed: false, volume: 0.6 },
}: TvScreenProps) {
  const router = useRouter();
  const [time, setTime] = useState(initialTime);
  const [ambient, setAmbient] = useState(initialAmbient);
  const [paused, setPaused] = useState(false);
  const [screenOn, setScreenOn] = useState(true);
  const lastStageStamp = useRef<number | null>(null);
  const lastRemoteSeq = useRef<number | null>(null);
  const touchStart = useRef<number | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const railRef = useRef<HTMLElement | null>(null);
  const railHeight = useRef(0);
  const [railTier, setRailTier] = useState(0);
  const railStep = RAIL_STEPS[Math.min(railTier, RAIL_STEPS.length - 1)];

  const pinnedIndex = stock ? house.floors.findIndex((floor) => floor.floor === stock) : -1;
  const [floorIndex, setFloorIndex] = useState(pinnedIndex >= 0 ? pinnedIndex : 0);
  const activeFloor = house.floors[floorIndex] ?? house.floors[0];

  // Rechte Spalte: Höhenbudget statt Überlauf. Die Karten behalten Kopfzeile
  // und Fortschrittsbalken; zuerst weichen Aufgabenzeilen, dann der Pool.
  // Gemessen wird am gerenderten Inhalt, damit es ohne feste Pixelwerte passt.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    let stepped = false;
    let frame = 0;

    // Erst im nächsten Frame messen: direkt nach dem Commit ist das Layout
    // noch nicht verlässlich, und eine zu frühe Messung schaltet eine Stufe
    // zu weit.
    const fit = () => {
      frame = 0;
      if (Math.abs(rail.clientHeight - railHeight.current) > 1) {
        railHeight.current = rail.clientHeight;
        setRailTier(0);
        return;
      }
      if (stepped) return;
      if (rail.scrollHeight - rail.clientHeight > 1) {
        stepped = true;
        setRailTier((tier) => (tier < RAIL_STEPS.length - 1 ? tier + 1 : tier));
      }
    };

    const schedule = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fit);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(rail);
    return () => {
      observer.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [railTier]);

  const scheduleIdle = useCallback(() => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setAmbient(true), IDLE_MS);
  }, []);

  const wake = useCallback(() => {
    setAmbient(false);
    scheduleIdle();
  }, [scheduleIdle]);

  useEffect(() => {
    scheduleIdle();
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [scheduleIdle]);

  // Erinnerung nur im Ruhezustand und nur, wenn keine Spielrunde läuft
  // (serverseitig geprüft); die eigene Route übernimmt den Bildschirm.
  useEffect(() => {
    if (ambient && reminderKind) router.push("/tv/erinnerung");
  }, [ambient, reminderKind, router]);

  // Uhr: aktualisiert sich leise, ohne Sekunden und ohne Blinken.
  useEffect(() => {
    const tick = () => setTime(readClock());
    const interval = setInterval(tick, CLOCK_MS);
    return () => clearInterval(interval);
  }, []);

  // Etagen in fester Reihenfolge, ruhig überblendet. `?stock=` hält an.
  useEffect(() => {
    if (pinnedIndex >= 0 || ambient || paused) return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const interval = setInterval(() => {
      setFloorIndex((current) => (current + 1) % house.floors.length);
    }, FLOOR_MS);
    return () => clearInterval(interval);
  }, [pinnedIndex, ambient, paused, house.floors.length]);

  // Fernbedienung und Wisch: Pfeile wechseln die Etage, OK pausiert,
  // Zurück setzt die Pause fort. Jede Taste gibt eine sichtbare Antwort.
  useEffect(() => {
    const step = (delta: number) => {
      setFloorIndex((current) => (current + delta + house.floors.length) % house.floors.length);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "PageDown" || event.key === "ChannelUp") {
        event.preventDefault();
        step(1);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp" || event.key === "PageUp" || event.key === "ChannelDown") {
        event.preventDefault();
        step(-1);
      } else if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        setPaused((value) => !value);
      } else if (event.key === "Escape" || event.key === "Backspace") {
        setPaused(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [house.floors.length]);

  // Runde 30: Die Hausübersicht meldet sich als TV-Bildschirm und hört auf
  // die Fernbedienung – ohne Handy-Sitzung, nur mit dem TV-Gerät.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/tv/buehne", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          stage?: string;
          updatedAt?: number;
          remote?: {
            seq?: number;
            paused?: boolean;
            screenOn?: boolean;
          };
        };
        if (!alive) return;
        const remote = data.remote;
        if (remote && typeof remote.seq === "number") {
          if (lastRemoteSeq.current === null) {
            lastRemoteSeq.current = remote.seq;
            if (remote.screenOn === false) setScreenOn(false);
            if (remote.paused === true) setPaused(true);
          } else if (remote.seq !== lastRemoteSeq.current) {
            lastRemoteSeq.current = remote.seq;
            setScreenOn(remote.screenOn !== false);
            setPaused(remote.paused === true);
          }
        }
        // Jede Fernbedienungs-Eingabe, die einen Bereich öffnet, setzt die
        // TvStage neu (auch bei gleichem Namen). Dann wandert der TV dorthin.
        if (typeof data.updatedAt === "number") {
          if (lastStageStamp.current === null) {
            lastStageStamp.current = data.updatedAt;
          } else if (data.updatedAt !== lastStageStamp.current) {
            lastStageStamp.current = data.updatedAt;
            if (isTvStage(data.stage)) {
              if (data.stage === "heute") {
                // OK am TV pausiert die Hausübersicht – wie die OK-Taste am Fernseher.
                setPaused((value) => {
                  const next = !value;
                  void fetch("/api/tv/key", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({
                      command: { kind: "pause" },
                      keepController: true,
                    }),
                    cache: "no-store",
                  }).catch(() => undefined);
                  return next;
                });
              } else {
                router.push(tvStagePath(data.stage));
              }
            }
          }
        }
      } catch {
        // Netz weg: nächster Versuch.
      }
    };
    void tick();
    const id = window.setInterval(() => void tick(), 400);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [router]);

  const reportStage = !screenOn ? "aus" : paused ? "pause" : "heute";
  const reportTitle = !screenOn
    ? "Bildschirm aus"
    : paused
      ? "Pause"
      : activeFloor
        ? `Haus · ${activeFloor.label}`
        : "Hausübersicht";
  const reportHint = !screenOn
    ? "TV an weckt den Bildschirm"
    : paused
      ? "Weiter mit Pause/Weiter"
      : activeFloor
        ? `${activeFloor.openCount} offen · ${house.floors.length} Etagen`
        : "Hausübersicht";
  useEffect(() => {
    const send = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        await fetch("/api/tv/remote/report", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            report: {
              stage: reportStage,
              title: reportTitle,
              hint: reportHint,
              volume: 6,
              paused: screenOn && paused,
              screenOn,
            },
          }),
          cache: "no-store",
        });
      } catch {
        // Kein Netz: nächster Herzschlag.
      }
    };
    void send();
    const id = window.setInterval(() => void send(), 1000);
    return () => window.clearInterval(id);
  }, [reportStage, reportTitle, reportHint, paused, screenOn]);

  // Live über den bestehenden SSE-Kanal: Änderung aktualisiert und weckt.
  useEffect(() => {
    let source: EventSource | null = null;
    try {
      source = new EventSource("/api/events");
    } catch {
      return;
    }

    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as { type?: string };
        if (payload.type === "change") {
          wake();
          router.refresh();
        }
      } catch {
        // Heartbeat oder fremde Nachricht ignorieren.
      }
    };

    return () => source?.close();
  }, [router, wake]);

  // Stiller Fallback, falls der Stream abbricht.
  useEffect(() => {
    const interval = setInterval(() => router.refresh(), FALLBACK_MS);
    return () => clearInterval(interval);
  }, [router]);

  if (!screenOn) {
    return (
      <div className="tv-root tv-root--off" data-stage="aus" role="status">
        <p className="tv-off__title">Bildschirm aus</p>
        <p className="tv-off__hint">Tippe am Handy auf „TV an“.</p>
      </div>
    );
  }

  if (weekStart) {
    return (
      <TvWeekStart
        view={weekStart}
        soundEnabled={weekStartSound.enabled}
        soundAllowed={weekStartSound.allowed}
        volume={weekStartSound.volume}
      />
    );
  }

  if (ambient) {
    return (
      <div className="tv-root tv-root--ambient">
        <TvLogout fixed />
        <div className="tvx-ghost" aria-hidden>
          <div className="tvx-ghost__inner">
            <TvHouse floor={activeFloor} active />
          </div>
        </div>
        <section className="tv-ambient" aria-label="HausBoard">
          <h1 className="tv-ambient__title">Erinnerung</h1>
          <p className="tv-ambient__clock">{time}</p>
          <p className="tv-ambient__date">
            {dateLabel} · {weekLabel}
          </p>
          {wasteLine ? <p className="tv-ambient__waste">{wasteLine}</p> : null}
          {openWasteLine ? (
            <p className="tv-ambient__waste tv-ambient__waste--open">{openWasteLine}</p>
          ) : null}
          {ambientTasks.length > 0 ? (
            <ul className="tv-ambient__tasks">
              {ambientTasks.map((task) => (
                <li key={task.id} className="tv-ambient__row">
                  <span>{task.title}</span>
                  <span className="tv-ambient__reason">
                    {task.areaName} · {task.reason}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="tv-ambient__reason">{TV_EMPTY.ambient}</p>
          )}
        </section>
      </div>
    );
  }

  const percent = team.total > 0 ? Math.round((team.done / team.total) * 100) : 0;
  const weekPoints = new Map(points.map((row) => [row.personId, row.week]));

  return (
    <div className="tv-root tvframe">
      <TvFace topic="heute" />
      <header className="tv-header tvframe__head">
        <p className="tv-clock">{time}</p>
        <div className="tv-date">
          <p className="tv-date__day"><Icon name="sun" size={28} variant="filled" /> {dateLabel}</p>
          <p className="tv-date__meta">
            {weekLabel} · {team.open} offen
          </p>
        </div>
        <button
          type="button"
          className={paused ? "tv-pause is-on" : "tv-pause"}
          onClick={() => {
            setPaused((value) => !value);
            void fetch("/api/tv/key", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ command: { kind: "pause" } }),
              cache: "no-store",
            }).catch(() => undefined);
          }}
          aria-pressed={paused}
        >
          {paused ? "Weiter" : "Pause"}
        </button>
        <TvLogout />
        <Link href="/tv/budget" className="tv-logout__button tv-budgetlink">
          Budget
        </Link>
        {daysHint.length > 0 ? (
          <div className="tv-days" aria-label="Bald">
            {daysHint.map((line) => (
              <span key={line} className="tv-days__item">
                {line}
              </span>
            ))}
          </div>
        ) : null}
      </header>

      <div className="tv-weekbar">
        <span className="tv-weekbar__label">Diese Woche</span>
        {wasteLine ? (
          <span className="tv-weekbar__item tv-weekbar__item--waste">{wasteLine}</span>
        ) : null}
        {openWasteLine ? (
          <span className="tv-weekbar__item tv-weekbar__item--waste-open">
            {openWasteLine}
          </span>
        ) : null}
        {weekItems.length === 0 && !wasteLine ? (
          <span className="tv-weekbar__item tv-weekbar__item--quiet">{TV_EMPTY.weekbar}</span>
        ) : (
          weekItems.map((item) => (
            <span key={item.id} className="tv-weekbar__item">
              {item.title}
              <span className="tv-weekbar__owner"> – {item.ownerName}</span>
            </span>
          ))
        )}
      </div>

      <div className="tvx-body">
      <main
        className="tvx-main"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          touchStart.current = null;
          if (start === null) return;
          const end = event.changedTouches[0]?.clientX ?? start;
          const delta = end - start;
          if (Math.abs(delta) < 40) return;
          setFloorIndex((current) =>
            (current + (delta < 0 ? 1 : -1) + house.floors.length) % house.floors.length,
          );
        }}
      >
        <section className="tvx-house" aria-label={`Haus, ${activeFloor.label}`}>
          <header className="tvx-house__head">
            <div>
              <p className="tvx-house__eyebrow">Haus</p>
              <h1 className="tvx-house__title">{activeFloor.label}</h1>
            </div>
            <div className="tvx-house__side">
              {pendingCount > 0 ? (
                <p className="tv-pending">
                  {pendingCount === 1
                    ? "1 wartet auf Bestätigung"
                    : `${pendingCount} warten auf Bestätigung`}
                </p>
              ) : null}
              <p className="tvx-house__meta">
                {activeFloor.openCount} offen · {activeFloor.rooms.length}{" "}
                {activeFloor.rooms.length === 1 ? "Raum" : "Räume"}
              </p>
              <div className="tvx-floorbar">
                <span className="tvx-floorbar__label">
                  Etage {floorIndex + 1} von {house.floors.length}
                </span>
                <div className="tvx-floors" role="group" aria-label="Etage wählen">
                  {house.floors.map((floor, index) => {
                    const current = floor.floor === activeFloor.floor;
                    return (
                      <button
                        key={floor.floor}
                        type="button"
                        className={current ? "tvx-floorbtn is-active" : "tvx-floorbtn"}
                        aria-current={current ? "true" : undefined}
                        aria-label={`${floor.label}, ${floor.openCount} offen`}
                        onClick={() => setFloorIndex(index)}
                      >
                        {floor.short}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </header>

          <div className="tvx-stage">
            {house.floors.map((floor) => (
              <TvHouse
                key={floor.floor}
                floor={floor}
                active={floor.floor === activeFloor.floor}
              />
            ))}

            {/* Wer in diesem Stockwerk etwas zu tun hat, steht dort als Figur. */}
            {(() => {
              const names = new Set(
                activeFloor.rooms.flatMap((room) => [room.name, room.short]),
              );
              const seeded = columns.filter((column) => Boolean(column.avatarSeed));
              // Erst wer in diesem Stockwerk etwas zu tun hat, sonst die
              // Figuren dieses Haushalts. Gäste stehen immer mit im Bild.
              const onFloor = seeded.filter((column) =>
                column.tasks.some((task) => names.has(task.areaName)),
              );
              const people = [...guests, ...(onFloor.length > 0 ? onFloor : seeded)].slice(0, 5);
              if (people.length === 0) return null;
              return (
                <Avatar3dStage
                  className="tvx-people3d"
                  layout="row"
                  figures={people.map((person, index) => ({
                    id: person.personId,
                    seed: person.avatarSeed ?? "",
                    styles: resolveStyles(
                      {
                        body: person.bodyStyle,
                        hair: person.hairStyle,
                        beard: person.beardStyle,
                        brows: person.browsStyle,
                      },
                      person.avatarSeed,
                    ),
                    clip: "idle" as const,
                    place: index,
                  }))}
                  label={`Figuren im ${activeFloor.label}`}
                  fallback={
                    <div className="tvx-people3d__svg">
                      {people.map((person) => (
                        <span key={person.personId} className="tvx-people3d__person">
                          <AvatarPortrait
                            avatar={avatarWithStyles(
                              person.avatarSeed,
                              resolveStyles(
                                {
                                  body: person.bodyStyle,
                                  hair: person.hairStyle,
                                  beard: person.beardStyle,
                                  brows: person.browsStyle,
                                },
                                person.avatarSeed,
                              ),
                            )}
                          />
                          <span>{person.name}</span>
                        </span>
                      ))}
                    </div>
                  }
                />
              );
            })()}
          </div>
        </section>

        <aside
          className="tvx-rail"
          aria-label="Wer was macht"
          ref={railRef}
          data-rail-tier={railTier}
        >
          {columns.map((column) => {
            const total = column.openCount + column.doneCount;
            const visible = column.tasks.slice(0, railStep.rows);
            const hidden = column.tasks.length - visible.length;
            const columnPercent = total > 0 ? Math.round((column.doneCount / total) * 100) : 0;

            return (
              <article key={column.personId} className="tvx-person">
                <header className="tvx-person__head">
                  <h2>
                    <span className="tvx-person__face" aria-hidden="true">
                      {column.avatarSeed ? (
                        <AvatarPortrait seed={column.avatarSeed} />
                      ) : (
                        <span className="tvx-person__initial">
                          {column.name.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                    </span>
                    {column.name}
                  </h2>
                  <p>
                    {column.openCount} offen · {column.doneCount} erledigt
                  </p>
                </header>
                <div className="tvx-person__bar" role="presentation">
                  <div className="tvx-person__fill" style={{ width: `${columnPercent}%` }} />
                </div>

                {column.tasks.length === 0 ? (
                  <p className="tvx-person__empty">Diese Woche ist nichts eingetragen. Neue Aufgaben trägst du am Handy ein.</p>
                ) : visible.length === 0 ? null : (
                  <ul className="tvx-person__tasks">
                    {visible.map((task) => (
                      <li
                        key={task.id}
                        className={[
                          "tvx-person__task",
                          task.done ? "tvx-person__task--done" : "",
                          task.overdue && !task.done ? "tvx-person__task--overdue" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        <span className="tvx-person__mark" aria-hidden="true">
                          {task.done ? "●" : "○"}
                        </span>
                        <span className="tvx-person__title">{task.title}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {hidden > 0 ? <p className="tvx-person__more">+{hidden} weitere</p> : null}

                <p className="tvx-person__points">
                  {weekPoints.get(column.personId) ?? 0} Punkte diese Woche
                </p>
              </article>
            );
          })}

          {railStep.pool !== "none" ? (
            <div className="tvx-pool">
              <span className="tvx-pool__label">Gemeinsam · {poolOpenCount} offen</span>
              {railStep.pool === "items" ? (
                <div className="tvx-pool__items">
                  {pool.slice(0, POOL_ITEMS).map((task) => (
                    <span
                      key={task.id}
                      className={
                        task.done ? "tvx-pool__item tvx-pool__item--done" : "tvx-pool__item"
                      }
                    >
                      {task.title}
                    </span>
                  ))}
                  {pool.length > POOL_ITEMS ? (
                    <span className="tvx-pool__item tvx-pool__item--quiet">
                      +{pool.length - POOL_ITEMS} weitere
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          ) : null}
        </aside>
      </main>

      {dueHint ? <p className="tv-due">{dueHint}</p> : null}
      </div>

      {paused ? (
        <p className="tv-paused" role="status">
          Pausiert · OK oder Weiter setzt fort
        </p>
      ) : null}

      <footer className="tv-footer">
        <div className="tv-team">
          <p className="tv-team__label">
            heute {team.done} von {team.total} erledigt
          </p>
          <div className="tv-team__bar" role="presentation">
            <div className="tv-team__fill" style={{ width: `${percent}%` }} />
          </div>
        </div>
        <p className="tv-remote" aria-hidden="true">
          <Icon name="chevron-left" size={20} /> <Icon name="chevron-right" size={20} /> Etage · OK Pause
        </p>
        <div className="tv-points">
          {points.map((row) => (
            <div key={row.personId} className="tv-point">
              <span className="tv-point__name">{row.name}</span>
              <span className="tv-point__value">{row.week} Punkte</span>
            </div>
          ))}
        </div>
      </footer>

      {/* Nur in der normalen Ansicht: kein Overlay über Partie oder Brett. */}
      <TvAnnouncement
        announcements={announcements}
        dayKey={announcementDayKey}
        volume={announcementVolume}
      />
      <TvDayGreeting
        text={dayGreeting}
        dayKey={announcementDayKey}
        allowed={dayGreetingAllowed}
        volume={announcementVolume}
      />
    </div>
  );
}
