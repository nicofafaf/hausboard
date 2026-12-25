"use client";

/**
 * TV-Seite Kistenstaffel (/tv/kisten): eigenes Keyart als Vollbild, gleicher
 * Kopf wie der Start (Wortzeichen, Uhr), links Titel, Messingstrich, Status
 * und ein ruhiges Feld mit der wichtigsten Zahl. Unten die Kisten der Staffel
 * als Karten mit eigener Kistenzeichnung, Name, Stand und dem, was sie bringt.
 * Sichtbar sind vier Karten; die Pfeiltasten führen mit Umlauf durch alle
 * sieben und schieben das Fenster mit. OK/Enter öffnet die aktive Karte,
 * Zurück (Esc/Backspace) führt zum Start. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import ChestArt from "@/components/kisten/ChestArt";
import type { ChestId } from "@/lib/kisten/staffel";
import "./tv-kisten-start.css";

export interface KistenKarte {
  slug: ChestId;
  titel: string;
  stand: string;
  bringt: string;
  href: string;
}

const BG = "/art/keyart/start/kisten-detail.jpg";
/** So viele Karten stehen gleichzeitig im Fenster. */
const FENSTER = 4;

function uhrzeit(): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: "Europe/Berlin",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

export default function TvKistenStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: KistenKarte[];
}) {
  const router = useRouter();
  const [aktiv, setAktiv] = useState(0);
  const [uhr, setUhr] = useState("--:--");
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);
  const fokusAusstehend = useRef(false);

  useEffect(() => {
    const tick = () => setUhr(uhrzeit());
    tick();
    const id = window.setInterval(tick, 10_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    aktivRef.current = aktiv;
    // Erst wenn das Fenster die neue Karte zeigt, bekommt sie den Fokus.
    if (fokusAusstehend.current) {
      fokusAusstehend.current = false;
      refs.current[aktiv]?.focus({ preventScroll: true });
    }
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
      fokusAusstehend.current = focusDom;
      setAktiv(n);
    },
    [karten.length],
  );

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    } else if (event.key === "Escape" || event.key === "Backspace") {
      event.preventDefault();
      router.push("/tv");
    }
  }

  // Das Fenster folgt der aktiven Karte; am Rand bleibt es stehen.
  const anfang =
    karten.length <= FENSTER ? 0 : Math.min(Math.max(0, aktiv - (FENSTER - 1)), karten.length - FENSTER);

  return (
    <main
      className="tvks"
      data-tvks-root
      data-tvks-active={karten[aktiv]?.slug ?? ""}
      aria-label="Kistenstaffel am TV"
      onKeyDown={beiTaste}
    >
      <div className="tvks__backdrop" aria-hidden="true">
        <img className="tvks__bgimg" src={BG} alt="" decoding="async" />
        <div className="tvks__scrim" />
      </div>

      <header className="tvks__head">
        <Link href="/tv" className="tvks__brand" data-tvks-home aria-label="HausBoard Start">
          <span className="tvks__mark" aria-hidden="true" />
          <span className="tvks__word">HAUSBOARD</span>
        </Link>
        <time className="tvks__clock" dateTime={uhr} aria-label={`Uhrzeit ${uhr}`}>
          {uhr}
        </time>
      </header>

      <section className="tvks__hero" aria-live="polite">
        <h1 className="tvks__title">{titel}</h1>
        <span className="tvks__rule" aria-hidden="true" />
        <p className="tvks__status" data-tvks-status>
          {status}
        </p>
        <p className="tvks__pill" data-tvks-field>
          {feld}
        </p>
      </section>

      <nav className="tvks__stage" aria-label="Kisten der Staffel">
        <ul className="tvks__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            const imFenster = index >= anfang && index < anfang + FENSTER;
            return (
              <li
                key={k.slug}
                className={`tvks__item${istAktiv ? " is-active" : ""}${imFenster ? "" : " is-out"}`}
              >
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvks__card is-active" : "tvks__card"}
                  data-tvks-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvks__top">
                    <span className="tvks__art" aria-hidden="true">
                      <ChestArt chestId={k.slug} state="zu" />
                    </span>
                  </span>
                  <span className="tvks__label" data-tvks-label>
                    {k.titel}
                  </span>
                  <span className="tvks__stand" data-tvks-stand>
                    {k.stand}
                  </span>
                  <span className="tvks__bringt" data-tvks-bringt>
                    {k.bringt}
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
