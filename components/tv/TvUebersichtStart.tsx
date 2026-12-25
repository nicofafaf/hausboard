"use client";

/**
 * TV-Seite Übersicht (/tv/uebersicht): eigenes Keyart als Vollbild, gleicher
 * Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status
 * und ein ruhiges Feld mit der wichtigsten Zahl. Unten die Karten: in der
 * ersten Reihe die bisherigen Bereiche mit eigenen Bildern (Fernbedienung,
 * FamilieParty, Räume, Ruhebildschirm, Müll), in der zweiten Reihe die weiteren
 * TV-Seiten mit eigenem Linienzeichen (Sonntag, Erinnerung, Pack, Zug, Budget,
 * Chronik).
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace)
 * führt zum Start. Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-uebersicht-start.css";

export type UebersichtSymbol =
  | "sonntag"
  | "erinnerung"
  | "pack"
  | "zug"
  | "budget"
  | "chronik";

export interface TvKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  /** Eigenes Bild für die erste Reihe. */
  art?: string;
  /** Eigenes Linienzeichen für die zweite Reihe. */
  symbol?: UebersichtSymbol;
}

/** Eigene Messingzeichen der weiteren TV-Seiten; reine Linien. */
function Zeichen({ art }: { art: UebersichtSymbol }) {
  return (
    <svg
      className="tvt__gsymbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "sonntag" ? (
        <>
          <path d="M8 38h32" />
          <circle cx="24" cy="22" r="8" />
          <path d="M24 6v5M9 13l4 4M39 13l-4 4M4 26h4M40 26h4" />
        </>
      ) : null}
      {art === "erinnerung" ? (
        <>
          <path d="M12 33c3-3 4-6 4-12a8 8 0 0 1 16 0c0 6 1 9 4 12z" />
          <path d="M20 38a4 4 0 0 0 8 0" />
          <path d="M24 8V6" />
        </>
      ) : null}
      {art === "pack" ? (
        <>
          <path d="M11 17h26l-2 23H13z" />
          <path d="M18 17v-4a6 6 0 0 1 12 0v4" />
          <path d="M17 25h14" />
        </>
      ) : null}
      {art === "zug" ? (
        <>
          <path d="M10 18h28l-6-6" />
          <path d="M38 30H10l6 6" />
        </>
      ) : null}
      {art === "budget" ? (
        <>
          <circle cx="24" cy="24" r="16" />
          <path d="M30 17a9 9 0 1 0 0 14" />
          <path d="M15 21h11M15 27h11" />
        </>
      ) : null}
      {art === "chronik" ? (
        <>
          <path d="M24 13c-4-3-9-4-14-4v24c5 0 10 1 14 4 4-3 9-4 14-4V9c-5 0-10 1-14 4z" />
          <path d="M24 13v24" />
          <path d="M15 18h4M15 24h4M29 18h4M29 24h4" />
        </>
      ) : null}
    </svg>
  );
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
          {karten.map((k, index) => ({ k, index })).filter(({ k }) => Boolean(k.art)).map(({ k, index }) => {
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
        <ul className="tvt__row tvt__row--zeichen" role="list">
          {karten.map((k, index) => ({ k, index })).filter(({ k }) => !k.art).map(({ k, index }) => {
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
                  <span className="tvt__frame tvt__frame--zeichen">
                    <Zeichen art={k.symbol ?? "sonntag"} />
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
