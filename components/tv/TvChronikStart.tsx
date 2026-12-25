"use client";

/**
 * TV-Seite Chronik (/tv/chronik): eigenes Keyart als Vollbild, gleicher Kopf
 * wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status und
 * ein ruhiges Feld mit der wichtigsten Zahl. Unten die letzten Einträge der
 * Hauschronik als Karten mit Messingzeichen, Gericht, Person, Kiste und
 * Zeitpunkt. Die Einträge werden wie bisher alle 5 Sekunden nachgeladen.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet die Kistenstaffel,
 * Zurück (Esc/Backspace) führt zum Start. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein.
 * Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import "./tv-chronik-start.css";

export interface ChronikKarte {
  id: string;
  recipeName: string;
  personName: string;
  chestLabel: string;
  drawnAt: string;
}

const BG = "/art/keyart/start/chronik-detail.jpg";
const VISIBLE = 4;
const POLL_MS = 5000;
const ZIEL = "/tv/kisten";

function uhrzeitJetzt(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function tagInBerlin(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function datumLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function zeitLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

export default function TvChronikStart({
  titel,
  wocheAb,
  eintraege: start,
}: {
  titel: string;
  wocheAb: string;
  eintraege: ChronikKarte[];
}) {
  const router = useRouter();
  const [eintraege, setEintraege] = useState(start);
  const [aktiv, setAktiv] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

  const sichtbar = eintraege.slice(0, VISIBLE);
  const aktivIndex = sichtbar.length === 0 ? 0 : Math.min(aktiv, sichtbar.length - 1);

  useEffect(() => {
    const tick = () => setUhr(uhrzeitJetzt());
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  // Letzte Einträge alle 5 Sekunden nachladen, wie die bisherige Chronik.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/chronik", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as { entries?: ChronikKarte[] };
        if (alive && Array.isArray(data.entries)) setEintraege(data.entries);
      } catch {
        // Kein Netz: der letzte Stand bleibt stehen.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  useEffect(() => {
    aktivRef.current = aktivIndex;
  }, [aktivIndex]);

  // Fokus zuerst auf der ersten Karte.
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (sichtbar.length === 0) return;
      const n = ((index % sichtbar.length) + sichtbar.length) % sichtbar.length;
      aktivRef.current = n;
      setAktiv(n);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
    },
    [sichtbar.length],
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

  const dieseWoche = eintraege.filter((entry) => tagInBerlin(entry.drawnAt) >= wocheAb).length;
  const status =
    eintraege.length === 0
      ? "Noch kein mythischer Zug."
      : dieseWoche === 0
        ? "Diese Woche kein Eintrag."
        : dieseWoche === 1
          ? "Diese Woche 1 Eintrag."
          : `Diese Woche ${dieseWoche} Einträge.`;
  const feld =
    eintraege.length === 0
      ? "0 Einträge"
      : eintraege.length === 1
        ? "1 Eintrag"
        : `${eintraege.length} Einträge`;

  return (
    <main
      className="tvc"
      data-tvc-root
      data-tvc-active={sichtbar[aktivIndex]?.id ?? ""}
      aria-label="Chronik am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvc__backdrop" aria-hidden="true">
        <img className="tvc__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvc__scrim" />
      </div>

      <header className="tvc__head">
        <Link href="/tv" className="tvc__brand" data-tvc-home aria-label="HausBoard Start">
          <span className="tvc__mark" aria-hidden="true" />
          <span className="tvc__word">HAUSBOARD</span>
        </Link>
        <time className="tvc__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvc__hero" aria-live="polite">
        <h1 className="tvc__title">{titel}</h1>
        <span className="tvc__rule" aria-hidden="true" />
        <p className="tvc__status" data-tvc-status>
          {status}
        </p>
        <p className="tvc__pill" data-tvc-field>
          {feld}
        </p>
      </section>

      <nav className="tvc__stage" aria-label="Letzte Einträge">
        {sichtbar.length === 0 ? (
          <div className="tvc__empty" data-tvc-empty>
            <svg
              className="tvc__crown"
              viewBox="0 0 64 48"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 38 4 14l14 12L32 8l14 18 14-12-2 24Z" />
              <path d="M8 42h48" />
            </svg>
            <p className="tvc__emptytext">Noch kein mythischer Zug.</p>
            <p className="tvc__emptyhint">Ein Mythic-Schlüssel öffnet die Mythic-Kiste.</p>
          </div>
        ) : (
          <ul
            className="tvc__row"
            role="list"
            style={{ gridTemplateColumns: `repeat(${sichtbar.length}, minmax(0, 1fr))` }}
          >
            {sichtbar.map((entry, index) => {
              const istAktiv = index === aktivIndex;
              return (
                <li key={entry.id} className={istAktiv ? "tvc__item is-active" : "tvc__item"}>
                  <Link
                    ref={(el) => {
                      refs.current[index] = el;
                    }}
                    href={ZIEL}
                    className={istAktiv ? "tvc__card is-active" : "tvc__card"}
                    data-tvc-card={entry.id}
                    data-active={istAktiv ? "true" : "false"}
                    aria-current={istAktiv ? "true" : undefined}
                    onFocus={() => {
                      if (aktivRef.current !== index) setzeAktiv(index, false);
                    }}
                  >
                    <span className="tvc__top">
                      <svg
                        className="tvc__crown"
                        viewBox="0 0 64 48"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M6 38 4 14l14 12L32 8l14 18 14-12-2 24Z" />
                        <path d="M8 42h48" />
                      </svg>
                      <span className="tvc__chest">{entry.chestLabel}</span>
                    </span>
                    <span className="tvc__dish" data-tvc-dish>
                      {entry.recipeName}
                    </span>
                    <span className="tvc__who">Gezogen von {entry.personName}</span>
                    <span className="tvc__when">
                      <span className="tvc__date">{datumLabel(entry.drawnAt)}</span>
                      <span className="tvc__time">{zeitLabel(entry.drawnAt)}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </main>
  );
}
