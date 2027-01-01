"use client";

/**
 * TV-Seite Rückblick (/tv/rueckblick): Keyart, Kopf, Datum, Titelblock und
 * Rückweg kommen aus der gemeinsamen Hülle TvKeyart (klassische
 * Keyart-Maße). Die Seite liefert nur Bild, Texte und die drei Einträge der
 * Seite als Karten. Pfeiltasten wechseln mit Umlauf, Enter öffnet, Zurück
 * führt über TvBackMemory zum vorherigen Ort oder zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-rueckblick-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export type RueckblickArt = "punkte" | "offen" | "fazit";

export interface RueckblickKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: RueckblickArt;
}

const BG = "/art/keyart/start/rueckblick-detail.jpg";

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
  const s = sFuer(useSprache());
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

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

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      setzeAktiv(aktivRef.current + 1, true);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      setzeAktiv(aktivRef.current - 1, true);
    }
  }

  return (
    <TvKeyart
      page="rueckblick"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Rückblick am TV")}
      stageLabel={s("Rückblick")}
      onKeyDown={beiTaste}
    >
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
    </TvKeyart>
  );
}
