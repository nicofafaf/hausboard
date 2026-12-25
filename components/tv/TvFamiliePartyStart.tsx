"use client";

/**
 * TV-Seite FamilieParty (/tv/familieparty): eigenes Keyart als Vollbild,
 * gleicher Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich,
 * Status und ein ruhiges Feld mit der wichtigsten Zahl. Unten die vorhandenen
 * FamilieParty-Einträge (FamilieParty, Übungsrunde, Sofortspiel, Wo liegt was?)
 * als Karten mit eigenem Zeichen, Name und Zustand. Pfeiltasten wechseln mit
 * Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace) führt zum Start. Kein
 * Scrollen, keine Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10,
 * #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-familieparty-start.css";

export interface FamiliePartyKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "partie" | "uebung" | "sofort" | "wo";
}

const BG = "/art/keyart/start/familieparty-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Eintrag; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: FamiliePartyKarte["symbol"] }) {
  return (
    <svg
      className="tvfa__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "partie" ? (
        <>
          <rect x="8" y="8" width="32" height="32" rx="6" />
          <circle cx="17" cy="17" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="31" cy="17" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="24" cy="24" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="17" cy="31" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="31" cy="31" r="1.6" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {art === "uebung" ? (
        <>
          <path d="M39 24a15 15 0 1 1-4.4-10.6" />
          <path d="M39 9v6h-6" />
        </>
      ) : null}
      {art === "sofort" ? (
        <>
          <path d="M27 6 12 28h10l-2 14 16-23H26l1-13Z" />
        </>
      ) : null}
      {art === "wo" ? (
        <>
          <path d="M24 43s12-11.5 12-22.5a12 12 0 1 0-24 0C12 31.5 24 43 24 43Z" />
          <circle cx="24" cy="20" r="4" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvFamiliePartyStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: FamiliePartyKarte[];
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
      className="tvfa"
      data-tvfa-root
      data-tvfa-active={karten[aktiv]?.slug ?? ""}
      aria-label="FamilieParty am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvfa__backdrop" aria-hidden="true">
        <img className="tvfa__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvfa__scrim" />
      </div>

      <header className="tvfa__head">
        <Link href="/tv" className="tvfa__brand" data-tvfa-home aria-label="HausBoard Start">
          <span className="tvfa__mark" aria-hidden="true" />
          <span className="tvfa__word">HAUSBOARD</span>
        </Link>
        <time className="tvfa__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvfa__hero" aria-live="polite">
        <h1 className="tvfa__title">{titel}</h1>
        <span className="tvfa__rule" aria-hidden="true" />
        <p className="tvfa__status" data-tvfa-status>
          {status}
        </p>
        <p className="tvfa__pill" data-tvfa-field>
          {feld}
        </p>
      </section>

      <nav className="tvfa__stage" aria-label="FamilieParty">
        <ul className="tvfa__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvfa__item is-active" : "tvfa__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvfa__card is-active" : "tvfa__card"}
                  data-tvfa-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvfa__top">
                    <Zeichen art={k.symbol} />
                  </span>
                  <span className="tvfa__label" data-tvfa-label>
                    {k.titel}
                  </span>
                  <span className="tvfa__stand" data-tvfa-stand>
                    {k.zustand}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}
