"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CountUp from "@/components/shell/CountUp";
import FloorPlan from "@/components/house/FloorPlan";
import TaskSheet, { type SheetPerson, type SheetTask } from "./TaskSheet";
import { openSinceLabel } from "@/lib/haushalt/fairness";
import { shortTitle } from "@/lib/haushalt/shortTitles";
import {
  FEEL_MS,
  addPoints,
  percentOf,
  shouldAnimate,
} from "@/lib/haushalt/feel";
import { armAudio } from "@/lib/sound/tones";
import {
  completeTaskQuickAction,
  type CompleteResult,
} from "@/lib/haushalt/actions";
import type { HouseFloorView } from "@/lib/haushalt/house";

export interface BoardPerson {
  id: string;
  name: string;
  points: number;
  expectation: number;
  isTop: boolean;
  /** Steht in der Rotation und hat diese Woche Aufgaben. */
  inRotation: boolean;
}

export interface BoardRow extends SheetTask {
  rank: number;
}

interface Fly {
  key: number;
  text: string;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/**
 * Das Haus auf dem Handy: oben die Punkte der Woche, darunter der Grundriss
 * mit allen Räumen (ein Tipp öffnet den Raum) und die offenen Aufgaben.
 * Jede Zeile lässt sich direkt mit einem Tipp erledigen oder öffnen, um eine
 * andere Person einzutragen.
 */
export default function HouseBoard({
  people,
  rows,
  zeroRows,
  sentence,
  canWork,
  sound,
  floors,
  activeFloor,
  viewerId,
}: {
  people: BoardPerson[];
  rows: BoardRow[];
  zeroRows: BoardRow[];
  sentence: string;
  canWork: boolean;
  sound: boolean;
  floors: HouseFloorView[];
  activeFloor: string;
  viewerId: string;
}) {
  const router = useRouter();
  const [points, setPoints] = useState<Record<string, number>>(() =>
    Object.fromEntries(people.map((person) => [person.id, person.points])),
  );
  const [list, setList] = useState(rows);
  const [zero, setZero] = useState(zeroRows);
  const [open, setOpen] = useState<BoardRow | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [fly, setFly] = useState<Fly | null>(null);
  const [bumped, setBumped] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  // Neue Server-Daten nach dem Erledigen übernehmen.
  useEffect(() => {
    setList(rows);
    setZero(zeroRows);
  }, [rows, zeroRows]);

  useEffect(() => {
    armAudio();
    return () => {
      for (const id of timers.current) window.clearTimeout(id);
    };
  }, []);

  const max = Math.max(1, ...people.map((person) => person.points ?? 0));
  const truth = (() => {
    const named = people.filter((person) => person.inRotation);
    const others = people.filter((person) => !person.inRotation);
    const list = named.map((person) => `${person.name} ${points[person.id] ?? 0}`).join(", ");
    const rest = others.length > 0 ? ` · ${others.length} ohne Aufgabe` : "";
    return `${list}${rest}`;
  })();

  const finish = (taskId: string, personId: string, gained: number) => {
    setList((current) => current.filter((row) => row.id !== taskId));
    setZero((current) => current.filter((row) => row.id !== taskId));
    setPoints((current) => ({ ...current, [personId]: addPoints(current[personId] ?? 0, gained) }));
    setLeaving(null);
    setFly(null);
    setBumped(personId);
    timers.current.push(window.setTimeout(() => setBumped(null), 260));
  };

  const done = (row: BoardRow, result: CompleteResult) => {
    setOpen(null);
    if (!result.personId) return;

    const gained = result.points ?? row.points;
    if (result.message) setMessage(result.message);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rowEl = document.querySelector(`[data-row="${row.id}"]`);
    const barEl = document.querySelector(`[data-bar="${result.personId}"]`);

    if (!shouldAnimate(reduce) || !rowEl || !barEl) {
      finish(row.id, result.personId, gained);
      return;
    }

    const from = rowEl.getBoundingClientRect();
    const to = barEl.getBoundingClientRect();
    setLeaving(row.id);
    setFly({
      key: Date.now(),
      text: `+${gained}`,
      x: from.left + from.width / 2,
      y: from.top + from.height / 2,
      dx: to.left + to.width / 2 - (from.left + from.width / 2),
      dy: to.top + to.height / 2 - (from.top + from.height / 2),
    });
    timers.current.push(
      window.setTimeout(() => finish(row.id, result.personId as string, gained), FEEL_MS),
    );
  };

  const quickDone = async (row: BoardRow) => {
    if (busy) return;
    setBusy(row.id);
    setMessage(null);
    try {
      const result = await completeTaskQuickAction(row.id, viewerId);
      if (!result.ok) {
        setMessage(result.message);
        return;
      }
      done(row, result);
      router.refresh();
    } catch {
      setMessage("Hat nicht geklappt. Bitte noch einmal tippen.");
    } finally {
      setBusy(null);
    }
  };

  const rowContent = (row: BoardRow) => (
    <>
      <span className="hausrow__title">
        <span className="title-full">{row.title}</span>
        <span className="title-short">{shortTitle(row.id, row.title)}</span>
      </span>
      <span className="hausrow__meta">
        {row.points > 0 ? (
          <span className="hausrow__points">
            {row.points} {row.points === 1 ? "Punkt" : "Punkte"}
          </span>
        ) : null}
        <span>{row.areaName}</span>
        <span>{openSinceLabel(row.daysSince)}</span>
      </span>
    </>
  );

  const row = (item: BoardRow) => (
    <li
      key={item.id}
      data-row={item.id}
      className={`hausrow${item.overdue ? " is-overdue" : ""}${leaving === item.id ? " is-leaving" : ""}`}
    >
      {canWork ? (
        <>
          <button
            type="button"
            className="hausrow__main"
            onClick={() => setOpen(item)}
            aria-label={`${item.title} öffnen`}
          >
            {rowContent(item)}
          </button>
          <button
            type="button"
            className="hausrow__done"
            onClick={() => void quickDone(item)}
            disabled={busy === item.id}
            aria-label={`${item.title} erledigt`}
          >
            {busy === item.id ? "…" : "Erledigt"}
          </button>
        </>
      ) : (
        <div className="hausrow__main">{rowContent(item)}</div>
      )}
    </li>
  );

  return (
    <>
      <section className="haus__week" aria-label="Diese Woche">
        <p className="haus__truthline">Diese Woche: {truth} Punkte</p>
        <ul className="haus__fairlist">
          {people.map((person) => {
            const own = points[person.id] ?? 0;
            const percent = percentOf(own, person.expectation);
            return (
              <li
                key={person.id}
                className={`haus__fairrow${bumped === person.id ? " is-bump" : ""}`}
              >
                <div className="haus__fairhead">
                  <span className="haus__fairname">{person.name}</span>
                  <span className="haus__fairvalue">
                    <CountUp value={own} className="haus__fairpoints" /> von{" "}
                    {Math.round(person.expectation)} Punkten
                  </span>
                </div>
                <div className="haus__fairbar" aria-hidden>
                  <span
                    data-bar={person.id}
                    className={percent >= 1 ? "is-full" : ""}
                    style={{ width: `${Math.min(100, Math.round(percent * 100))}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="haus__sentence">{sentence}</p>
      </section>

      <section className="haus__rooms" id="raeume" aria-labelledby="haus-rooms-title">
        <header className="haus__sectionhead">
          <h2 className="haus__sectiontitle" id="haus-rooms-title">
            Räume
          </h2>
          <span className="haus__sectionmeta">Tipp auf einen Raum öffnet seine Aufgaben</span>
        </header>
        <Link className="haus__3dlink" href="/haus/3d">
          <span className="haus__3dlink-title">Haus in 3D ansehen</span>
          <span className="haus__3dlink-meta">Vier Ebenen, Räume und Geräte mit echtem Status</span>
          <span className="haus__3dlink-arrow" aria-hidden>
            ›
          </span>
        </Link>
        <FloorPlan floors={floors} active={activeFloor} />
      </section>

      <section className="haus__list" aria-labelledby="haus-tasks-title">
        <header className="haus__sectionhead">
          <h2 className="haus__sectiontitle" id="haus-tasks-title">
            Offene Aufgaben
          </h2>
          <span className="haus__sectionmeta">
            {list.length + zero.length} {list.length + zero.length === 1 ? "Aufgabe" : "Aufgaben"}
          </span>
        </header>
        <p className="haus__message" role="status" aria-live="polite">
          {message ?? ""}
        </p>
        {list.length > 0 ? (
          <ul className="haus__rows">{list.map(row)}</ul>
        ) : (
          <p className="haus__empty">Nichts offen. Der Tag ist frei.</p>
        )}

        {zero.length > 0 ? (
          <section className="haus__zero" aria-label="Ohne Punkte">
            <h3 className="haus__zerotitle">Ohne Punkte</h3>
            <ul className="haus__rows">{zero.map(row)}</ul>
          </section>
        ) : null}
      </section>

      {fly ? (
        <span
          key={fly.key}
          className="haus__fly"
          aria-hidden
          style={
            {
              left: `${fly.x}px`,
              top: `${fly.y}px`,
              "--dx": `${fly.dx}px`,
              "--dy": `${fly.dy}px`,
            } as React.CSSProperties
          }
        >
          {fly.text}
        </span>
      ) : null}

      {open ? (
        <TaskSheet
          task={open}
          people={people.map((person) => ({ id: person.id, name: person.name, photo: null }))}
          initialPersonId={viewerId}
          sound={sound}
          onClose={() => setOpen(null)}
          onDone={(result) => done(open, result)}
        />
      ) : null}
    </>
  );
}
