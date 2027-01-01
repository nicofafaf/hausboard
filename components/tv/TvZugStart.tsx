"use client";

/**
 * TV-Seite Wochenzug (/tv/zug): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die Karten der Personen des Wochenzugs.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet die Ziehung.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-zug-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface ZugStartKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "spuelen" | "waesche" | "frei";
}

const BG = "/art/keyart/start/zug-detail.jpg";

/** Eigene Messingzeichen je Gerätedienst; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: ZugStartKarte["symbol"] }) {
  return (
    <svg
      className="tvzu__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "spuelen" ? (
        <>
          <circle cx="24" cy="27" r="11" />
          <circle cx="24" cy="27" r="4" />
          <path d="M19 8v4M24 6v6M29 8v4" />
        </>
      ) : null}
      {art === "waesche" ? (
        <>
          <rect x="8" y="6" width="32" height="36" rx="4" />
          <path d="M8 17h32" />
          <circle cx="24" cy="29" r="7" />
          <path d="M17 29a7 7 0 0 1 14 0" />
          <path d="M14 12h1M19 12h1" />
        </>
      ) : null}
      {art === "frei" ? (
        <>
          <path d="M31 8a16 16 0 1 0 9 26A14 14 0 0 1 31 8Z" />
          <path d="M36 14v4M34 16h4" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvZugStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: ZugStartKarte[];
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
      page="zug-start"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Wochenzug am TV")}
      stageLabel={s("Personen")}
      onKeyDown={beiTaste}
    >
      <ul className="tvzu__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvzu__item is-active" : "tvzu__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvzu__card is-active" : "tvzu__card"}
                data-tvzu-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvzu__top">
                  <Zeichen art={k.symbol} />
                </span>
                <span className="tvzu__label" data-tvzu-label>
                  {k.titel}
                </span>
                <span className="tvzu__stand" data-tvzu-stand>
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
