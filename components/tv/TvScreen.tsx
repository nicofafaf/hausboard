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
import TvClock from "@/components/tv/TvClock";
import Haus3dTv from "@/components/haus3d/Haus3dTv";
import { Icon } from "@/components/ui/hb";
import { logoutTvAction } from "@/lib/authActions";
import type { TvAmbientTask, TvColumn, TvGuest, TvTask, TvWeekItem } from "@/lib/tv";
import type { TvAnnouncement as TvAnnouncementView } from "@/lib/tv/announcements";
import type { TvHouse as TvHouseView } from "@/lib/haushalt/tvHouse";
import type { Haus3dView } from "@/lib/haus3d/model";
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
  /** Welle 2: Haus 3D als erster Moment beim Öffnen, danach die Infos. */
  haus3d?: Haus3dView | null;
  /** Welle 2: Gericht von heute für die Übersicht. */
  dish?: { name: string; group: string } | null;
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
  haus3d = null,
  dish = null,
}: TvScreenProps) {
  const router = useRouter();
  const [time, setTime] = useState(initialTime);
  const [ambient, setAmbient] = useState(initialAmbient);
  const [paused, setPaused] = useState(false);
  const [screenOn, setScreenOn] = useState(true);
  const lastStageStamp = useRef<number | null>(null);
  const lastRemoteSeq = useRef<number | null>(null);
  // Welle 2: Beim Öffnen zuerst das Haus in 3D. Nach acht Sekunden oder bei
  // der ersten Eingabe kommen die Infos (Übersicht).
  const [intro, setIntro] = useState(Boolean(haus3d));
  useEffect(() => {
    if (!intro) return;
    const dismiss = () => setIntro(false);
    const timer = window.setTimeout(dismiss, 8000);
    const events: (keyof WindowEventMap)[] = ["keydown", "pointerdown", "touchstart", "wheel"];
    for (const event of events) window.addEventListener(event, dismiss, { passive: true });
    return () => {
      window.clearTimeout(timer);
      for (const event of events) window.removeEventListener(event, dismiss);
    };
  }, [intro]);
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
    if (ambient && reminderKind) router.push("/tv/erinnerung/abend");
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
            // Eine Fernbedienungs-Eingabe beendet den Haus-3D-Einstieg.
            setIntro(false);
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
      <div className="tv-root tv-root--off tv-uebersicht" data-stage="aus" role="status">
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
      <div className="tv-root tv-root--ambient tv-uebersicht">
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
  const openTasks = columns
    .flatMap((column) =>
      column.tasks
        .filter((task) => !task.done)
        .map((task) => ({ task, person: column.name })),
    )
    .slice(0, 3);
  const maxOpen = Math.max(1, ...columns.map((column) => column.openCount));
  const dueCount = columns.reduce(
    (sum, column) => sum + column.tasks.filter((task) => !task.done && task.overdue).length,
    0,
  );

  if (intro && haus3d) {
    return (
      <div className="tv-root tvframe tvo tvo--intro tv-uebersicht">
        <TvFace topic="heute" />
        <header className="tv-header tvframe__head tvo__head">
          <p className="tvo__brand">
            <span className="tvo__diamond" aria-hidden="true" /> HausBoard{" "}
            <small>· Haus · 3D</small>
          </p>
          <TvClock />
        </header>
        <section className="tvo__introbody" aria-label="Haus in 3D">
          <Haus3dTv view={haus3d} />
        </section>
      </div>
    );
  }

  return (
    <div className="tv-root tvframe tvo tv-uebersicht">
      <TvFace topic="heute" />
      <header className={daysHint.length > 0 ? "tv-header tvframe__head tvo__head tv-header--days" : "tv-header tvframe__head tvo__head"}>
        <p className="tvo__brand">
          <span className="tvo__diamond" aria-hidden="true" /> HausBoard{" "}
          <small>· Übersicht</small>
        </p>
        <div className="tvo__headmeta">
          <p className="tvo__date">{dateLabel}</p>
          <TvClock />
          {paused ? (
            <span className="tvo__paused" role="status">
              Pausiert
            </span>
          ) : null}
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
        </div>
      </header>

      <div className="tvo__body">
        <article className="tvo__hero tv-card" aria-label="Heute">
          <p className="tvo__eyebrow">Heute</p>
          <h1 className="tvo__title">
            {team.open === 0
              ? "Für heute ist alles erledigt."
              : `${team.open} ${team.open === 1 ? "Aufgabe" : "Aufgaben"} für heute.`}
          </h1>
          <p className="tvo__sub">
            {weekLabel} · heute {team.done} von {team.total} erledigt
            {dueCount > 0 ? ` · ${dueCount} heute fällig` : ""}
          </p>
          <ul className="tvo__tasks">
            {openTasks.map(({ task, person }) => (
              <li
                key={task.id}
                className={task.overdue ? "tvo__task tvo__task--due" : "tvo__task"}
              >
                <span className="tvo__mark" aria-hidden="true" />
                <div className="tvo__taskbody">
                  <p className="tvo__tasktitle">{task.title}</p>
                  <p className="tvo__taskmeta">
                    {person} · {task.areaName}
                  </p>
                </div>
                {task.overdue ? <span className="tvo__tag">heute fällig</span> : null}
              </li>
            ))}
          </ul>
          {openTasks.length === 0 ? (
            <p className="tvo__sub">{TV_EMPTY.weekbar}</p>
          ) : null}
        </article>

        <aside className="tvo__side tvx-rail" aria-label="Essen, Müll, offen je Person">
          <article className="tvo__card tv-card">
            <p className="tvo__label">Essen · heute</p>
            <h2 className="tvo__value">{dish?.name ?? "Noch kein Gericht"}</h2>
            <p className="tvo__meta">{dish?.group ?? "Am Handy unter Essen öffnen."}</p>
          </article>
          <article className="tvo__card tv-card">
            <p className="tvo__label">Müll</p>
            <h2 className="tvo__value">{wasteLine ?? "Keine Abholung geplant."}</h2>
            <p className="tvo__meta">{openWasteLine ?? "Nächster Termin wie geplant."}</p>
          </article>
          <article className="tvo__card tv-card">
            <p className="tvo__label">Offen je Person</p>
            {columns.length > 0 ? (
              <ul className="tvo__people">
                {columns.map((column) => (
                  <li key={column.personId} className="tvo__person">
                    <span className="tvo__personname">{column.name}</span>
                    <span className="tvo__personbar" aria-hidden="true">
                      <span
                        style={{
                          width: `${Math.round((column.openCount / maxOpen) * 100)}%`,
                        }}
                      />
                    </span>
                    <span className="tvo__personn">{column.openCount}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tvo__meta">Noch keine Personen eingetragen.</p>
            )}
          </article>
        </aside>
      </div>

      <footer className="tv-footer tvo__foot">
        <p>
          heute {team.done} von {team.total} erledigt
        </p>
        <div className="tvo__bar" role="presentation">
          <span style={{ width: `${percent}%` }} />
        </div>
        <div className="tvo__points tv-points">
          {points.map((row) => (
            <span key={row.personId}>
              {row.name} <strong>{row.week}</strong>
            </span>
          ))}
        </div>
      </footer>

      {paused ? (
        <p className="tv-paused" role="status">
          Pausiert · OK oder Weiter setzt fort
        </p>
      ) : null}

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
