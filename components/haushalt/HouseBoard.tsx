"use client";

import { useEffect, useRef, useState } from "react";
import CountUp from "@/components/shell/CountUp";
import TaskSheet, { type SheetPerson, type SheetTask } from "./TaskSheet";
import { openSinceLabel } from "@/lib/haushalt/fairness";
import { shortTitle } from "@/lib/haushalt/shortTitles";
import {
  FEEL_MS,
  addPoints,
  barHeight,
  percentOf,
  shouldAnimate,
} from "@/lib/haushalt/feel";
import { armAudio } from "@/lib/sound/tones";
import type { CompleteResult } from "@/lib/haushalt/actions";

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
 * Die Hausseite als ein Gefühl: Punkte zählen beim Öffnen einmal hoch, eine
 * erledigte Zeile fährt zusammen, ihre Punkte fliegen in den Balken der
 * Person, und der Balken wächst genau um diese Punkte – einmal.
 */
export default function HouseBoard({
  people,
  rows,
  zeroRows,
  sentence,
  canWork,
  sound,
}: {
  people: BoardPerson[];
  rows: BoardRow[];
  zeroRows: BoardRow[];
  sentence: string;
  canWork: boolean;
  sound: boolean;
}) {
  const [points, setPoints] = useState<Record<string, number>>(() =>
    Object.fromEntries(people.map((person) => [person.id, person.points])),
  );
  const [list, setList] = useState(rows);
  const [zero, setZero] = useState(zeroRows);
  const [open, setOpen] = useState<BoardRow | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [fly, setFly] = useState<Fly | null>(null);
  const [bumped, setBumped] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    armAudio();
    return () => {
      for (const id of timers.current) window.clearTimeout(id);
    };
  }, []);

  const max = Math.max(1, ...people.map((person) => points[person.id] ?? 0));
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

  const done = (result: CompleteResult) => {
    const row = open;
    setOpen(null);
    if (!row || !result.personId) return;

    const gained = result.points ?? row.points;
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
        <button type="button" className="hausrow__main" onClick={() => setOpen(item)}>
          {rowContent(item)}
        </button>
      ) : (
        <div className="hausrow__main">{rowContent(item)}</div>
      )}
    </li>
  );

  return (
    <>
      <section className="haus__truth" aria-label="Diese Woche">
        <p className="haus__truthline">Diese Woche: {truth} Punkte</p>
        <div className="haus__bars">
          {people.map((person) => (
            <div key={person.id} className="haus__barcol">
              <span
                className={`haus__bar${person.isTop ? " is-top" : ""}${bumped === person.id ? " is-bump" : ""}`}
                style={{ height: `${barHeight(points[person.id] ?? 0, max)}px` }}
              />
              <span className="haus__barname">{person.name}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="haus__fair" aria-label="Anteil diese Woche">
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
                  <span>{person.name}</span>
                  <span>
                    <CountUp value={own} className="haus__fairpoints" /> von{" "}
                    {Math.round(person.expectation)}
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

      <div className="haus__list">
        {list.length > 0 ? (
          <ul className="haus__rows">{list.map(row)}</ul>
        ) : (
          <p className="haus__empty">Nichts offen. Der Tag ist frei.</p>
        )}

        {zero.length > 0 ? (
          <section className="haus__zero" aria-label="Ohne Punkte">
            <h2 className="haus__zerotitle">Ohne Punkte</h2>
            <ul className="haus__rows">{zero.map(row)}</ul>
          </section>
        ) : null}
      </div>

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
          sound={sound}
          onClose={() => setOpen(null)}
          onDone={done}
        />
      ) : null}
    </>
  );
}
