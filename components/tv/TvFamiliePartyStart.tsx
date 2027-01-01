"use client";

/**
 * TV-Seite FamilieParty (/tv/familieparty): Keyart, Kopf, Datum, Titelblock
 * und Rückweg kommen aus der gemeinsamen Hülle TvKeyart (klassische
 * Keyart-Maße). Die Seite liefert nur Bild, Texte und die vorhandenen
 * FamilieParty-Einträge (FamilieParty, Übungsrunde, Sofortspiel, Wo liegt was?)
 * als Karten mit eigenem Zeichen, Name und Zustand. Pfeiltasten wechseln mit
 * Umlauf, OK/Enter öffnet.
 */
import Link from "next/link";
import SpielBuehne from "@/components/game/juice/SpielBuehne";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-familieparty-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface FamiliePartyKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: "partie" | "uebung" | "sofort" | "wo";
}

const BG = "/art/keyart/start/familieparty-detail.jpg";

/** Eigene Messingzeichen je Eintrag; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: FamiliePartyKarte["symbol"] }) {
  return (
    <svg
      className="tvfa__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "partie" ? (
        <>
          <rect x="8" y="8" width="32" height="32" rx="6" />
          <circle cx="17" cy="17" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="31" cy="17" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="24" cy="24" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="17" cy="31" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="31" cy="31" r="1.6" fill="currentColor" stroke="none" />
        </>
      ) : null}
      {art === "uebung" ? (
        <>
          <path d="M39 24a15 15 0 1 1-4.4-10.6" />
          <path d="M39 9v6h-6" />
        </>
      ) : null}
      {art === "sofort" ? (
        <>
          <path d="M27 6 12 28h10l-2 14 16-23H26l1-13Z" />
        </>
      ) : null}
      {art === "wo" ? (
        <>
          <path d="M24 43s12-11.5 12-22.5a12 12 0 1 0-24 0C12 31.5 24 43 24 43Z" />
          <circle cx="24" cy="20" r="4" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvFamiliePartyStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: FamiliePartyKarte[];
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
      page="familieparty"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("FamilieParty am TV")}
      stageLabel="FamilieParty"
      onKeyDown={beiTaste}
    >
      <ul className="tvfa__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvfa__item is-active" : "tvfa__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvfa__card is-active" : "tvfa__card"}
                data-tvfa-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvfa__top">
                  <Zeichen art={k.symbol} />
                </span>
                <span className="tvfa__label" data-tvfa-label>
                  {k.titel}
                </span>
                <span className="tvfa__stand" data-tvfa-stand>
                  {k.zustand}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <SpielBuehne spiel="familieparty" zustand="IDLE" />
    </TvKeyart>
  );
}
