"use client";

/**
 * TV-Seite Spiele (/tv/spiele): Hülle (Wortzeichen, Uhr, Datum, Titelblock,
 * Rückweg) kommt aus TvKeyart in klassischen Maßen. Die Seite liefert Keyart,
 * Texte und die Spiele als Karten mit eigenen Bildern und kurzem Zustand.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-spiele-start.css";
import { heroBild } from "@/lib/bild/hero";

export interface SpieleKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/spiele-detail.jpg";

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
      page="spiele"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel="Spiele am TV"
      stageLabel="Spiele"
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
      <ul className="tvs__row" role="list" data-anzahl={karten.length}>
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvs__item is-active" : "tvs__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvs__card is-active" : "tvs__card"}
                data-tvs-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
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
                </span>
                <span className="tvs__label">{k.titel}</span>
                <span className="tvs__note">{k.text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </TvKeyart>
  );
}
