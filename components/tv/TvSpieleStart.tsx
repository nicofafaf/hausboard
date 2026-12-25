"use client";

/**
 * TV-Seite Spiele (/tv/spiele): eigenes Keyart als Vollbild, gleicher Kopf
 * wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und
 * ein ruhiges Feld mit der wichtigsten Zahl. Unten die Spiele als Karten mit
 * eigenen Bildern und kurzem Zustand.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace)
 * führt zum Start. Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-spiele-start.css";

export interface SpieleKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/spiele-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvSpieleStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: SpieleKarte[];
}) {
  const router = useRouter();
  const [aktiv, setAktiv] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

  useEffect(() => {
    const tick = () => setUhr(uhrzeit());
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Fokus zuerst auf der ersten Karte.
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (karten.length === 0) return;
      const n = ((index % karten.length) + karten.length) % karten.length;
      aktivRef.current = n;
      setAktiv(n);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
    },
    [karten.length],
  );

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    } else if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      router.push("/tv");
    }
  }

  return (
    <main
      className="tvs"
      data-tvs-root
      data-tvs-active={karten[aktiv]?.slug ?? ""}
      aria-label="Spiele am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvs__backdrop" aria-hidden="true">
        <img className="tvs__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvs__scrim" />
      </div>

      <header className="tvs__head">
        <Link href="/tv" className="tvs__brand" data-tvs-home aria-label="HausBoard Start">
          <span className="tvs__mark" aria-hidden="true" />
          <span className="tvs__word">HAUSBOARD</span>
        </Link>
        <time className="tvs__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvs__hero" aria-live="polite">
        <h1 className="tvs__title">{titel}</h1>
        <span className="tvs__rule" aria-hidden="true" />
        <p className="tvs__status">{status}</p>
        <p className="tvs__pill" data-tvs-field>
          {feld}
        </p>
      </section>

      <nav className="tvs__stage" aria-label="Spiele">
        <ul className="tvs__row" role="list">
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
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvs__frame">
                    <img
                      className="tvs__img"
                      src={k.art}
                      width={1392}
                      height={752}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvs__label">{k.titel}</span>
                  <span className="tvs__note">{k.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}
