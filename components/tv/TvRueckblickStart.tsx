"use client";

/**
 * TV-Seite Rückblick (/tv/rueckblick): eigenes Keyart als Vollbild, gleicher
 * Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status
 * zur Woche und ein ruhiges Feld mit der wichtigsten Zahl. Unten die drei
 * vorhandenen Einträge der Seite (Punkte, Offen geblieben, Fazit) als Karten
 * mit eigenem Zeichen, Name und Zustand. Pfeiltasten wechseln mit Umlauf,
 * Enter öffnet den Start am TV, Zurück (Esc/Backspace) führt über
 * TvBackMemory zum vorherigen Ort oder zum Start. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-rueckblick-start.css";

export type RueckblickArt = "punkte" | "offen" | "fazit";

export interface RueckblickKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: RueckblickArt;
}

const BG = "/art/keyart/start/rueckblick-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Eintrag; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: RueckblickArt }) {
  return (
    <svg
      className="tvrb__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "punkte" ? (
        <>
          <circle cx="24" cy="19" r="11" />
          <path d="M24 13l2 4 4.5.6-3.2 3.1.8 4.5-4.1-2.2-4.1 2.2.8-4.5-3.2-3.1 4.5-.6z" />
          <path d="M18 29l-3 11 9-5 9 5-3-11" />
        </>
      ) : null}
      {art === "offen" ? (
        <>
          <path d="M14 9h20M14 39h20" />
          <path d="M16 9c0 8 8 11 8 15s-8 7-8 15" />
          <path d="M32 9c0 8-8 11-8 15s8 7 8 15" />
          <path d="M19 34h10" />
        </>
      ) : null}
      {art === "fazit" ? (
        <>
          <path d="M13 40V9" />
          <path d="M13 10h20l-4 7 4 7H13" />
          <path d="M9 40h9" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvRueckblickStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: RueckblickKarte[];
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
      className="tvrb"
      data-tvrb-root
      data-tvrb-active={karten[aktiv]?.slug ?? ""}
      aria-label="Rückblick am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvrb__backdrop" aria-hidden="true">
        <img className="tvrb__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvrb__scrim" />
      </div>

      <header className="tvrb__head">
        <Link href="/tv" className="tvrb__brand" data-tvrb-home aria-label="HausBoard Start">
          <span className="tvrb__mark" aria-hidden="true" />
          <span className="tvrb__word">HAUSBOARD</span>
        </Link>
        <time className="tvrb__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvrb__hero" aria-live="polite">
        <h1 className="tvrb__title">{titel}</h1>
        <span className="tvrb__rule" aria-hidden="true" />
        <p className="tvrb__status" data-tvrb-status>
          {status}
        </p>
        <p className="tvrb__pill" data-tvrb-field>
          {feld}
        </p>
      </section>

      <nav className="tvrb__stage" aria-label="Rückblick">
        <ul className="tvrb__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvrb__item is-active" : "tvrb__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvrb__card is-active" : "tvrb__card"}
                  data-tvrb-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvrb__top">
                    <Zeichen art={k.symbol} />
                  </span>
                  <span className="tvrb__label" data-tvrb-label>
                    {k.titel}
                  </span>
                  <span className="tvrb__stand" data-tvrb-stand>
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
