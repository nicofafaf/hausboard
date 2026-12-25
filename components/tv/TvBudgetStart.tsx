"use client";

/**
 * TV-Seite Budget (/tv/budget): eigenes Keyart als Vollbild, gleicher Kopf wie
 * der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und ein
 * ruhiges Feld mit der wichtigsten Zahl. Unten die vorhandenen Budgetposten
 * als Karten mit eigenem Zeichen, Name, Stand und dem, was noch offen ist.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück (Esc/Backspace)
 * führt zum Start. Kein Scrollen, keine Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-budget-start.css";

export interface BudgetKarte {
  slug: string;
  titel: string;
  wert: string;
  meta: string;
  offen: string;
  href: string;
  symbol: "ausgegeben" | "gespart" | "wochenbudget" | "rueckblick";
}

const BG = "/art/keyart/start/budget-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Posten; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: BudgetKarte["symbol"] }) {
  return (
    <svg
      className="tvb__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "ausgegeben" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M29 16a10 10 0 1 0 0 16" />
          <path d="M13 21h12M13 27h12" />
        </>
      ) : null}
      {art === "gespart" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <circle cx="24" cy="24" r="8" />
          <circle cx="24" cy="24" r="1.5" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {art === "wochenbudget" ? (
        <>
          <rect x="8" y="11" width="32" height="29" rx="4" />
          <path d="M8 20h32M16 7v8M32 7v8" />
        </>
      ) : null}
      {art === "rueckblick" ? (
        <>
          <path d="M24 14c-5-3-10-4-16-3v25c6-1 11 0 16 3 5-3 10-4 16-3V11c-6-1-11 0-16 3Z" />
          <path d="M24 14v25" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvBudgetStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: BudgetKarte[];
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
   * Zurück über TvBackMemory: zum vorherigen TV-Ort (etwa der Übersicht), wenn
   * gerade ein Wechsel innerhalb der App gemerkt wurde; sonst ruhig zum Start.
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
      className="tvb"
      data-tvb-root
      data-tvb-active={karten[aktiv]?.slug ?? ""}
      aria-label="Budget am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvb__backdrop" aria-hidden="true">
        <img className="tvb__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvb__scrim" />
      </div>

      <header className="tvb__head">
        <Link href="/tv" className="tvb__brand" data-tvb-home aria-label="HausBoard Start">
          <span className="tvb__mark" aria-hidden="true" />
          <span className="tvb__word">HAUSBOARD</span>
        </Link>
        <time className="tvb__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvb__hero" aria-live="polite">
        <h1 className="tvb__title">{titel}</h1>
        <span className="tvb__rule" aria-hidden="true" />
        <p className="tvb__status" data-tvb-status>
          {status}
        </p>
        <p className="tvb__pill" data-tvb-field>
          {feld}
        </p>
      </section>

      <nav className="tvb__stage" aria-label="Budgetposten">
        <ul className="tvb__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvb__item is-active" : "tvb__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvb__card is-active" : "tvb__card"}
                  data-tvb-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvb__top">
                    <Zeichen art={k.symbol} />
                    <span className="tvb__meta" data-tvb-meta>
                      {k.meta}
                    </span>
                  </span>
                  <span className="tvb__label" data-tvb-label>
                    {k.titel}
                  </span>
                  <span className="tvb__wert" data-tvb-wert>
                    {k.wert}
                  </span>
                  <span className="tvb__offen" data-tvb-offen>
                    {k.offen}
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
