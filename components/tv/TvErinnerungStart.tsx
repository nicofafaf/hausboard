"use client";

/**
 * TV-Seite Erinnerung (/tv/erinnerung): Keyart, Kopf, Datum, Titelblock und
 * Rückweg kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße).
 * Die Seite liefert nur Bild, Texte und die Karten der Erinnerungen; ohne
 * Erinnerungen steht dort ein ruhiger, klarer Satz. Pfeiltasten wechseln mit
 * Umlauf, Enter öffnet den Abend-Blick.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-erinnerung-start.css";

export type ErinnerungArt =
  | "rest"
  | "bio"
  | "papier"
  | "gelb"
  | "schadstoff"
  | "sonstiges";

export interface ErinnerungKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  symbol: ErinnerungArt;
}

const BG = "/art/keyart/start/erinnerung-detail.jpg";

/** Eigene Messingzeichen je Müllsorte; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: ErinnerungArt }) {
  return (
    <svg
      className="tver__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "rest" ? (
        <>
          <path d="M9 16h30" />
          <path d="M13 16l2 22h18l2-22" />
          <path d="M19 16v-5h10v5" />
          <path d="M20 23v9M28 23v9" />
        </>
      ) : null}
      {art === "bio" ? (
        <>
          <path d="M24 39V21" />
          <path d="M24 24c0-8 5-13 13-13 0 8-5 13-13 13z" />
          <path d="M24 31c0-6-4-10-11-10 0 6 4 10 11 10z" />
          <path d="M13 39h22" />
        </>
      ) : null}
      {art === "papier" ? (
        <>
          <path d="M13 8h16l7 7v25H13z" />
          <path d="M29 8v7h7" />
          <path d="M18 23h12M18 29h12M18 35h8" />
        </>
      ) : null}
      {art === "gelb" ? (
        <>
          <path d="M19 9l2 6M24 8v6M29 9l-2 6" />
          <path d="M14 15h20l4 24H10z" />
          <path d="M18 27c1.5 4 10.5 4 12 0" />
        </>
      ) : null}
      {art === "schadstoff" ? (
        <>
          <path d="M24 7l16 28H8z" />
          <path d="M24 19v9" />
          <path d="M24 33v.5" />
        </>
      ) : null}
      {art === "sonstiges" ? (
        <>
          <rect x="10" y="12" width="28" height="26" rx="3" />
          <path d="M10 20h28" />
          <path d="M18 12V8h12v4" />
          <path d="M22 26h4M24 24v4" />
        </>
      ) : null}
    </svg>
  );
}

export default function TvErinnerungStart({
  titel,
  status,
  feld,
  karten,
  leer,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: ErinnerungKarte[];
  /** Ruhiger, klarer Satz, wenn nichts ansteht. */
  leer: string;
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
      page="erinnerung-start"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Erinnerung am TV")}
      stageLabel={s("Erinnerungen")}
      stageClass={karten.length === 0 ? "tver__stage--leer" : undefined}
      onKeyDown={beiTaste}
    >
      {karten.length === 0 ? (
        <p className="tver__leer" data-tver-leer>
          {leer}
        </p>
      ) : (
        <ul className="tver__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tver__item is-active" : "tver__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tver__card is-active" : "tver__card"}
                  data-tver-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tver__top">
                    <Zeichen art={k.symbol} />
                  </span>
                  <span className="tver__label" data-tver-label>
                    {k.titel}
                  </span>
                  <span className="tver__stand" data-tver-stand>
                    {k.zustand}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </TvKeyart>
  );
}
