"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BUMP_MS, changedPeople } from "@/lib/haushalt/feel";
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

function clock(de: Intl.DateTimeFormat): string {
  return de.format(new Date());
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
 */
export default function TvHouseStage({
  view,
  dateLabel,
}: {
  view: TvHouseView;
  dateLabel: string;
}) {
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(0);
  const [full, setFull] = useState(false);
  const [time, setTime] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  const [bump, setBump] = useState<Record<string, boolean>>({});
  const idle = useRef<number | null>(null);
  const lastPoints = useRef<Record<string, number>>({});

  useEffect(() => setMounted(true), []);

  // Ändert sich der Punktestand einer Person, leuchtet ihre Spalte 200 ms
  // mit einem Messing-Rand auf – einmal, kein Blinken.
  useEffect(() => {
    const changed = changedPeople(lastPoints.current, view.people);
    for (const person of view.people) lastPoints.current[person.personId] = person.points;
    if (changed.length === 0) return;
    setBump(Object.fromEntries(changed.map((id) => [id, true])));
    const id = window.setTimeout(() => setBump({}), BUMP_MS);
    return () => window.clearTimeout(id);
  }, [view.people]);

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

  // Die Liste rückt nur in der normalen Bühne weiter.
  useEffect(() => {
    if (!view.started || full || view.tasks.length < 2) return;
    const id = window.setInterval(
      () => setOffset((value) => (value + 1) % view.tasks.length),
      STAGE_ROTATE_MS,
    );
    return () => window.clearInterval(id);
  }, [view.started, view.tasks.length, full]);

  // 30 Sekunden ohne Eingabe: Vollbild. Jede Eingabe setzt die Uhr zurück.
  useEffect(() => {
    if (!view.started) return;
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
  }, [view.started]);

  // Vollbild: Seite alle 10 Sekunden weiter.
  useEffect(() => {
    if (!full) return;
    setPage(0);
    if (view.pages.length < 2) return;
    const id = window.setInterval(
      () => setPage((value) => (value + 1) % view.pages.length),
      STAGE_PAGE_MS,
    );
    return () => window.clearInterval(id);
  }, [full, view.pages.length]);

  const visible = rotateList(view.tasks, offset);
  const pageTasks = view.pages[page] ?? [];

  return (
    <section className={`tvh${full ? " is-full" : ""}`} aria-label="Haushalt am Abend">
      <header className="tvh__head">
        <p className="tvh__date">{dateLabel}</p>
        <p className="tvh__clock" aria-live="off">
          {time ?? "\u00a0"}
        </p>
      </header>

      <p className="tvh__sentence">{view.sentence}</p>

      <div className="tvh__body">
        <section className="tvh__people" aria-label="Punkte diese Woche">
          {view.people.map((person) => {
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

        {view.tasks.length === 0 ? (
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
            {page + 1} / {view.pages.length}
          </p>
        </div>,
            document.body,
          )
        : null}
    </section>
  );
}
