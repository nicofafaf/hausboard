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
import { heroBild } from "@/lib/bild/hero";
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

export function datumLangJetzt(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date());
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
  /**
   * Mehrere Keyart-Ebenen mit weichem Wechsel (nur Startseite): jede Ebene
   * wird als eigenes Bild gestapelt, die aktive liegt oben.
   */
  bgs?: Array<{ src: string; slug?: string; aktiv?: boolean }>;
  /** Große klassische Keyart-Seiten mit weiterem Rand und großer Serifenschrift. */
  klassisch?: boolean;
  /**
   * Kompakter Kopf in einer Zeile (für /tv/spiele): links Titel mit Datum,
   * rechts Uhrzeit und Feld. Ohne HAUSBOARD-Leiste und ohne Statuszeile.
   */
  kopfZeile?: boolean;
  /** Ziel der Marke oben links (Standard /tv; Startseite /tv/koppeln). */
  homeHref?: string;
  homeLabel?: string;
  /**
   * Wohin der Fokus auf /tv nach dem Rückweg (Esc/Backspace) gehört, z. B.
   * "uebersicht" für den Einstieg „Übersicht öffnen“. Wird nur beim Rückweg
   * gemerkt und vom Start wieder gelesen.
   */
  backFocus?: string;
  /** Datenkennung der aktiven Karte für Prüfungen. */
  aktiv?: string;
  /** Zusätzliche Zeile zwischen Status und Feld (z. B. Haus-Gesamtzahl). */
  extra?: ReactNode;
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
  bgs,
  klassisch = false,
  kopfZeile = false,
  homeHref = "/tv",
  homeLabel = "HausBoard Start",
  backFocus,
  aktiv = "",
  extra,
  ariaLabel,
  stageLabel,
  stageClass,
  children,
  footer,
  onKeyDown,
}: TvKeyartProps) {
  const [uhr, setUhr] = useState("--:--");
  const [datum, setDatum] = useState("");
  const zurueckRoh = useTvKeyartBack();
  const zurueck = useCallback(() => {
    if (backFocus) {
      try {
        sessionStorage.setItem("tv:fokus", backFocus);
      } catch {
        /* Ohne Speicher bleibt der ruhige Standardfokus. */
      }
    }
    zurueckRoh();
  }, [backFocus, zurueckRoh]);

  useEffect(() => {
    const tick = () => {
      setUhr(uhrzeitJetzt());
      setDatum(klassisch ? datumLangJetzt() : datumKurzJetzt());
    };
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, [klassisch]);

  // Rückweg auch dann, wenn kein Inhalt den Fokus hält (z. B. Leerzustand).
  // In der Capture-Phase am Fenster, damit der Rückweg Vorrang vor dem
  // allgemeinen TvKeys-Zurück (feste Bühne) hat und nicht doppelt auslöst.
  useEffect(() => {
    const beiFensterTaste = (event: globalThis.KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key !== "Escape" && event.key !== "Backspace") return;
      const el = event.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      zurueck();
    };
    window.addEventListener("keydown", beiFensterTaste, true);
    return () => window.removeEventListener("keydown", beiFensterTaste, true);
  }, [zurueck]);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      zurueck();
    }
  }

  const stageProps = stageLabel ? { "aria-label": stageLabel } : {};
  const bgBild = heroBild(bg);

  return (
    <main
      className="tvka"
      data-tvka-root
      data-tvka-page={page}
      data-tvka-active={aktiv}
      data-tvka-klassisch={klassisch ? "true" : undefined}
      aria-label={ariaLabel}
      onKeyDown={beiTaste}
    >
      <div className="tvka__backdrop" aria-hidden="true">
        {bgs && bgs.length > 0 ? (
          bgs.map((ebene, index) => (
            <div
              key={`${ebene.slug ?? ebene.src}-${index}`}
              className={ebene.aktiv ? "tvka__bg is-active" : "tvka__bg"}
              data-tvka-bg={ebene.aktiv ? "true" : undefined}
              data-tvka-bg-card={ebene.slug ?? ebene.src}
            >
              <img
                className="tvka__bgimg"
                src={heroBild(ebene.src).src}
                srcSet={heroBild(ebene.src).srcSet}
                sizes="100vw"
                width={heroBild(ebene.src).width}
                height={heroBild(ebene.src).height}
                alt=""
                decoding="async"
                loading={ebene.aktiv ? "eager" : "lazy"}
                fetchPriority={ebene.aktiv ? "high" : undefined}
              />
            </div>
          ))
        ) : (
          <img
            className="tvka__bgimg"
            src={bgBild.src}
            srcSet={bgBild.srcSet}
            sizes="100vw"
            width={bgBild.width}
            height={bgBild.height}
            alt=""
            decoding="async"
            loading="eager"
            fetchPriority="high"
          />
        )}
        <div className="tvka__scrim" />
      </div>

      {kopfZeile ? (
        <header className="tvka__kopfzeile">
          <div className="tvka__kopf-links">
            <h1 className="tvka__title" data-tvka-title>
              {titel}
            </h1>
            <p className="tvka__date" data-tvka-date>
              {datum}
            </p>
          </div>
          <div className="tvka__kopf-rechts">
            <time className="tvka__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
              {uhr}
            </time>
            <p className="tvka__pill" data-tvka-field>
              {feld}
            </p>
          </div>
        </header>
      ) : (
        <>
          <header className="tvka__head">
            <Link href={homeHref} className="tvka__brand" data-tvka-home aria-label={homeLabel}>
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
            <h1 className="tvka__title" data-tvka-title>
              {titel}
            </h1>
            <span className="tvka__rule" aria-hidden="true" />
            <p className="tvka__status" data-tvka-status>
              {status}
            </p>
            {extra}
            <p className="tvka__pill" data-tvka-field>
              {feld}
            </p>
          </section>
        </>
      )}

      <section className={stageClass ? `tvka__stage ${stageClass}` : "tvka__stage"} {...stageProps}>
        {children}
      </section>

      {footer ? <footer className="tvka__foot">{footer}</footer> : null}
    </main>
  );
}
