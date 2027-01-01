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
import { AREAS } from "@/lib/shell/areas";
import { heroBild } from "@/lib/bild/hero";
import FigurSvg from "@/components/figur/FigurSvg";
import Begruessung from "@/components/begruessung/Begruessung";
import type { FigurWerte } from "@/lib/figur";
import { mitWerten } from "@/lib/i18n/sprache";
import type { StartTexte } from "@/components/start/HandyStart";
import "./desktop-start.css";

/** Die fünf Startkarten kommen aus dem Bereichsmodell in lib/shell/areas.ts. */
const KARTEN = [...AREAS]
  .sort((a, b) => a.order - b.order)
  .map((area, index) => ({
    slug: area.id,
    titel: area.title,
    href: area.href,
    art: area.art,
    aktiv: index === 0,
  }));

const BG = heroBild("/art/keyart/start/heute.jpg");

export default function DesktopStart({
  dateLabel,
  status,
  field,
  figur,
  tagKey,
  personId,
  name,
  zuhause,
  spieleabend,
  texte,
}: {
  dateLabel: string;
  status: string;
  field: string;
  /** Eigene Figur aus der Figuren-Werkstatt (W3). */
  figur?: FigurWerte;
  /** TagKey für die Begrüßung (einmal pro Gerät und Tag). */
  tagKey?: string;
  personId?: string | null;
  name?: string | null;
  /** W4 P4: wer gerade da ist (aus der bestehenden Anwesenheit). */
  zuhause?: Array<{ id: string; name: string; figur: FigurWerte }>;
  /** W5 P3: heute ist Spieleabend. */
  spieleabend?: boolean;
  /** W7 P2: Texte in der gewählten Sprache (Vorgabe Deutsch). */
  texte?: StartTexte;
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
      data-dstart-active={KARTEN[aktiv].slug}
      aria-label={texte?.ariaStart ?? "HausBoard Start"}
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
            <h1 className="dstart__title">{texte?.titel ?? "Heute"}</h1>
            <span className="dstart__rule" aria-hidden="true" />
            <p className="dstart__status" role="status">
              {status}
            </p>
            <p className="dstart__pill" data-dstart-field>
              {field}
            </p>
            {spieleabend ? (
              <p className="dstart__spieleabend" data-dstart-spieleabend>
                {texte?.spieleabend ?? "Spieleabend heute"}
              </p>
            ) : null}
          </div>
        </section>

        <div className="dstart__art">
          <img
            className="dstart__bgimg"
            src={BG.src}
            srcSet={BG.srcSet}
            sizes={BG.sizes}
            width={BG.width}
            height={BG.height}
            alt=""
            decoding="async"
            fetchPriority="high"
          />
          <div className="dstart__artscrim" aria-hidden="true" />
          {figur ? (
            <Link className="dstart__figur" href="/figur" data-dstart-figur aria-label={texte?.figurOeffnen ?? "Figur öffnen"}>
              <span className="dstart__figur-bild" aria-hidden="true">
                <FigurSvg figur={figur} pose="stehen" />
              </span>
              <span className="dstart__figur-name">{texte?.figur ?? "Figur"}</span>
            </Link>
          ) : null}
        </div>
      </div>

      {zuhause && zuhause.length > 0 ? (
        <div className="dstart__zuhause" data-dstart-zuhause aria-label={texte?.zuhause ?? "Zuhause"}>
          <ul className="dstart__zuhause-liste">
            {zuhause.map((person) => (
              <li key={person.id} className="dstart__zuhause-person">
                <span className="dstart__zuhause-figur" aria-hidden="true">
                  <FigurSvg figur={person.figur} pose="stehen" />
                </span>
                <span className="dstart__zuhause-name">{person.name}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <nav className="dstart__stage" aria-label={texte?.bereiche ?? "Bereiche"}>
        <ul className="dstart__row" role="list">
          {KARTEN.map((area, index) => {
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
                      src={heroBild(area.art).src}
                      srcSet={heroBild(area.art).srcSet}
                      sizes="(max-width: 780px) 50vw, 400px"
                      width={1392}
                      height={752}
                      alt=""
                      loading="lazy"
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

      {tagKey && figur ? (
        <Begruessung
          geraet="rechner"
          tagKey={tagKey}
          schluessel={`${personId ?? "gast"}-rechner`}
          personen={[{ id: personId ?? "ich", name: name ?? null, figur }]}
        />
      ) : null}
    </main>
  );
}
