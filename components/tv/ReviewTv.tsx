"use client";
import { Icon } from "@/components/ui/hb";

import { useEffect, useState } from "react";
import type { WeekSummary } from "@/lib/haushalt/weekSummary";

const SLIDE_MS = 9000;

/** Drei Bilder, aus 3 m lesbar: Zahlen, Liegengebliebenes, Fazit. */
export default function ReviewTv({ summary }: { summary: WeekSummary }) {
  const [slide, setSlide] = useState(0);
  const slides = 3;

  useEffect(() => {
    const timer = setInterval(() => setSlide((current) => (current + 1) % slides), SLIDE_MS);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "PageDown") {
        setSlide((current) => (current + 1) % slides);
      } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
        setSlide((current) => (current - 1 + slides) % slides);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="tvrev">
      <header className="tvrev__head">
        <span className="tvrev__brand"><Icon name="book" size={30} variant="filled" /> HausBoard</span>
        <span className="tvrev__week">Woche {summary.weekKey}</span>
      </header>

      {slide === 0 ? (
        <section className="tvrev__slide" aria-label="Punkte der Woche">
          <h1 className="tvrev__title">Diese Woche</h1>
          <p className="tvrev__lead">
            {summary.totalPoints} Punkte · {summary.totalCount} erledigt
          </p>
          <ul className="tvrev__people">
            {summary.people.map((person) => (
              <li key={person.personId} className="tvrev__person">
                <span>{person.name}</span>
                <strong>{person.points}</strong>
                <span className="tvrev__unit">Punkte</span>
                <span className="tvrev__meta">{person.count} erledigt</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {slide === 1 ? (
        <section className="tvrev__slide" aria-label="Liegen geblieben">
          <h1 className="tvrev__title">Liegen geblieben</h1>
          {summary.left.length === 0 ? (
            <p className="tvrev__lead">Nichts offen geblieben.</p>
          ) : (
            <ul className="tvrev__left">
              {summary.left.map((entry) => (
                <li key={entry.title} className="tvrev__leftrow">
                  <span>{entry.title}</span>
                  <strong>{entry.count}×</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {slide === 2 ? (
        <section className="tvrev__slide" aria-label="Fazit der Woche">
          <h1 className="tvrev__title">
            {summary.bestDay ? summary.bestDay.label : "Keine Einträge"}
          </h1>
          <p className="tvrev__lead">{summary.jokers} Joker · {summary.activeDays} aktive Tage</p>
          <p className="tvrev__fazit">{summary.message}</p>
        </section>
      ) : null}

      <nav className="tvrev__dots" aria-label="Bilder">
        {[0, 1, 2].map((index) => (
          <button
            key={index}
            type="button"
            className={index === slide ? "tvrev__dot is-active" : "tvrev__dot"}
            aria-label={`Bild ${index + 1}`}
            aria-current={index === slide}
            onClick={() => setSlide(index)}
          />
        ))}
      </nav>
    </div>
  );
}
