"use client";

/**
 * TV-Seite Pack (/tv/pack): eigenes Keyart als Vollbild, gleicher Kopf wie
 * der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status (was zu
 * packen ist, für welchen Tag) und ein ruhiges Feld mit der wichtigsten Zahl.
 * Unten die vorhandenen Einträge (die sieben Tageskarten des Wochenpacks) als
 * Karten mit eigenem Zeichen, Name und Zustand (Gericht oder „Noch
 * verdeckt“). Ohne Pack steht dort ein ruhiger, klarer Satz. Pfeiltasten
 * wechseln mit Umlauf, Enter öffnet die Kiste, Zurück (Esc/Backspace) führt
 * über TvBackMemory zum vorherigen Ort oder zum Start. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-pack-start.css";

export interface PackKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  /** Wochentag als Zahl: 0 = Montag bis 6 = Sonntag. */
  tag: number;
}

const BG = "/art/keyart/start/pack-detail.jpg";

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

/** Römische Tageszeichen I–VII als eigene Linien, 0 = Montag (I). */
const ROEMISCH: string[] = [
  "M3 10V38",
  "M3 10V38M9 10V38",
  "M3 10V38M9 10V38M15 10V38",
  "M3 10V38M13 10L19 38M25 10L19 38",
  "M2 10L8 38M14 10L8 38",
  "M2 10L8 38M14 10L8 38M19 10V38",
  "M2 10L8 38M14 10L8 38M19 10V38M25 10V38",
];
const ROEMISCH_W: number[] = [6, 12, 18, 28, 16, 22, 28];

function Zeichen({ tag }: { tag: number }) {
  const i = ((tag % 7) + 7) % 7;
  const x = (48 - ROEMISCH_W[i]) / 2;
  return (
    <svg
      className="tvpa__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ROEMISCH[i]} transform={`translate(${x} 0)`} />
    </svg>
  );
}

export default function TvPackStart({
  titel,
  status,
  feld,
  karten,
  leer,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: PackKarte[];
  /** Ruhiger, klarer Satz, wenn kein Pack ansteht. */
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
      className="tvpa"
      data-tvpa-root
      data-tvpa-active={karten[aktiv]?.slug ?? ""}
      aria-label="Pack am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvpa__backdrop" aria-hidden="true">
        <img className="tvpa__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvpa__scrim" />
      </div>

      <header className="tvpa__head">
        <Link href="/tv" className="tvpa__brand" data-tvpa-home aria-label="HausBoard Start">
          <span className="tvpa__mark" aria-hidden="true" />
          <span className="tvpa__word">HAUSBOARD</span>
        </Link>
        <time className="tvpa__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvpa__hero" aria-live="polite">
        <h1 className="tvpa__title">{titel}</h1>
        <span className="tvpa__rule" aria-hidden="true" />
        <p className="tvpa__status" data-tvpa-status>
          {status}
        </p>
        <p className="tvpa__pill" data-tvpa-field>
          {feld}
        </p>
      </section>

      {karten.length === 0 ? (
        <section className="tvpa__stage tvpa__stage--leer" aria-label="Pack">
          <p className="tvpa__leer" data-tvpa-leer>
            {leer}
          </p>
        </section>
      ) : (
        <nav className="tvpa__stage" aria-label="Tageskarten">
          <ul className="tvpa__row" role="list">
            {karten.map((k, index) => {
              const istAktiv = index === aktiv;
              return (
                <li key={k.slug} className={istAktiv ? "tvpa__item is-active" : "tvpa__item"}>
                  <Link
                    ref={(el) => {
                      refs.current[index] = el;
                    }}
                    href={k.href}
                    className={istAktiv ? "tvpa__card is-active" : "tvpa__card"}
                    data-tvpa-card={k.slug}
                    data-active={istAktiv ? "true" : "false"}
                    aria-current={istAktiv ? "true" : undefined}
                    onFocus={() => {
                      if (aktivRef.current !== index) setzeAktiv(index, false);
                    }}
                  >
                    <span className="tvpa__top">
                      <Zeichen tag={k.tag} />
                    </span>
                    <span className="tvpa__label" data-tvpa-label>
                      {k.titel}
                    </span>
                    <span className="tvpa__stand" data-tvpa-stand>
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
