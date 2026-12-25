"use client";

/**
 * TV-Seite Erinnerung (/tv/erinnerung): eigenes Keyart als Vollbild, gleicher
 * Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status
 * (was heute oder morgen ansteht) und ein ruhiges Feld mit der wichtigsten
 * Zahl. Unten die vorhandenen Erinnerungen (Mülltermine) als Karten mit
 * eigenem Zeichen, Name und Zustand (Zeit, wer, offen oder erledigt). Ohne
 * Erinnerungen steht dort ein ruhiger, klarer Satz. Pfeiltasten wechseln mit
 * Umlauf, Enter öffnet den Abend-Blick, Zurück (Esc/Backspace) führt über
 * TvBackMemory zum vorherigen Ort oder zum Start. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-erinnerung-start.css";

export type ErinnerungArt =
  | "rest"
  | "bio"
  | "papier"
  | "gelb"
  | "schadstoff"
  | "sonstiges";

export interface ErinnerungKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: ErinnerungArt;
}

const BG = "/art/keyart/start/erinnerung-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Eigene Messingzeichen je Müllsorte; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: ErinnerungArt }) {
  return (
    <svg
      className="tver__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "rest" ? (
        <>
          <path d="M9 16h30" />
          <path d="M13 16l2 22h18l2-22" />
          <path d="M19 16v-5h10v5" />
          <path d="M20 23v9M28 23v9" />
        </>
      ) : null}
      {art === "bio" ? (
        <>
          <path d="M24 39V21" />
          <path d="M24 24c0-8 5-13 13-13 0 8-5 13-13 13z" />
          <path d="M24 31c0-6-4-10-11-10 0 6 4 10 11 10z" />
          <path d="M13 39h22" />
        </>
      ) : null}
      {art === "papier" ? (
        <>
          <path d="M13 8h16l7 7v25H13z" />
          <path d="M29 8v7h7" />
          <path d="M18 23h12M18 29h12M18 35h8" />
        </>
      ) : null}
      {art === "gelb" ? (
        <>
          <path d="M19 9l2 6M24 8v6M29 9l-2 6" />
          <path d="M14 15h20l4 24H10z" />
          <path d="M18 27c1.5 4 10.5 4 12 0" />
        </>
      ) : null}
      {art === "schadstoff" ? (
        <>
          <path d="M24 7l16 28H8z" />
          <path d="M24 19v9" />
          <path d="M24 33v.5" />
        </>
      ) : null}
      {art === "sonstiges" ? (
        <>
          <rect x="10" y="12" width="28" height="26" rx="3" />
          <path d="M10 20h28" />
          <path d="M18 12V8h12v4" />
          <path d="M22 26h4M24 24v4" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvErinnerungStart({
  titel,
  status,
  feld,
  karten,
  leer,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: ErinnerungKarte[];
  /** Ruhiger, klarer Satz, wenn nichts ansteht. */
  leer: string;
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

  // Ohne Karten hält keine Karte den Fokus: Zurück muss trotzdem ankommen.
  useEffect(() => {
    if (karten.length > 0) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Backspace") {
        event.preventDefault();
        zurueck();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [karten.length, zurueck]);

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
      className="tver"
      data-tver-root
      data-tver-active={karten[aktiv]?.slug ?? ""}
      aria-label="Erinnerung am TV"
      onKeyDown={beiTaste}
    >
      <div className="tver__backdrop" aria-hidden="true">
        <img className="tver__bgimg" src={BG} alt="" decoding="async" />
        <div className="tver__scrim" />
      </div>

      <header className="tver__head">
        <Link href="/tv" className="tver__brand" data-tver-home aria-label="HausBoard Start">
          <span className="tver__mark" aria-hidden="true" />
          <span className="tver__word">HAUSBOARD</span>
        </Link>
        <time className="tver__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tver__hero" aria-live="polite">
        <h1 className="tver__title">{titel}</h1>
        <span className="tver__rule" aria-hidden="true" />
        <p className="tver__status" data-tver-status>
          {status}
        </p>
        <p className="tver__pill" data-tver-field>
          {feld}
        </p>
      </section>

      {karten.length === 0 ? (
        <section className="tver__stage tver__stage--leer" aria-label="Erinnerungen">
          <p className="tver__leer" data-tver-leer>
            {leer}
          </p>
        </section>
      ) : (
        <nav className="tver__stage" aria-label="Erinnerungen">
          <ul className="tver__row" role="list">
            {karten.map((k, index) => {
              const istAktiv = index === aktiv;
              return (
                <li key={k.slug} className={istAktiv ? "tver__item is-active" : "tver__item"}>
                  <Link
                    ref={(el) => {
                      refs.current[index] = el;
                    }}
                    href={k.href}
                    className={istAktiv ? "tver__card is-active" : "tver__card"}
                    data-tver-card={k.slug}
                    data-active={istAktiv ? "true" : "false"}
                    aria-current={istAktiv ? "true" : undefined}
                    onFocus={() => {
                      if (aktivRef.current !== index) setzeAktiv(index, false);
                    }}
                  >
                    <span className="tver__top">
                      <Zeichen art={k.symbol} />
                    </span>
                    <span className="tver__label" data-tver-label>
                      {k.titel}
                    </span>
                    <span className="tver__stand" data-tver-stand>
                      {k.zustand}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </main>
  );
}
