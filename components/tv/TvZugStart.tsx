"use client";

/**
 * TV-Seite Wochenzug (/tv/zug): eigenes Keyart als Vollbild, gleicher Kopf wie
 * der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und ein
 * ruhiges Feld mit der wichtigsten Zahl. Unten die vorhandenen Einträge der
 * Seite: die Personen des Wochenzugs aus `loadZugView`, je Karte mit eigenem
 * Zeichen (nach Gerätedienst), Name und Zustand. Pfeiltasten wechseln mit
 * Umlauf, OK/Enter öffnet die Ziehung, Zurück (Esc/Backspace) führt zum
 * vorherigen Ort oder zum Start. Kein Scrollen, keine Tastaturhinweise, kein
 * Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-zug-start.css";

export interface ZugStartKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "spuelen" | "waesche" | "frei";
}

const BG = "/art/keyart/start/zug-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Gerätedienst; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: ZugStartKarte["symbol"] }) {
  return (
    <svg
      className="tvzu__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "spuelen" ? (
        <>
          <circle cx="24" cy="27" r="11" />
          <circle cx="24" cy="27" r="4" />
          <path d="M19 8v4M24 6v6M29 8v4" />
        </>
      ) : null}
      {art === "waesche" ? (
        <>
          <rect x="8" y="6" width="32" height="36" rx="4" />
          <path d="M8 17h32" />
          <circle cx="24" cy="29" r="7" />
          <path d="M17 29a7 7 0 0 1 14 0" />
          <path d="M14 12h1M19 12h1" />
        </>
      ) : null}
      {art === "frei" ? (
        <>
          <path d="M31 8a16 16 0 1 0 9 26A14 14 0 0 1 31 8Z" />
          <path d="M36 14v4M34 16h4" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvZugStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: ZugStartKarte[];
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
      className="tvzu"
      data-tvzu-root
      data-tvzu-active={karten[aktiv]?.slug ?? ""}
      aria-label="Wochenzug am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvzu__backdrop" aria-hidden="true">
        <img className="tvzu__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvzu__scrim" />
      </div>

      <header className="tvzu__head">
        <Link href="/tv" className="tvzu__brand" data-tvzu-home aria-label="HausBoard Start">
          <span className="tvzu__mark" aria-hidden="true" />
          <span className="tvzu__word">HAUSBOARD</span>
        </Link>
        <time className="tvzu__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvzu__hero" aria-live="polite">
        <h1 className="tvzu__title">{titel}</h1>
        <span className="tvzu__rule" aria-hidden="true" />
        <p className="tvzu__status" data-tvzu-status>
          {status}
        </p>
        <p className="tvzu__pill" data-tvzu-field>
          {feld}
        </p>
      </section>

      <nav className="tvzu__stage" aria-label="Personen">
        <ul className="tvzu__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvzu__item is-active" : "tvzu__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvzu__card is-active" : "tvzu__card"}
                  data-tvzu-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvzu__top">
                    <Zeichen art={k.symbol} />
                  </span>
                  <span className="tvzu__label" data-tvzu-label>
                    {k.titel}
                  </span>
                  <span className="tvzu__stand" data-tvzu-stand>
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
