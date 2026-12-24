"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import CountUp from "@/components/shell/CountUp";
import RoomList from "./RoomList";
import {
  Erfolg,
  Fehler,
  Icon,
  Karte,
  Leer,
  PrimaerKnopf,
  SekundaerKnopf,
} from "@/components/ui/hb";
import DeviceRotation from "./DeviceRotation";
import type { DeviceRotationWeek } from "@/lib/haushalt/deviceRotation";
import TaskSheet, { type SheetTask } from "./TaskSheet";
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
 * Das Haus auf dem Handy: oben die Punkte der Woche (ohne „0 von X“),
 * darunter die offenen Aufgaben in drei klaren Gruppen (Heute, Diese Woche,
 * Ohne Punkte) und zuletzt die Räume. Jede Aufgabe ist in einem Tipp
 * erledigt und gibt sichtbar Antwort.
 */
export default function HouseBoard({
  people,
  todayRows,
  weekRows,
  laterRows,
  zeroRows,
  sentence,
  deviceRotation,
  zug,
  tagTile = null,
  muell = null,
  canWork,
  sound,
  floors,
  activeFloor,
  viewerId,
}: {
  people: BoardPerson[];
  todayRows: BoardRow[];
  weekRows: BoardRow[];
  laterRows: BoardRow[];
  zeroRows: BoardRow[];
  sentence: string;
  deviceRotation: DeviceRotationWeek;
  /** Gespeicherter Wochenzug als fertiger Block (nur für Bewohner). */
  zug?: ReactNode;
  /** Klare Kachel zu „Dein Tag“ (/tag). */
  tagTile?: ReactNode;
  /** Müllkarte mit dem nächsten Termin. */
  muell?: ReactNode;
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
  const [today, setToday] = useState(todayRows);
  const [week, setWeek] = useState(weekRows);
  const [later, setLater] = useState(laterRows);
  const [zero, setZero] = useState(zeroRows);
  const [open, setOpen] = useState<BoardRow | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<
    { kind: "success" | "error"; text: string; row?: BoardRow } | null
  >(null);
  const [fly, setFly] = useState<Fly | null>(null);
  const [bumped, setBumped] = useState<string | null>(null);
  const timers = useRef<number[]>([]);

  // Neue Server-Daten nach dem Erledigen übernehmen.
  useEffect(() => {
    setToday(todayRows);
    setWeek(weekRows);
    setLater(laterRows);
    setZero(zeroRows);
  }, [todayRows, weekRows, laterRows, zeroRows]);

  useEffect(() => {
    armAudio();
    return () => {
      for (const id of timers.current) window.clearTimeout(id);
    };
  }, []);

  const totalPoints = people.reduce((sum, person) => sum + (points[person.id] ?? 0), 0);

  const finish = (taskId: string, personId: string, gained: number) => {
    setToday((current) => current.filter((row) => row.id !== taskId));
    setWeek((current) => current.filter((row) => row.id !== taskId));
    setLater((current) => current.filter((row) => row.id !== taskId));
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
    const text =
      result.message ??
      `${row.title} erledigt${gained > 0 ? ` · +${gained} ${gained === 1 ? "Punkt" : "Punkte"}` : ""}`;
    setFeedback({ kind: "success", text });
    timers.current.push(window.setTimeout(() => setFeedback(null), 4500));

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
    setFeedback(null);
    try {
      const result = await completeTaskQuickAction(row.id, viewerId);
      if (!result.ok) {
        setFeedback({ kind: "error", text: result.message, row });
        return;
      }
      done(row, result);
      router.refresh();
    } catch {
      setFeedback({
        kind: "error",
        text: "Die Aufgabe wurde nicht gespeichert. Versuche es erneut.",
        row,
      });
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
        {row.daysSince !== null && row.daysSince > 0 ? (
          <span>{openSinceLabel(row.daysSince)}</span>
        ) : null}
      </span>
    </>
  );

  const row = (item: BoardRow) => (
    <li key={item.id} data-row={item.id} className="haus__rowitem">
      <Karte
        as="div"
        className={`hausrow-card${item.overdue ? " is-overdue" : ""}${leaving === item.id ? " is-leaving" : ""}`}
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
            <SekundaerKnopf
              type="button"
              className="hausrow__donebtn"
              onClick={() => void quickDone(item)}
              disabled={busy === item.id}
              aria-label={`${item.title} erledigt`}
            >
              <Icon name="check" size={18} />
              {busy === item.id ? "Wird erledigt" : "Erledigt"}
            </SekundaerKnopf>
          </>
        ) : (
          <div className="hausrow__main">{rowContent(item)}</div>
        )}
      </Karte>
    </li>
  );

  const totalTasks = today.length + week.length + later.length + zero.length;

  return (
    <>
      {tagTile}

      <section className="haus__week" aria-labelledby="haus-week-title">
        <header className="haus__sectionhead">
          <h2 className="haus__sectiontitle" id="haus-week-title">
            Diese Woche
          </h2>
          <span className="haus__sectionmeta">
            {totalPoints} {totalPoints === 1 ? "Punkt" : "Punkte"}
          </span>
        </header>
        <ul className="haus__people">
          {people.map((person) => {
            const own = points[person.id] ?? 0;
            const percent = percentOf(own, person.expectation);
            return (
              <li
                key={person.id}
                className={`haus__person${bumped === person.id ? " is-bump" : ""}`}
              >
                <span className="haus__personname">{person.name}</span>
                <span className="haus__fairvalue">
                  <CountUp value={own} className="haus__fairpoints" />
                  <span className="haus__fairunit">
                    {own === 1 ? "Punkt" : "Punkte"}
                  </span>
                </span>
                <span className="haus__fairbar" aria-hidden>
                  <span
                    data-bar={person.id}
                    className={percent >= 1 ? "is-full" : ""}
                    style={{ width: `${Math.min(100, Math.round(percent * 100))}%` }}
                  />
                </span>
              </li>
            );
          })}
        </ul>
        <p className="haus__sentence">
          {totalPoints > 0 ? sentence : "Noch keine Punkte diese Woche."}
        </p>
      </section>

      <DeviceRotation rotation={deviceRotation} />

      {muell}

      {zug}

      <section className="haus__tasks" aria-labelledby="haus-tasks-title">
        <header className="haus__sectionhead">
          <h2 className="haus__sectiontitle" id="haus-tasks-title">
            Offene Aufgaben
          </h2>
          <span className="haus__sectionmeta">
            {totalTasks} {totalTasks === 1 ? "Aufgabe" : "Aufgaben"}
          </span>
        </header>

        {feedback ? (
          feedback.kind === "success" ? (
            <Erfolg title={feedback.text} symbol="trophy" />
          ) : (
            <Fehler
              title={feedback.text}
              action={
                feedback.row ? (
                  <PrimaerKnopf type="button" onClick={() => void quickDone(feedback.row!)}>
                    Erneut
                  </PrimaerKnopf>
                ) : undefined
              }
            />
          )
        ) : null}

        {totalTasks === 0 ? (
          <Leer
            title="Nichts offen."
            text="Der Tag ist frei. Nächster Schritt: Dein Tag oder die Woche ansehen."
            symbol="sun"
            action={<SekundaerKnopf href="/tag">Dein Tag</SekundaerKnopf>}
          />
        ) : null}

        {today.length > 0 ? (
          <section className="haus__group" aria-label="Heute fällig">
            <header className="haus__grouphead">
              <h3 className="haus__grouptitle">Heute fällig</h3>
              <span className="haus__groupcount">{today.length}</span>
            </header>
            <ul className="haus__rows">{today.map(row)}</ul>
          </section>
        ) : null}

        {week.length > 0 ? (
          <section className="haus__group" aria-label="Diese Woche">
            <header className="haus__grouphead">
              <h3 className="haus__grouptitle">Diese Woche</h3>
              <span className="haus__groupcount">{week.length}</span>
            </header>
            <ul className="haus__rows">{week.map(row)}</ul>
          </section>
        ) : null}

        {later.length > 0 ? (
          <section className="haus__group" aria-label="Später">
            <header className="haus__grouphead">
              <h3 className="haus__grouptitle">Später</h3>
              <span className="haus__groupcount">{later.length}</span>
            </header>
            <ul className="haus__rows">{later.map(row)}</ul>
          </section>
        ) : null}

        {zero.length > 0 ? (
          <section className="haus__group haus__group--zero" aria-label="Ohne Punkte">
            <header className="haus__grouphead">
              <h3 className="haus__grouptitle">Ohne Punkte</h3>
              <span className="haus__groupcount">{zero.length}</span>
            </header>
            <ul className="haus__rows">{zero.map(row)}</ul>
          </section>
        ) : null}
      </section>

      <section className="haus__rooms" id="raeume" aria-labelledby="haus-rooms-title">
        <header className="haus__sectionhead">
          <h2 className="haus__sectiontitle" id="haus-rooms-title">
            Räume
          </h2>
          <span className="haus__sectionmeta">Tipp öffnet die Aufgaben</span>
        </header>
        <Karte as="div" className="haus__3dlink-card">
          <Link className="haus__3dlink-inner" href="/haus/3d">
            <span className="haus__3dlink-copy">
              <span className="haus__3dlink-title">
                <Icon name="house3d" size={20} /> Haus in 3D ansehen
              </span>
              <span className="haus__3dlink-meta">
                Vier Ebenen, Räume und Geräte mit echtem Status
              </span>
            </span>
            <Icon name="chevron-right" size={24} className="haus__3dlink-arrow" />
          </Link>
        </Karte>
        <RoomList floors={floors} active={activeFloor} />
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
