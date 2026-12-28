"use client";

import { useEffect, useState } from "react";
import { Icon, Leer, SekundaerKnopf, Symbolknopf } from "@/components/ui/hb";
import "./woche-tv.css";
import { heroBild } from "@/lib/bild/hero";

export interface WeekTvView {
  rangeLabel: string;
  winner: string;
  headline: string | null;
  meal: string;
  ranking: {
    personId: string;
    name: string;
    points: number;
    done: number;
    confirmed: number;
    jokers: number;
  }[];
  groups: {
    label: string;
    openCount: number;
    doneCount: number;
    openPoints: number;
  }[];
  totalOpen: number;
  totalDone: number;
  deviceRotation: {
    weekNumber: number;
    entries: { dutyId: string; dutyName: string; personName: string }[];
    free: string;
  };
  waste: { date: string; day: string; label: string }[];
  balance: {
    message: string;
    weeks: number;
    people: { personId: string; name: string; count: number; share: number }[];
  };
  /** Der gespeicherte Wochenzug: pro Person Aufgaben, Punkte und Gerätedienst. */
  zug: {
    weekNumber: number;
    drawId: string | null;
    run: number;
    people: {
      personId: string;
      name: string;
      points: number;
      duty: string;
      hasDuty: boolean;
      tasks: { taskId: string; title: string; points: number; scope: "SHARED" | "PRIVATE" }[];
    }[];
  } | null;
}

const PAGES = ["Woche", "Zug", "Aufgaben", "Müll", "Last"] as const;

export default function WeekTv({
  view,
  bg,
  bgPosition,
}: {
  view: WeekTvView;
  /** Ruhiges Keyart (16:9) hinter der TV-Ansicht, 22 % Deckkraft. */
  bg?: string;
  bgPosition?: string;
}) {
  const [page, setPage] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.key === "ArrowRight" ||
        event.key === "PageDown" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        setPage((current) => Math.min(PAGES.length - 1, current + 1));
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        setPage((current) => Math.max(0, current - 1));
      } else if (event.key === "Home") {
        event.preventDefault();
        setPage(0);
      } else if (event.key === "End") {
        event.preventDefault();
        setPage(PAGES.length - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="wtv" aria-label="Woche am TV">
      {bg ? (
        <div className="wtv__bg" aria-hidden="true">
          <img
            className="wtv__bgimg"
            src={heroBild(bg).src}
            srcSet={heroBild(bg).srcSet}
            sizes="100vw"
            width={heroBild(bg).width}
            height={heroBild(bg).height}
            alt=""
            decoding="async"
            fetchPriority="high"
            style={bgPosition ? { objectPosition: bgPosition } : undefined}
          />
          <div className="wtv__bgscrim" />
        </div>
      ) : null}
      <header className="wtv__head">
        <div>
          <p className="wtv__brand"><Icon name="week" size={28} variant="filled" /> HausBoard · Woche</p>
          <p className="wtv__range">{view.rangeLabel}</p>
        </div>
        <h1 className="wtv__page">{PAGES[page]}</h1>
        <p className="wtv__count">
          {page + 1} / {PAGES.length}
        </p>
      </header>

      <section className="wtv__stage" aria-live="polite">
        {page === 0 ? (
          <>
            <div className="wtv__lead">
              <h2 className="wtv__title">{view.winner}</h2>
              {view.headline ? <p className="wtv__meta">{view.headline}</p> : null}
            </div>
            <ol className="wtv__rank">
              {view.ranking.map((row, index) => (
                <li key={row.personId}>
                  <span className="wtv__place">{index + 1}</span>
                  <span className="wtv__name">{row.name}</span>
                  <span className="wtv__points">{row.points} Punkte</span>
                  <span className="wtv__detail">
                    {row.done} erledigt · {row.confirmed} bestätigt
                    {row.jokers > 0
                      ? ` · ${row.jokers === 1 ? "1 Joker" : `${row.jokers} Joker`}`
                      : ""}
                  </span>
                </li>
              ))}
            </ol>
            <ul className="wtv__devices" aria-label="Geräte-Rotation">
              {view.deviceRotation.entries.map((entry) => (
                <li key={entry.dutyId}>
                  <span className="wtv__devduty">{entry.dutyName}</span>
                  <span className="wtv__devperson">{entry.personName}</span>
                </li>
              ))}
              <li>
                <span className="wtv__devduty">Frei</span>
                <span className="wtv__devperson">{view.deviceRotation.free}</span>
              </li>
            </ul>
            <p className="wtv__meal">Essen diese Woche: {view.meal}</p>
          </>
        ) : null}

        {page === 1 ? (
          <>
            <div className="wtv__lead">
              <h2 className="wtv__title">
                {view.zug?.drawId
                  ? `Wochenzug KW ${view.zug.weekNumber}`
                  : "Wochenzug"}
              </h2>
              {view.zug?.drawId ? (
                <p className="wtv__meta">
                  {view.zug.people.map((person) => `${person.name} ${person.points}`).join(" · ")} Punkte
                </p>
              ) : (
                <p className="wtv__meta">Noch nicht gezogen · Start am Handy unter Zug</p>
              )}
            </div>
            {view.zug?.drawId ? (
              <div className="wtv__zug">
                {view.zug.people.map((person) => (
                  <article key={person.personId} className="wtv__zugcol" data-person={person.personId}>
                    <header className="wtv__zughead">
                      <span className="wtv__zugname">{person.name}</span>
                      <span className="wtv__zugpoints">{person.points} Punkte</span>
                    </header>
                    <ul className="wtv__zugtasks">
                      {person.tasks.map((task) => (
                        <li
                          key={task.taskId}
                          className={task.scope === "PRIVATE" ? "wtv__zugtask is-private" : "wtv__zugtask"}
                        >
                          <span className="wtv__zugtasktitle">{task.title}</span>
                          <span className="wtv__zugtaskmeta">
                            {task.points} Pkt.{task.scope === "PRIVATE" ? " · privat" : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className={person.hasDuty ? "wtv__zugduty" : "wtv__zugduty is-free"}>
                      {person.duty}
                    </p>
                  </article>
                ))}
              </div>
            ) : null}
          </>
        ) : null}

        {page === 2 ? (
          <>
            <div className="wtv__lead">
              <h2 className="wtv__title">
                {view.totalOpen} offen · {view.totalDone} erledigt
              </h2>
            </div>
            <ul className="wtv__groups">
              {view.groups.map((group) => (
                <li key={group.label}>
                  <span className="wtv__groupname">{group.label}</span>
                  <span className="wtv__groupmeta">
                    {group.openCount} offen · {group.openPoints} Punkte ·{" "}
                    {group.doneCount} erledigt
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {page === 3 ? (
          <>
            <div className="wtv__lead">
              <h2 className="wtv__title">Müll diese Woche</h2>
            </div>
            {view.waste.length === 0 ? (
              <Leer title="Keine Abholung diese Woche." text="Der Abholplan ist für diese Woche leer." symbol="trash" />
            ) : (
              <ul className="wtv__rows">
                {view.waste.map((entry) => (
                  <li key={`${entry.date}-${entry.label}`}>
                    <span className="wtv__rowday">
                      {entry.day} {entry.date.slice(8, 10)}.
                    </span>
                    <span className="wtv__rowlabel">{entry.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}

        {page === 4 ? (
          <>
            <div className="wtv__lead">
              <h2 className="wtv__title">Gemeinsame Last</h2>
              <p className="wtv__meta">
                letzte {view.balance.weeks} Wochen · {view.balance.message}
              </p>
            </div>
            <ul className="wtv__rows">
              {view.balance.people.map((person) => (
                <li key={person.personId}>
                  <span className="wtv__rowlabel">{person.name}</span>
                  <span className="wtv__detail">
                    {person.count} erledigt · {Math.round(person.share * 100)} %
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <footer className="wtv__foot">
        <SekundaerKnopf
          type="button"
          className="wtv__step"
          onClick={() => setPage((current) => Math.max(0, current - 1))}
          disabled={page === 0}
        >
          <Icon name="chevron-left" size={28} /> Zurück
        </SekundaerKnopf>
        <div className="wtv__dots" aria-label="Seiten">
          {PAGES.map((label, index) => (
            <Symbolknopf
              key={label}
              symbol="grid"
              size="md"
              label={`Seite ${index + 1}`}
              className={index === page ? "wtv__dot is-active" : "wtv__dot"}
              aria-current={index === page}
              onClick={() => setPage(index)}
            />
          ))}
        </div>
        <p className="wtv__hint">Pfeiltasten wechseln</p>
        <SekundaerKnopf
          type="button"
          className="wtv__step"
          onClick={() => setPage((current) => Math.min(PAGES.length - 1, current + 1))}
          disabled={page === PAGES.length - 1}
        >
          Weiter <Icon name="chevron-right" size={28} />
        </SekundaerKnopf>
      </footer>
    </main>
  );
}
