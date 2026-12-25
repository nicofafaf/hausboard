"use client";

/**
 * TV-Startbildschirm (/tv): ein ruhiges Hauptmenü mit einer Reihe.
 * Die gewählte Karte ist groß und hell, alle anderen bleiben klein und dunkel.
 * Fokus liegt auf der aktiven Karte; Pfeiltasten (links/rechts/oben/unten)
 * wechseln mit Umlauf, OK/Enter öffnet. Kein Scrollen, keine Tastenhinweise.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { BuehneKarte } from "./Buehne";
import "./tv-start.css";

export default function TvStart({ karten }: { karten: BuehneKarte[] }) {
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);
  const karte = karten[Math.min(aktiv, Math.max(karten.length - 1, 0))];

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Beim Laden liegt der Fokus auf der ersten Karte.
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const geheZu = useCallback(
    (index: number) => {
      if (karten.length === 0) return;
      const n = ((index % karten.length) + karten.length) % karten.length;
      aktivRef.current = n;
      setAktiv(n);
      refs.current[n]?.focus({ preventScroll: true });
    },
    [karten.length],
  );

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      geheZu(aktivRef.current + 1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      geheZu(aktivRef.current - 1);
    }
  }

  return (
    <main className="tvs" data-tvs-root data-tvs-active={karte?.slug ?? ""} onKeyDown={beiTaste}>
      <div className="tvs__backdrop" aria-hidden="true">
        <div className="tvs__bg" key={karte?.bg ?? ""} data-tvs-bg>
          <img className="tvs__bgimg" src={karte?.bg ?? ""} alt="" decoding="async" />
        </div>
        <div className="tvs__scrim" />
      </div>

      <header className="tvs__head">
        <p className="tvs__brand">
          <span className="tvs__mark" aria-hidden="true" />
          HausBoard
        </p>
      </header>

      <div className="tvs__stage">
        <ul className="tvs__row" role="list" aria-label="Bereiche">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvs__item is-active" : "tvs__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvs__card is-active" : "tvs__card"}
                  data-tvs-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  onFocus={() => setAktiv(index)}
                >
                  <span className="tvs__frame">
                    <img
                      className="tvs__img"
                      src={k.art}
                      width={768}
                      height={1024}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvs__label">
                    <span className="tvs__title">{k.titel}</span>
                    <span className="tvs__hint">{k.hinweis}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <footer className="tvs__foot" data-tvs-foot>
        <p className="tvs__cue">Pfeiltasten wählen · OK öffnet</p>
      </footer>
    </main>
  );
}
