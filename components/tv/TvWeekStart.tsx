"use client";

import { useEffect, useState } from "react";
import { logoutTvAction } from "@/lib/authActions";
import {
  WEEK_START_PAGES,
  leftDaysLabel,
  type WeekStartScreen,
} from "@/lib/haushalt/weekStartScreen";
import { speak, stopSpeaking } from "@/lib/tv/speech";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";

const PAGE_TITLES = ["Nächste Woche", "Liegen geblieben", "Müll", "Tage"];

/**
 * Eigener Sonntagsbildschirm. Vier Seiten, mit den Pfeilen der Fernbedienung
 * oder den Knöpfen unten. Kein Ton, außer der TV-Melder ist an.
 */
export default function TvWeekStart({
  view,
  soundEnabled,
  soundAllowed,
  volume,
}: {
  view: WeekStartScreen;
  soundEnabled: boolean;
  soundAllowed: boolean;
  volume: number;
}) {
  const [page, setPage] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        event.preventDefault();
        setPage((current) => Math.min(WEEK_START_PAGES - 1, current + 1));
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        event.preventDefault();
        setPage((current) => Math.max(0, current - 1));
      } else if (event.key === "Home") {
        setPage(0);
      } else if (event.key === "End") {
        setPage(WEEK_START_PAGES - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Eine Stimme pro Wochenstart. Ohne TV-Melder bleibt es still.
  useEffect(() => {
    if (!soundEnabled || !soundAllowed || !view.soundLine) return;
    const key = `hb-tv-weekstart:${view.monday}`;
    try {
      if (window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key, "1");
    } catch {
      // Ohne Speicher bleibt es bei einem Satz pro Seitenaufbau.
    }
    speak(view.soundLine, volume);
    return () => stopSpeaking();
  }, [soundEnabled, soundAllowed, view.soundLine, view.monday, volume]);

  return (
    <div className="tvws tvframe">
      <TvFace topic="heute" />
      <header className="tvws__head tvframe__head">
        <p className="tvws__brand">
          <span><Icon name="sun" size={30} variant="filled" /> HausBoard</span>
          <strong>Wochenstart</strong>
        </p>
        <p className="tvws__when">{view.rangeLabel}</p>
        <p className="tvws__count">
          {page + 1} / {WEEK_START_PAGES}
        </p>
        <TvClock />
        <form action={logoutTvAction}>
          <SekundaerKnopf type="submit" className="tvws__logout">
            Abmelden
          </SekundaerKnopf>
        </form>
      </header>

      <main className="tvws__stage" aria-live="polite" data-page={page + 1}>
        <h1 className="tvws__title">{PAGE_TITLES[page]}</h1>

        {page === 0 ? (
          <ul className="tvws-people">
            {view.people.map((person) => (
              <li key={person.personId} className="tvws-person">
                <span className="tvws-person__name">{person.name}</span>
                <span className="tvws-person__tasks">
                  {person.tasks.length === 0
                    ? "nichts"
                    : `${person.taskCount} ${person.taskCount === 1 ? "Aufgabe" : "Aufgaben"} · ${person.tasks
                        .map((task) => task.title)
                        .join(" · ")}`}
                </span>
                {person.personId === "shared" ? null : (
                  <span className="tvws-person__points">
                    {person.points} {person.points === 1 ? "Punkt" : "Punkte"} letzte Woche
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : null}

        {page === 1 ? (
          view.left.length === 0 ? (
            <p className="tvws__quiet">Nichts liegen geblieben.</p>
          ) : (
            <ul className="tvws-list">
              {view.left.map((entry) => (
                <li key={entry.title} className="tvws-list__row">
                  <span className="tvws-list__name">{entry.title}</span>
                  <span className="tvws-list__meta">
                    {entry.areaName === entry.title
                      ? leftDaysLabel(entry.days)
                      : `${entry.areaName} · ${leftDaysLabel(entry.days)}`}
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : null}

        {page === 2 ? (
          view.waste.length === 0 ? (
            <p className="tvws__quiet">Keine Abholung nächste Woche.</p>
          ) : (
            <ul className="tvws-list">
              {view.waste.map((entry) => (
                <li key={`${entry.date}-${entry.label}`} className="tvws-waste">
                  <span className="tvws-waste__day">
                    {entry.day} {entry.date.slice(8, 10)}.
                  </span>
                  <span className="tvws-waste__label">{entry.label}</span>
                </li>
              ))}
            </ul>
          )
        ) : null}

        {page === 3 ? (
          <>
            {view.days.length === 0 ? (
              <p className="tvws__quiet">Keine Tage nächste Woche.</p>
            ) : (
              <ul className="tvws-list">
                {view.days.map((entry) => (
                  <li key={`${entry.date}-${entry.headline}`} className="tvws-days">
                    <span className="tvws-days__day">
                      {entry.day} {entry.date.slice(8, 10)}.
                    </span>
                    <span className="tvws-days__text">{entry.headline}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="tvws__good">Gute Woche.</p>
          </>
        ) : null}
      </main>

      <footer className="tvws__nav">
        <button
          type="button"
          className="tvws__step"
          onClick={() => setPage((current) => Math.max(0, current - 1))}
          disabled={page === 0}
        >
          Zurück
        </button>
        <div className="tvws__dots" aria-label="Seiten">
          {Array.from({ length: WEEK_START_PAGES }, (_, index) => (
            <button
              key={index}
              type="button"
              className={index === page ? "tvws__dot is-active" : "tvws__dot"}
              aria-label={`Seite ${index + 1}`}
              aria-current={index === page}
              onClick={() => setPage(index)}
            />
          ))}
        </div>
        <button
          type="button"
          className="tvws__step"
          onClick={() => setPage((current) => Math.min(WEEK_START_PAGES - 1, current + 1))}
          disabled={page === WEEK_START_PAGES - 1}
        >
          Weiter
        </button>
      </footer>
    </div>
  );
}
