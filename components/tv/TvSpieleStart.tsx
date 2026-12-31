"use client";

/**
 * TV-Seite Spiele (/tv/spiele): Der Salon.
 *
 * Hülle (Wortzeichen, Uhr, Datum, Titelblock, Rückweg) kommt aus TvKeyart in
 * klassischen Maßen. Die Bühne ist der Salon: Messingbogen, warmer Schein,
 * sieben Plätze in fester Reihenfolge, je Platz die Figur des Spiels als
 * eigene SVG-Zeichnung mit Medaillon und Siegel. Fokusstart auf dem ersten
 * Platz, Pfeiltasten mit Umlauf, OK/Enter öffnet. Jeder Platz hat seinen
 * kleinen Moment: warmes Licht, Funken beim Einrasten, Figur in AKTIV_BEREIT,
 * beim Öffnen AKTION. Ein Sieg (Rückkehr mit ?sieg=<figur> oder Ereignis
 * hausboard:salon-sieg) zeigt die Figur in SIEG_FREUDE mit Goldstaub.
 * Kein Scrollen, kein Ton am TV, kein Leuchtschein, keine Emojis.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import Figur from "@/components/game/juice/Figur";
import Funken from "@/components/game/juice/Funken";
import Siegel from "@/components/game/juice/Siegel";
import SalonBuehne from "@/components/tv/SalonBuehne";
import "@/components/game/juice/juice.css";
import "./tv-spiele-start.css";
import { heroBild } from "@/lib/bild/hero";
import { FIGUR_NACH_ID, SALON_FIGUREN, figurFuerPlatz, type FigurId, type FigurZustand } from "@/lib/game/figuren";
import { JUICE } from "@/lib/game/juice";

export interface SpieleKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/spiele-detail.jpg";
const SIEG_SPEICHER = "hausboard.salon.sieg";

function istFigurId(wert: unknown): wert is FigurId {
  return typeof wert === "string" && wert in FIGUR_NACH_ID;
}

export interface SpieleWoche {
  kurz: string;
  anzeige: string;
  erfuellt: boolean;
}

export default function TvSpieleStart({
  titel,
  status,
  feld,
  karten,
  spielwoche = null,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: SpieleKarte[];
  spielwoche?: SpieleWoche | null;
}) {
  const [aktiv, setAktiv] = useState(0);
  const [aktion, setAktion] = useState<string | null>(null);
  const [sieg, setSieg] = useState<FigurId | null>(null);
  const [siegRunde, setSiegRunde] = useState(0);
  const [vorhang, setVorhang] = useState(false);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  // Fokus zuerst auf dem ersten Platz (FamilieParty).
  useEffect(() => {
    refs.current[0]?.focus({ preventScroll: true });
  }, []);

  // Vorhang beim Betreten: nur ohne reduzierte Bewegung und nur kurz.
  useEffect(() => {
    const reduziert =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduziert) return;
    setVorhang(true);
    const timer = window.setTimeout(() => setVorhang(false), JUICE.vorhang + 60);
    return () => window.clearTimeout(timer);
  }, []);

  // Sieg-Moment: Rückkehr mit ?sieg=<figur> oder Ereignis aus einem Spiel.
  useEffect(() => {
    const ausloesen = (figur: FigurId) => {
      setSieg(figur);
      setSiegRunde((r) => r + 1);
      const platzIndex = karten.findIndex((k) => figurFuerPlatz(k.slug)?.id === figur);
      if (platzIndex >= 0) {
        aktivRef.current = platzIndex;
        setAktiv(platzIndex);
      }
      const timer = window.setTimeout(() => setSieg(null), JUICE.siegMoment);
      return () => window.clearTimeout(timer);
    };
    let aufraeumen: (() => void) | null = null;
    try {
      const query = new URLSearchParams(window.location.search).get("sieg");
      const gemerkt = sessionStorage.getItem(SIEG_SPEICHER);
      sessionStorage.removeItem(SIEG_SPEICHER);
      const start = istFigurId(query) ? query : istFigurId(gemerkt) ? gemerkt : null;
      if (start) aufraeumen = ausloesen(start);
    } catch {
      /* Ohne Speicher bleibt der ruhige Ablauf. */
    }
    const beiSieg = (event: Event) => {
      const detail = (event as CustomEvent<{ figur?: unknown }>).detail;
      if (!detail || !istFigurId(detail.figur)) return;
      if (aufraeumen) aufraeumen();
      aufraeumen = ausloesen(detail.figur);
    };
    window.addEventListener("hausboard:salon-sieg", beiSieg);
    return () => {
      window.removeEventListener("hausboard:salon-sieg", beiSieg);
      if (aufraeumen) aufraeumen();
    };
  }, [karten]);

  const setzeAktiv = useCallback(
    (index: number, focusDom: boolean) => {
      if (karten.length === 0) return;
      const n = ((index % karten.length) + karten.length) % karten.length;
      aktivRef.current = n;
      setAktiv(n);
      setAktion(null);
      if (focusDom) refs.current[n]?.focus({ preventScroll: true });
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
    } else if (event.key === "Enter" || event.key === " ") {
      const slug = karten[aktivRef.current]?.slug;
      if (slug) zeigeAktion(slug);
    }
  }

  function zeigeAktion(slug: string) {
    setAktion(slug);
    window.setTimeout(() => setAktion((cur) => (cur === slug ? null : cur)), JUICE.figurAktion);
  }

  return (
    <TvKeyart
      page="spiele"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={figurFuerPlatz(karten[aktiv]?.slug ?? "")?.id ?? karten[aktiv]?.slug ?? ""}
      ariaLabel="Spiele am TV: Der Salon"
      stageLabel="Der Salon"
      stageClass="tvs--salon"
      extra={
        spielwoche ? (
          <p className="tvs__woche" data-tvs-woche data-tvs-woche-erfuellt={spielwoche.erfuellt ? "true" : "false"}>
            <span className="tvs__wochemarke">Spielwoche</span> {spielwoche.kurz} ·{" "}
            <strong data-tvs-woche-anzeige>{spielwoche.anzeige}</strong>
          </p>
        ) : undefined
      }
      onKeyDown={beiTaste}
    >
      <div className="tvs" data-salon-root data-salon-figuren={SALON_FIGUREN.length}>
        <SalonBuehne />
        {vorhang ? (
          <div className="tvs__vorhang" data-salon-vorhang aria-hidden="true">
            <span className="tvs__vorhang-teil tvs__vorhang-teil--links" />
            <span className="tvs__vorhang-teil tvs__vorhang-teil--rechts" />
          </div>
        ) : null}
        <ul className="tvs__row" role="list" data-anzahl={karten.length}>
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            const figur = figurFuerPlatz(k.slug);
            const istSieg = Boolean(sieg && figur && sieg === figur.id);
            const zustand: FigurZustand = istSieg
              ? "SIEG_FREUDE"
              : istAktiv
                ? aktion === k.slug
                  ? "AKTION"
                  : "AKTIV_BEREIT"
                : "IDLE";
            return (
              <li
                key={k.slug}
                className={istAktiv ? "tvs__item is-active tvs__platz" : "tvs__item tvs__platz"}
                data-salon-platz={k.slug}
                data-salon-figur={figur?.id ?? ""}
                data-salon-zustand={zustand}
              >
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvs__card is-active" : "tvs__card"}
                  data-tvs-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  aria-label={figur ? `${k.titel}, ${figur.name}` : k.titel}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                  onPointerDown={() => zeigeAktion(k.slug)}
                >
                  <span className="tvs__frame">
                    <img
                      className="tvs__img"
                      src={heroBild(k.art).src}
                      srcSet={heroBild(k.art).srcSet}
                      sizes="(max-width: 899px) 50vw, 480px"
                      width={1392}
                      height={752}
                      alt=""
                      loading={index === 0 ? "eager" : "lazy"}
                      fetchPriority={index === 0 ? "high" : "low"}
                      decoding="async"
                    />
                    <span className="tvs__licht" aria-hidden="true" />
                    {figur ? (
                      <span className="tvs__figur" aria-hidden="true">
                        <Figur figur={figur.id} zustand={zustand} />
                      </span>
                    ) : null}
                    {figur ? (
                      <span className="tvs__siegel" aria-hidden="true">
                        <Siegel art={figur.siegel} groesse={30} />
                      </span>
                    ) : null}
                    {istAktiv && !istSieg ? (
                      <Funken art="funken" ausloeser={aktiv + 1} anzahl={10} seed={index + 3} />
                    ) : null}
                    {istSieg ? <Funken art="goldstaub" ausloeser={siegRunde} seed={index + 11} /> : null}
                  </span>
                  <span className="tvs__label">{k.titel}</span>
                  <span className="tvs__note">{k.text}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </TvKeyart>
  );
}
