"use client";

/**
 * TV-Seite Bühne (/tv/buehne): eigenes Keyart als Vollbild, gleicher Kopf wie
 * der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und ein
 * ruhiges Feld mit der wichtigsten Zahl. Unten die vorhandenen Einträge der
 * Seite (Heute, Essen, Haus, TV, Spiele, Übersicht) als Karten mit eigenem
 * Zeichen, Name und Zustand. Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet,
 * Zurück (Esc/Backspace) führt zum vorherigen Ort oder zum Start. Kein
 * Scrollen, keine Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10,
 * #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-buehne-start.css";

export interface BuehneStartKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "heute" | "essen" | "haus" | "tv" | "spiele" | "uebersicht";
}

const BG = "/art/keyart/start/buehne-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Eintrag; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: BuehneStartKarte["symbol"] }) {
  return (
    <svg
      className="tvbh__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "heute" ? (
        <>
          <rect x="8" y="10" width="32" height="30" rx="4" />
          <path d="M8 19h32M16 6v8M32 6v8" />
          <path d="M16 27h4M24 27h4M32 27h0M16 34h4M24 34h4" />
        </>
      ) : null}
      {art === "essen" ? (
        <>
          <path d="M8 24h32a16 16 0 0 1-32 0Z" />
          <path d="M6 24h36M20 10c0 3-2 3-2 6M28 10c0 3-2 3-2 6" />
        </>
      ) : null}
      {art === "haus" ? (
        <>
          <path d="M6 24 24 8l18 16" />
          <path d="M12 24v16h24V24" />
          <path d="M20 40V30h8v10" />
        </>
      ) : null}
      {art === "tv" ? (
        <>
          <rect x="6" y="10" width="36" height="24" rx="4" />
          <path d="M24 34v6M16 42h16" />
        </>
      ) : null}
      {art === "spiele" ? (
        <>
          <path d="M15 9h18v9a9 9 0 0 1-18 0V9Z" />
          <path d="M15 13H9v4a5 5 0 0 0 6 5M33 13h6v4a5 5 0 0 1-6 5" />
          <path d="M24 27v8M16 41h16" />
        </>
      ) : null}
      {art === "uebersicht" ? (
        <>
          <rect x="8" y="8" width="14" height="14" rx="2" />
          <rect x="26" y="8" width="14" height="14" rx="2" />
          <rect x="8" y="26" width="14" height="14" rx="2" />
          <rect x="26" y="26" width="14" height="14" rx="2" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvBuehneStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: BuehneStartKarte[];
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
   * Zurück: den vorherigen Ort im TV-Fluss gehen, wenn das TV-Layout gerade
   * einen Wechsel innerhalb der App gemerkt hat; sonst ruhig zum Start. So
   * bleibt der Ausgang am TV immer offen und führt nie ins Leere.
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
      className="tvbh"
      data-tvbh-root
      data-tvbh-active={karten[aktiv]?.slug ?? ""}
      aria-label="Bühne am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvbh__backdrop" aria-hidden="true">
        <img className="tvbh__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvbh__scrim" />
      </div>

      <header className="tvbh__head">
        <Link href="/tv" className="tvbh__brand" data-tvbh-home aria-label="HausBoard Start">
          <span className="tvbh__mark" aria-hidden="true" />
          <span className="tvbh__word">HAUSBOARD</span>
        </Link>
        <time className="tvbh__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvbh__hero" aria-live="polite">
        <h1 className="tvbh__title">{titel}</h1>
        <span className="tvbh__rule" aria-hidden="true" />
        <p className="tvbh__status" data-tvbh-status>
          {status}
        </p>
        <p className="tvbh__pill" data-tvbh-field>
          {feld}
        </p>
      </section>

      <nav className="tvbh__stage" aria-label="Bereiche">
        <ul className="tvbh__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvbh__item is-active" : "tvbh__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvbh__card is-active" : "tvbh__card"}
                  data-tvbh-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvbh__top">
                    <Zeichen art={k.symbol} />
                  </span>
                  <span className="tvbh__label" data-tvbh-label>
                    {k.titel}
                  </span>
                  <span className="tvbh__stand" data-tvbh-stand>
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
