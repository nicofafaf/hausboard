"use client";

/**
 * TV-Seite Essen (/tv/essen): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die fünf Karten mit eigenen Bildern.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet, Zurück führt zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tv-essen-start.css";
import { heroBild } from "@/lib/bild/hero";

export interface EssenKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/essen.jpg";

export default function TvEssenStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: EssenKarte[];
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
      page="essen"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Essen am TV")}
      stageLabel={s("Essen")}
      onKeyDown={beiTaste}
    >
      <ul className="tve__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tve__item is-active" : "tve__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tve__card is-active" : "tve__card"}
                data-tve-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tve__frame">
                  <img
                    className="tve__img"
                    src={heroBild(k.art).src}
                    srcSet={heroBild(k.art).srcSet}
                    sizes="(max-width: 899px) 50vw, 480px"
                    width={880}
                    height={495}
                    alt=""
                    loading="eager"
                    decoding="async"
                  />
                </span>
                <span className="tve__label">{k.titel}</span>
                <span className="tve__note">{k.text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </TvKeyart>
  );
}
