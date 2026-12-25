"use client";

/**
 * TV-Seite Haus (/tv/haus): eigenes Keyart als Vollbild, gleicher Kopf wie
 * der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und ein
 * ruhiges Feld mit der wichtigsten Zahl. Unten die Räume als Karten mit
 * eigenen Bildern und kurzem Zustand.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet den Raum, Zurück
 * (Esc/Backspace) führt zum Start. Kein Scrollen, keine Tastaturhinweise,
 * kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-haus-start.css";

export interface HausKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/haus-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvHausStart({
  titel,
  status,
  gesamt,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  gesamt?: string | null;
  feld: string;
  karten: HausKarte[];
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
      className="tvh"
      data-tvh-root
      data-tvh-active={karten[aktiv]?.slug ?? ""}
      aria-label="Haus am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvh__backdrop" aria-hidden="true">
        <img className="tvh__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvh__scrim" />
      </div>

      <header className="tvh__head">
        <Link href="/tv" className="tvh__brand" data-tvh-home aria-label="HausBoard Start">
          <span className="tvh__mark" aria-hidden="true" />
          <span className="tvh__word">HAUSBOARD</span>
        </Link>
        <time className="tvh__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvh__hero" aria-live="polite">
        <h1 className="tvh__title">{titel}</h1>
        <span className="tvh__rule" aria-hidden="true" />
        <p className="tvh__status">{status}</p>
        {gesamt ? (
          <p className="tvh__total" data-tvh-total>
            {gesamt}
          </p>
        ) : null}
        <p className="tvh__pill" data-tvh-field>
          {feld}
        </p>
      </section>

      <nav className="tvh__stage" aria-label="Räume">
        <ul className="tvh__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvh__item is-active" : "tvh__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvh__card is-active" : "tvh__card"}
                  data-tvh-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvh__frame">
                    <img
                      className="tvh__img"
                      src={k.art}
                      width={1392}
                      height={752}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvh__label">{k.titel}</span>
                  <span className="tvh__note">{k.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}
