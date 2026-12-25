"use client";

/**
 * TV-Seite Müll (/tv/muell): eigenes Keyart als Vollbild, gleicher Kopf wie
 * der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und ein
 * ruhiges Feld mit der wichtigsten Zahl. Unten die nächsten Abholungen je
 * Sorte als Karten mit eigenem Bild, Wochentag und Tagen.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace)
 * führt zum Start. Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-muell-start.css";

export interface MuellKarte {
  slug: string;
  titel: string;
  wann: string;
  tage: string | null;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/muell-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvMuellStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: MuellKarte[];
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
      className="tvmu"
      data-tvmu-root
      data-tvmu-active={karten[aktiv]?.slug ?? ""}
      aria-label="Müll am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvmu__backdrop" aria-hidden="true">
        <img className="tvmu__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvmu__scrim" />
      </div>

      <header className="tvmu__head">
        <Link href="/tv" className="tvmu__brand" data-tvmu-home aria-label="HausBoard Start">
          <span className="tvmu__mark" aria-hidden="true" />
          <span className="tvmu__word">HAUSBOARD</span>
        </Link>
        <time className="tvmu__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvmu__hero" aria-live="polite">
        <h1 className="tvmu__title">{titel}</h1>
        <span className="tvmu__rule" aria-hidden="true" />
        <p className="tvmu__status" data-tvmu-status>
          {status}
        </p>
        <p className="tvmu__pill" data-tvmu-field>
          {feld}
        </p>
      </section>

      <nav className="tvmu__stage" aria-label="Nächste Abholungen">
        <ul className="tvmu__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvmu__item is-active" : "tvmu__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvmu__card is-active" : "tvmu__card"}
                  data-tvmu-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvmu__frame">
                    <img
                      className="tvmu__img"
                      src={k.art}
                      width={1392}
                      height={752}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvmu__label">{k.titel}</span>
                  <span className="tvmu__note" data-tvmu-wann>
                    {k.wann}
                  </span>
                  {k.tage ? (
                    <span className="tvmu__days" data-tvmu-tage>
                      {k.tage}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}
