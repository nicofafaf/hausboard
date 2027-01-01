"use client";

/**
 * TV-Seite Sonntag (/tv/sonntag): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die Karten des Sonntagsrituals.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet den Schritt im Ritual.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-sonntag-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface SonntagKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "abschluss" | "rueckblick" | "budget" | "ausblick";
}

const BG = "/art/keyart/start/sonntag-detail.jpg";

/** Eigene Messingzeichen je Schritt; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: SonntagKarte["symbol"] }) {
  return (
    <svg
      className="tvso__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "abschluss" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M16 24.5l5.5 5.5L32 18" />
        </>
      ) : null}
      {art === "rueckblick" ? (
        <>
          <path d="M9 24a15 15 0 1 0 4.4-10.6" />
          <path d="M9 9v6h6" />
          <path d="M24 16v9l6 4" />
        </>
      ) : null}
      {art === "budget" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M30 17a9 9 0 1 0 0 14" />
          <path d="M14 21h12M14 27h12" />
        </>
      ) : null}
      {art === "ausblick" ? (
        <>
          <path d="M7 35h34" />
          <path d="M15 35a9 9 0 0 1 18 0" />
          <path d="M24 12v5M11 19l3.5 3.5M37 19l-3.5 3.5" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvSonntagStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: SonntagKarte[];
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
      page="sonntag-start"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Sonntag am TV")}
      stageLabel={s("Sonntagsritual")}
      onKeyDown={beiTaste}
    >
      <ul className="tvso__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvso__item is-active" : "tvso__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvso__card is-active" : "tvso__card"}
                data-tvso-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvso__top">
                  <Zeichen art={k.symbol} />
                </span>
                <span className="tvso__label" data-tvso-label>
                  {k.titel}
                </span>
                <span className="tvso__stand" data-tvso-stand>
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
