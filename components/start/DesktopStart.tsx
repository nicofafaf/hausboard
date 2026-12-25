"use client";

/**
 * Start am Rechner (breites Fenster ab 1024 px): Keyart heute.jpg als großes
 * Bild rechts, links der Textblock auf dunklem Grund (Wortzeichen mit
 * Messing-Raute, Uhr, Datum, großes „Heute“ in Serifenschrift, Messingstrich,
 * Statussatz, Messingfeld). Darunter die fünf Bereiche als Karten mit
 * denselben Keyarts und Namen im Bild. Die aktive Karte ist hell mit
 * 2-px-Messingrand, die übrigen ruhig abgedunkelt. Mouse-Hover und
 * Pfeiltasten wechseln mit Umlauf, Enter öffnet. Farben nur #0b0d10, #c9a227,
 * #f2efe9, #9aa3ad, kein Leuchtschein. Schmale Fenster zeigen HandyStart.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import "./desktop-start.css";

interface DesktopArea {
  slug: "heute" | "essen" | "haus" | "tv" | "spiele";
  titel: string;
  href: string;
  art: string;
  aktiv?: boolean;
}

const AREAS: DesktopArea[] = [
  { slug: "heute", titel: "Start", href: "/", art: "/art/keyart/start/heute.jpg", aktiv: true },
  { slug: "essen", titel: "Essen", href: "/essen", art: "/art/keyart/start/essen.jpg" },
  { slug: "haus", titel: "Haus", href: "/haus", art: "/art/keyart/start/haus.jpg" },
  { slug: "tv", titel: "TV", href: "/fernbedienung", art: "/art/keyart/start/tv.jpg" },
  { slug: "spiele", titel: "Spiele", href: "/bereich/spiele", art: "/art/keyart/start/spiele.jpg" },
];

const BG = "/art/keyart/start/heute.jpg";

export default function DesktopStart({
  dateLabel,
  status,
  field,
}: {
  dateLabel: string;
  status: string;
  field: string;
}) {
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  const setzeAktiv = useCallback((index: number, focusDom: boolean) => {
    const n = ((index % AREAS.length) + AREAS.length) % AREAS.length;
    aktivRef.current = n;
    setAktiv(n);
    if (focusDom) refs.current[n]?.focus({ preventScroll: true });
  }, []);

  // Pfeiltasten wechseln mit Umlauf, Enter öffnet die aktive Karte auch dann,
  // wenn der Fokus noch nicht auf einer Karte steht. Nur am Rechner aktiv.
  useEffect(() => {
    function beiTaste(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const first = refs.current[0];
      if (!first || first.offsetParent === null) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        setzeAktiv(aktivRef.current + 1, true);
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        setzeAktiv(aktivRef.current - 1, true);
      } else if (event.key === "Enter") {
        // Liegt der Fokus auf einer Karte, öffnet der Link selbst.
        if (target?.closest?.("[data-dstart-card]")) return;
        event.preventDefault();
        refs.current[aktivRef.current]?.click();
      }
    }
    window.addEventListener("keydown", beiTaste);
    return () => window.removeEventListener("keydown", beiTaste);
  }, [setzeAktiv]);

  return (
    <main
      className="dstart"
      data-dstart
      data-dstart-active={AREAS[aktiv].slug}
      aria-label="HausBoard Start"
    >
      <div className="dstart__top">
        <section className="dstart__hero">
          <header className="dstart__head">
            <p className="dstart__brand">
              <span className="dstart__mark" aria-hidden="true" />
              <span className="dstart__word">HAUSBOARD</span>
            </p>
            <TvClock className="dstart__clock" />
          </header>

          <div className="dstart__copy">
            <p className="dstart__date">{dateLabel}</p>
            <h1 className="dstart__title">Heute</h1>
            <span className="dstart__rule" aria-hidden="true" />
            <p className="dstart__status" role="status">
              {status}
            </p>
            <p className="dstart__pill" data-dstart-field>
              {field}
            </p>
          </div>
        </section>

        <div className="dstart__art">
          <img className="dstart__bgimg" src={BG} alt="" decoding="async" />
          <div className="dstart__artscrim" aria-hidden="true" />
        </div>
      </div>

      <nav className="dstart__stage" aria-label="Bereiche">
        <ul className="dstart__row" role="list">
          {AREAS.map((area, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={area.slug} className={istAktiv ? "dstart__item is-active" : "dstart__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={area.href}
                  className={istAktiv ? "dstart__card is-active" : "dstart__card"}
                  data-dstart-card={area.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={area.aktiv ? "page" : undefined}
                  onMouseEnter={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="dstart__frame">
                    <img
                      className="dstart__img"
                      src={area.art}
                      width={1392}
                      height={752}
                      alt=""
                      loading="eager"
                      decoding="async"
                    />
                    <span className="dstart__label">{area.titel}</span>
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
