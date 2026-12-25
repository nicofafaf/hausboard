"use client";

/**
 * Gemeinsame Keyart-Hülle der TV-Funktionsseiten: vollflächiges Keyart mit
 * dunklem Verlauf links und unten, oben links HAUSBOARD mit Messing-Raute, oben
 * rechts die Uhr, links kleines Messing-Datum, großer Serifentitel,
 * Messingstrich, ein Satz Status, ruhiges Feld mit 1-px-Messingkante. Unten
 * der Inhalt (Karten mit Goldfokus) und optional eine Fußzeile.
 *
 * Esc und Backspace führen über TvBackMemory zur vorherigen Seite zurück:
 * war es ein Wechsel innerhalb der App, geht es dorthin zurück, sonst ruhig
 * zum Start /tv. Farben nur #0b0d10, #c9a227, #f2efe9, #9aa3ad. Text ab 28 px,
 * Ziele ab 56 px, Kontrast ab 4,5:1, kein Scrollen, kein Leuchtschein.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useCallback, useEffect, useState, type KeyboardEvent } from "react";
import "./tv-keyart.css";

/** Merkt sich den Rückweg wie TvPackStart/TvSonntagStart (TvBackMemory). */
export function useTvKeyartBack(): () => void {
  const router = useRouter();
  return useCallback(() => {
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
}

export function uhrzeitJetzt(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export function datumKurzJetzt(): string {
  const weekday = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "long",
  }).format(new Date());
  const dayMonth = new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date());
  return `${weekday}, ${dayMonth}`;
}

export interface TvKeyartProps {
  /** Kennung der Seite, z. B. "box", "sammlung", "duell", "zug", "sonntag", "abend". */
  page: string;
  /** Großer Serifentitel links. */
  titel: string;
  /** Ein Satz Status unter dem Messingstrich. */
  status: string;
  /** Ruhiges Feld mit 1-px-Messingkante. */
  feld: string;
  /** Vollflächiges Keyart (vorhandenes Bild der Mutterseite). */
  bg: string;
  /** Datenkennung der aktiven Karte für Prüfungen. */
  aktiv?: string;
  ariaLabel: string;
  stageLabel?: string;
  stageClass?: string;
  /** Inhalt unten: Karten, Schritte, Bühne. */
  children: ReactNode;
  /** Leise Fußzeile (Hinweis, Navigation). */
  footer?: ReactNode;
  /** Zusätzliche Tastaturbehandlung der Seite (Pfeile, Enter, Leertaste). */
  onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
}

export default function TvKeyart({
  page,
  titel,
  status,
  feld,
  bg,
  aktiv = "",
  ariaLabel,
  stageLabel,
  stageClass,
  children,
  footer,
  onKeyDown,
}: TvKeyartProps) {
  const [uhr, setUhr] = useState("--:--");
  const [datum, setDatum] = useState("");
  const zurueck = useTvKeyartBack();

  useEffect(() => {
    const tick = () => {
      setUhr(uhrzeitJetzt());
      setDatum(datumKurzJetzt());
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      zurueck();
    }
  }

  const stageProps = stageLabel ? { "aria-label": stageLabel } : {};

  return (
    <main
      className="tvka"
      data-tvka-root
      data-tvka-page={page}
      data-tvka-active={aktiv}
      aria-label={ariaLabel}
      onKeyDown={beiTaste}
    >
      <div className="tvka__backdrop" aria-hidden="true">
        <img className="tvka__bgimg" src={bg} alt="" decoding="async" loading="eager" />
        <div className="tvka__scrim" />
      </div>

      <header className="tvka__head">
        <Link href="/tv" className="tvka__brand" data-tvka-home aria-label="HausBoard Start">
          <span className="tvka__mark" aria-hidden="true" />
          <span className="tvka__word">HAUSBOARD</span>
        </Link>
        <time className="tvka__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvka__hero" aria-live="polite">
        <p className="tvka__date" data-tvka-date>
          {datum}
        </p>
        <h1 className="tvka__title">{titel}</h1>
        <span className="tvka__rule" aria-hidden="true" />
        <p className="tvka__status" data-tvka-status>
          {status}
        </p>
        <p className="tvka__pill" data-tvka-field>
          {feld}
        </p>
      </section>

      <section className={stageClass ? `tvka__stage ${stageClass}` : "tvka__stage"} {...stageProps}>
        {children}
      </section>

      {footer ? <footer className="tvka__foot">{footer}</footer> : null}
    </main>
  );
}
