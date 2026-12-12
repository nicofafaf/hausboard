"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BUMP_MS, changedPeople } from "@/lib/haushalt/feel";
import {
  CLOSE_MS,
  WEEK_EVERY_MS,
  WEEK_MS,
  closeFor,
  shouldShowClose,
  type CloseInfo,
  type WeekCard,
} from "@/lib/haushalt/abschluss";
import {
  STAGE_FULLSCREEN_AFTER_MS,
  STAGE_PAGE_MS,
  STAGE_ROTATE_MS,
  daysAgoLabel,
  rotateList,
  shouldGoFullscreen,
  type StageTask,
  type TvHouseView,
} from "@/lib/haushalt/tvEvening";
import { playTone } from "@/lib/sound/tones";

/** So oft fragt der TV die Zahlen und Aufgaben nach. */
const POLL_MS = 1000;

/** Unter 1000 px zeigt die Bühne zwei Aufgaben statt fünf. */
const SMALL_TASKS = 2;

/** Tag, an dem „Heute geschafft“ zuletzt lief. */
const CLOSE_KEY = "hb-tv-close";

function clock(de: Intl.DateTimeFormat): string {
  return de.format(new Date());
}

function readShown(): string | null {
  try {
    return window.localStorage.getItem(CLOSE_KEY);
  } catch {
    return null;
  }
}

function writeShown(dayKey: string) {
  try {
    window.localStorage.setItem(CLOSE_KEY, dayKey);
  } catch {
    // Kein Speicher: dann kommt der Abschluss eben bei jedem Neuladen einmal.
  }
}

function StageTaskLine({ task }: { task: StageTask }) {
  return (
    <>
      <span className="tvh__tasktitle">{task.title}</span>
      <span className="tvh__taskmeta">
        <span className="tvh__taskpoints">
          {task.points} {task.points === 1 ? "Punkt" : "Punkte"}
        </span>
        <span>{task.areaName}</span>
        <span>
          {task.lastByName ? `zuletzt ${task.lastByName} · ${daysAgoLabel(task.lastDays)}` : "noch nie erledigt"}
        </span>
      </span>
    </>
  );
}

/**
 * Bühne „Haushalt“ am Abend: Kopf mit Datum und Uhr, dieselbe Zählung wie
 * /abend, drei Personen mit Balken und höchstens fünf Aufgaben. Die Liste
 * rückt alle 8 Sekunden eine Aufgabe weiter; nach 30 Sekunden ohne Eingabe
 * übernimmt das Vollbild mit vier Aufgaben je Seite. Alles endet, sobald die
 * Bühne den Zustand wechselt (Komponente wird abgebaut).
 *
 * Solange die Seite sichtbar ist, fragt die Bühne einmal je Sekunde nur die
 * Zahlen und Aufgaben nach. Fällt „muss heute weg“ auf 0, zeigt sie einmal je
 * Tag acht Sekunden „Heute geschafft“. Sonntag ab 18:00 kommt alle fünf
 * Minuten die Wochenkarte.
 */
export default function TvHouseStage({
  view,
  dateLabel,
  dayKey,
  stamp,
  sound = false,
}: {
  view: TvHouseView;
  dateLabel: string;
  /** Berliner Kalendertag – entscheidet, ob der Abschluss schon lief. */
  dayKey: string;
  /** Stempel des ersten Bildes; gleiche Zahl heißt: nichts geändert. */
  stamp: string;
  /** Ton am TV: Vorgabe aus, je Person umstellbar. */
  sound?: boolean;
}) {
  const [live, setLive] = useState(view);
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(0);
  const [full, setFull] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [small, setSmall] = useState(false);
  const [bump, setBump] = useState<Record<string, boolean>>({});
  const [close, setClose] = useState<CloseInfo | null>(null);
  const [week, setWeek] = useState<WeekCard | null>(null);
  const idle = useRef<number | null>(null);
  const lastPoints = useRef<Record<string, number>>({});
  const lastStamp = useRef(stamp);
  const mustBefore = useRef(view.mustCount);
  const closeTimer = useRef<number | null>(null);
  const weekTimer = useRef<number | null>(null);
  const weekShownAt = useRef(0);

  useEffect(() => setMounted(true), []);

  useEffect(
    () => () => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      if (weekTimer.current) window.clearTimeout(weekTimer.current);
    },
    [],
  );

  // Schmale Bühne: gestapelte Spalten, zwei Aufgaben.
  useEffect(() => {
    const query = window.matchMedia("(max-width: 999px)");
    const apply = () => setSmall(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  // Live: nur Zahlen und Aufgaben, nur wenn die Seite sichtbar ist.
  useEffect(() => {
    let alive = true;
    let timer: number | null = null;

    const schedule = () => {
      if (!alive) return;
      timer = window.setTimeout(tick, POLL_MS);
    };

    const tick = async () => {
      if (!alive) return;
      if (document.visibilityState !== "visible") {
        schedule();
        return;
      }
      try {
        const res = await fetch("/api/tv/haushalt", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { stamp?: string; view?: TvHouseView };
          if (alive && data.view && data.stamp && data.stamp !== lastStamp.current) {
            lastStamp.current = data.stamp;
            setLive(data.view);
          }
        }
      } catch {
        // Netz weg: nächster Versuch in einer Sekunde.
      }
      schedule();
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible" || !alive) return;
      if (timer) window.clearTimeout(timer);
      void tick();
    };

    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Ändert sich der Punktestand einer Person, leuchtet ihre Spalte 200 ms
  // mit einem Messing-Rand auf – einmal, kein Blinken.
  useEffect(() => {
    const changed = changedPeople(lastPoints.current, live.people);
    for (const person of live.people) lastPoints.current[person.personId] = person.points;
    if (changed.length === 0) return;
    setBump(Object.fromEntries(changed.map((id) => [id, true])));
    const id = window.setTimeout(() => setBump({}), BUMP_MS);
    return () => window.clearTimeout(id);
  }, [live.people]);

  // Tagesabschluss: nur beim Fall von „muss heute weg“ auf 0, einmal je Tag.
  useEffect(() => {
    const before = mustBefore.current;
    mustBefore.current = live.mustCount;
    if (
      !shouldShowClose({
        dayKey,
        mustBefore: before,
        mustNow: live.mustCount,
        shownOn: readShown(),
      })
    ) {
      return;
    }
    const info = closeFor({
      mustCount: live.mustCount,
      openCount: live.openCount,
      lastDone: live.lastDone,
    });
    if (!info) return;
    writeShown(dayKey);
    setClose(info);
    playTone("done", sound);
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setClose(null), CLOSE_MS);
  }, [live.mustCount, live.openCount, live.lastDone, dayKey, sound]);

  // Wochenkarte: Sonntag ab 18:00, acht Sekunden, alle fünf Minuten erneut.
  const weekKey = live.weekCard
    ? live.weekCard.people.map((person) => `${person.personId}:${person.points}`).join(",")
    : "";
  useEffect(() => {
    if (!weekKey || close || !live.weekCard) return;
    const now = Date.now();
    if (weekShownAt.current !== 0 && now - weekShownAt.current < WEEK_EVERY_MS) return;
    weekShownAt.current = now;
    setWeek(live.weekCard);
    if (weekTimer.current) window.clearTimeout(weekTimer.current);
    weekTimer.current = window.setTimeout(() => setWeek(null), WEEK_MS);
  }, [weekKey, close, live.weekCard]);

  // Uhr im Kopf: jede Sekunde, ohne die Seite neu zu laden.
  useEffect(() => {
    const format = new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      minute: "2-digit",
    });
    setTime(clock(format));
    const id = window.setInterval(() => setTime(clock(format)), 1000);
    return () => window.clearInterval(id);
  }, []);

  const tasks = small ? live.tasks.slice(0, SMALL_TASKS) : live.tasks;

  // Die Liste rückt nur in der normalen Bühne weiter.
  useEffect(() => {
    if (!live.started || full || tasks.length < 2) return;
    const id = window.setInterval(
      () => setOffset((value) => (value + 1) % tasks.length),
      STAGE_ROTATE_MS,
    );
    return () => window.clearInterval(id);
  }, [live.started, tasks.length, full]);

  // 30 Sekunden ohne Eingabe: Vollbild. Jede Eingabe setzt die Uhr zurück.
  useEffect(() => {
    if (!live.started) return;
    const arm = () => {
      if (idle.current) window.clearTimeout(idle.current);
      idle.current = window.setTimeout(() => setFull(true), STAGE_FULLSCREEN_AFTER_MS);
    };
    const reset = () => {
      setFull(false);
      arm();
    };
    arm();
    const events: (keyof WindowEventMap)[] = ["keydown", "pointerdown", "touchstart", "wheel"];
    for (const event of events) window.addEventListener(event, reset, { passive: true });
    return () => {
      if (idle.current) window.clearTimeout(idle.current);
      for (const event of events) window.removeEventListener(event, reset);
    };
  }, [live.started]);

  // Vollbild: Seite alle 10 Sekunden weiter.
  useEffect(() => {
    if (!full) return;
    setPage(0);
    if (live.pages.length < 2) return;
    const id = window.setInterval(
      () => setPage((value) => (value + 1) % live.pages.length),
      STAGE_PAGE_MS,
    );
    return () => window.clearInterval(id);
  }, [full, live.pages.length]);

  const visible = rotateList(tasks, offset);
  const pageTasks = live.pages[page] ?? [];

  const moment =
    close ?? null;

  return (
    <section className={`tvh${full ? " is-full" : ""}`} aria-label="Haushalt am Abend">
      <header className="tvh__head">
        <p className="tvh__date">{dateLabel}</p>
        <p className="tvh__clock" aria-live="off">
          {time ?? "\u00a0"}
        </p>
      </header>

      <p className="tvh__sentence">{live.sentence}</p>

      <div className="tvh__body">
        <section className="tvh__people" aria-label="Punkte diese Woche">
          {live.people.map((person) => {
            const percent = Math.min(100, Math.round(person.percent * 100));
            return (
              <div
                key={person.personId}
                className={`tvh__person${bump[person.personId] ? " is-bump" : ""}`}
              >
                <p className="tvh__name">{person.name}</p>
                <p className="tvh__points">{person.points}</p>
                <div className="tvh__bar" aria-hidden>
                  <span
                    className={person.percent >= 1 ? "is-full" : ""}
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <p className="tvh__expect">von {Math.round(person.expectation)}</p>
              </div>
            );
          })}
        </section>

        {tasks.length === 0 ? (
          <p className="tvh__empty">Heute ist alles weg.</p>
        ) : (
          <ol className="tvh__tasks" key={offset}>
            {visible.map((task) => (
              <li key={task.id} className={`tvh__task${task.overdue ? " is-overdue" : ""}`}>
                <StageTaskLine task={task} />
              </li>
            ))}
          </ol>
        )}
      </div>

      {moment && mounted
        ? createPortal(
            <div className={`tvh__moment tvh__moment--${moment.kind}`} role="presentation">
              <p className="tvh__momentkicker">Haushalt</p>
              <h1 className="tvh__momenttitle">{moment.title}</h1>
              <p className="tvh__momentline">{moment.line}</p>
              {moment.personName ? (
                <p className="tvh__momentwho">{moment.personName}</p>
              ) : null}
              {moment.whoLine ? <p className="tvh__momentwhoLine">{moment.whoLine}</p> : null}
            </div>,
            document.body,
          )
        : null}

      {!moment && week && mounted
        ? createPortal(
            <div className="tvh__moment tvh__moment--week" role="presentation">
              <p className="tvh__momentkicker">Woche</p>
              <ul className="tvh__weeklist">
                {week.people.map((person) => (
                  <li
                    key={person.personId}
                    className={`tvh__weekrow${week.mostNames.includes(person.name) ? " is-most" : ""}`}
                  >
                    <span className="tvh__weekname">{person.name}</span>
                    <span className="tvh__weekpoints">{person.points}</span>
                  </li>
                ))}
              </ul>
              <p className="tvh__momentline">{week.sentence}</p>
              <p className="tvh__weekmeta">
                Am meisten: {week.mostNames.join(", ")}
                {week.leastNames.length > 0 ? ` · Am wenigsten: ${week.leastNames.join(", ")}` : ""}
              </p>
            </div>,
            document.body,
          )
        : null}

      {full && mounted
        ? createPortal(
            <div className="tvh__full" role="presentation">
          <ul className="tvh__fullgrid">
            {pageTasks.map((task) => (
              <li key={task.id} className={`tvh__fulltask${task.overdue ? " is-overdue" : ""}`}>
                <span className="tvh__fulltitle">{task.title}</span>
                <span className="tvh__fullmeta">
                  <span>
                    {task.points} {task.points === 1 ? "Punkt" : "Punkte"}
                  </span>
                  <span>{task.personName ?? "gemeinsam"}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="tvh__pageno">
            {page + 1} / {live.pages.length}
          </p>
        </div>,
            document.body,
          )
        : null}
    </section>
  );
}
