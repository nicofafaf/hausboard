"use client";

/**
 * TV-Seite Sonntag (/tv/sonntag): eigenes Keyart als Vollbild, gleicher Kopf
 * wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und ein
 * ruhiges Feld mit der wichtigsten Zahl. Unten die vorhandenen Einträge des
 * Sonntagsrituals (Abschluss, Rückblick, Budget, Ausblick) als Karten mit
 * eigenem Zeichen, Name und Zustand. Pfeiltasten wechseln mit Umlauf,
 * OK/Enter öffnet den Schritt im Ritual, Zurück (Esc/Backspace) führt über
 * TvBackMemory zum vorherigen Ort oder zum Start. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-sonntag-start.css";

export interface SonntagKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "abschluss" | "rueckblick" | "budget" | "ausblick";
}

const BG = "/art/keyart/start/sonntag-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Schritt; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: SonntagKarte["symbol"] }) {
  return (
    <svg
      className="tvso__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "abschluss" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M16 24.5l5.5 5.5L32 18" />
        </>
      ) : null}
      {art === "rueckblick" ? (
        <>
          <path d="M9 24a15 15 0 1 0 4.4-10.6" />
          <path d="M9 9v6h6" />
          <path d="M24 16v9l6 4" />
        </>
      ) : null}
      {art === "budget" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M30 17a9 9 0 1 0 0 14" />
          <path d="M14 21h12M14 27h12" />
        </>
      ) : null}
      {art === "ausblick" ? (
        <>
          <path d="M7 35h34" />
          <path d="M15 35a9 9 0 0 1 18 0" />
          <path d="M24 12v5M11 19l3.5 3.5M37 19l-3.5 3.5" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvSonntagStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: SonntagKarte[];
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

  /**
   * Zurück über TvBackMemory: zum vorherigen TV-Ort, wenn gerade ein Wechsel
   * innerhalb der App gemerkt wurde; sonst ruhig zum Start. So bleibt der
   * Ausgang am TV immer offen.
   */
  const zurueck = useCallback(() => {
    let vorherFrisch = false;
    let ziel = "";
    try {
      const roh = sessionStorage.getItem("tv:zurueck");
      if (roh) {
        const gemerkt = JSON.parse(roh) as { pfad?: string; ts?: number };
        vorherFrisch =
          typeof gemerkt.pfad === "string" &&
          gemerkt.pfad !== window.location.pathname &&
          typeof gemerkt.ts === "number" &&
          Date.now() - gemerkt.ts < 15_000;
        if (typeof gemerkt.pfad === "string") ziel = gemerkt.pfad;
        sessionStorage.removeItem("tv:zurueck");
      }
    } catch {
      vorherFrisch = false;
    }
    if (vorherFrisch && ziel && window.history.length > 1) {
      // Eigener Rückweg: TvBackMemory überspringt den Popstate, damit ein
      // erneutes Öffnen danach wieder sauber zurückführen kann.
      try {
        sessionStorage.setItem("tv:zurueck:skip", ziel);
      } catch {
        /* Ohne Speicher bleibt der ruhige Rückfall auf /tv. */
      }
      router.back();
    } else {
      router.push("/tv");
    }
  }, [router]);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    } else if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      zurueck();
    }
  }

  return (
    <main
      className="tvso"
      data-tvso-root
      data-tvso-active={karten[aktiv]?.slug ?? ""}
      aria-label="Sonntag am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvso__backdrop" aria-hidden="true">
        <img className="tvso__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvso__scrim" />
      </div>

      <header className="tvso__head">
        <Link href="/tv" className="tvso__brand" data-tvso-home aria-label="HausBoard Start">
          <span className="tvso__mark" aria-hidden="true" />
          <span className="tvso__word">HAUSBOARD</span>
        </Link>
        <time className="tvso__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvso__hero" aria-live="polite">
        <h1 className="tvso__title">{titel}</h1>
        <span className="tvso__rule" aria-hidden="true" />
        <p className="tvso__status" data-tvso-status>
          {status}
        </p>
        <p className="tvso__pill" data-tvso-field>
          {feld}
        </p>
      </section>

      <nav className="tvso__stage" aria-label="Sonntagsritual">
        <ul className="tvso__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvso__item is-active" : "tvso__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvso__card is-active" : "tvso__card"}
                  data-tvso-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvso__top">
                    <Zeichen art={k.symbol} />
                  </span>
                  <span className="tvso__label" data-tvso-label>
                    {k.titel}
                  </span>
                  <span className="tvso__stand" data-tvso-stand>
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
