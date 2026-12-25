"use client";

/**
 * TV-Seite Übersicht (/tv/uebersicht): eigenes Keyart als Vollbild, gleicher
 * Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status
 * und ein ruhiges Feld mit der wichtigsten Zahl. Unten Karten mit eigenen
 * Bildern für Fernbedienung, FamilieParty, Räume, Ruhebildschirm und Müll.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace)
 * führt zum Start. Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-uebersicht-start.css";

export interface TvKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/tv-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvUebersichtStart({
  titel,
  status,
  feld,
  karten,
  ruhe = false,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: TvKarte[];
  ruhe?: boolean;
}) {
  const router = useRouter();
  const [aktiv, setAktiv] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const restRef = useRef<HTMLElement | null>(null);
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

  // Fokus zuerst auf der ersten Karte; im Ruhebildschirm auf den Schirm selbst,
  // damit Esc/Backspace und jede andere Taste dort ankommen.
  useEffect(() => {
    if (ruhe) {
      restRef.current?.focus({ preventScroll: true });
      return;
    }
    refs.current[0]?.focus({ preventScroll: true });
  }, [ruhe]);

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

  function beiRestTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      router.push("/tv");
      return;
    }
    event.preventDefault();
    router.push("/tv/uebersicht");
  }

  if (ruhe) {
    return (
      <main
        ref={restRef}
        className="tvt tvt--rest"
        data-tvt-root
        data-tvt-rest
        tabIndex={-1}
        aria-label="Ruhebildschirm"
        onKeyDown={beiRestTaste}
        onPointerDown={() => router.push("/tv/uebersicht")}
      >
        <p className="tvt__restclock" data-tvt-restclock>
          {uhr}
        </p>
        <svg
          className="tvt__resthouse"
          viewBox="0 0 220 180"
          fill="none"
          stroke="#c9a227"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M24 92 110 26l86 66" />
          <path d="M44 82v74h132V82" />
          <rect x="96" y="112" width="28" height="44" stroke="#9aa3ad" />
          <rect x="62" y="100" width="22" height="22" stroke="#9aa3ad" />
          <rect x="136" y="100" width="22" height="22" stroke="#9aa3ad" />
        </svg>
      </main>
    );
  }

  return (
    <main
      className="tvt"
      data-tvt-root
      data-tvt-active={karten[aktiv]?.slug ?? ""}
      aria-label="TV am Fernseher"
      onKeyDown={beiTaste}
    >
      <div className="tvt__backdrop" aria-hidden="true">
        <img className="tvt__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvt__scrim" />
      </div>

      <header className="tvt__head">
        <Link href="/tv" className="tvt__brand" data-tvt-home aria-label="HausBoard Start">
          <span className="tvt__mark" aria-hidden="true" />
          <span className="tvt__word">HAUSBOARD</span>
        </Link>
        <time className="tvt__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvt__hero" aria-live="polite">
        <h1 className="tvt__title">{titel}</h1>
        <span className="tvt__rule" aria-hidden="true" />
        <p className="tvt__status">{status}</p>
        <p className="tvt__pill" data-tvt-field>
          {feld}
        </p>
      </section>

      <nav className="tvt__stage" aria-label="TV-Bereiche">
        <ul className="tvt__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvt__item is-active" : "tvt__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvt__card is-active" : "tvt__card"}
                  data-tvt-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvt__frame">
                    <img
                      className="tvt__img"
                      src={k.art}
                      width={1392}
                      height={752}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                  </span>
                  <span className="tvt__label">{k.titel}</span>
                  <span className="tvt__note">{k.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}
