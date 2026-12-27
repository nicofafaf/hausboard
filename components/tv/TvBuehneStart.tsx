"use client";

/**
 * TV-Seite Bühne (/tv/buehne): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die vorhandenen Einträge der Seite (Heute,
 * Essen, Haus, TV, Spiele, Übersicht) als Karten mit eigenem Zeichen, Name und
 * Zustand. Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück führt zum
 * vorherigen Ort oder zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-buehne-start.css";

export interface BuehneStartKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "heute" | "essen" | "haus" | "tv" | "spiele" | "uebersicht" | "alltag" | "kueche";
}

const BG = "/art/keyart/start/buehne-detail.jpg";

/** Eigene Messingzeichen je Eintrag; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: BuehneStartKarte["symbol"] }) {
  return (
    <svg
      className="tvbh__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "alltag" ? (
        <>
          <rect x="8" y="10" width="32" height="30" rx="4" />
          <path d="M8 19h32M16 6v8M32 6v8M15 28h6M27 28h6M15 34h6" />
        </>
      ) : null}
      {art === "kueche" ? (
        <>
          <path d="M8 24h32a16 16 0 0 1-32 0Z" />
          <path d="M6 24h36M20 10c0 3-2 3-2 6M28 10c0 3-2 3-2 6" />
        </>
      ) : null}
      {art === "heute" ? (
        <>
          <rect x="8" y="10" width="32" height="30" rx="4" />
          <path d="M8 19h32M16 6v8M32 6v8" />
          <path d="M16 27h4M24 27h4M32 27h0M16 34h4M24 34h4" />
        </>
      ) : null}
      {art === "essen" ? (
        <>
          <path d="M8 24h32a16 16 0 0 1-32 0Z" />
          <path d="M6 24h36M20 10c0 3-2 3-2 6M28 10c0 3-2 3-2 6" />
        </>
      ) : null}
      {art === "haus" ? (
        <>
          <path d="M6 24 24 8l18 16" />
          <path d="M12 24v16h24V24" />
          <path d="M20 40V30h8v10" />
        </>
      ) : null}
      {art === "tv" ? (
        <>
          <rect x="6" y="10" width="36" height="24" rx="4" />
          <path d="M24 34v6M16 42h16" />
        </>
      ) : null}
      {art === "spiele" ? (
        <>
          <path d="M15 9h18v9a9 9 0 0 1-18 0V9Z" />
          <path d="M15 13H9v4a5 5 0 0 0 6 5M33 13h6v4a5 5 0 0 1-6 5" />
          <path d="M24 27v8M16 41h16" />
        </>
      ) : null}
      {art === "uebersicht" ? (
        <>
          <rect x="8" y="8" width="14" height="14" rx="2" />
          <rect x="26" y="8" width="14" height="14" rx="2" />
          <rect x="8" y="26" width="14" height="14" rx="2" />
          <rect x="26" y="26" width="14" height="14" rx="2" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvBuehneStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: BuehneStartKarte[];
}) {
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
      page="buehne"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel="Bühne am TV"
      stageLabel="Bereiche"
      onKeyDown={beiTaste}
    >
      <ul className="tvbh__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvbh__item is-active" : "tvbh__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvbh__card is-active" : "tvbh__card"}
                data-tvbh-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvbh__top">
                  <Zeichen art={k.symbol} />
                </span>
                <span className="tvbh__label" data-tvbh-label>
                  {k.titel}
                </span>
                <span className="tvbh__stand" data-tvbh-stand>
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
