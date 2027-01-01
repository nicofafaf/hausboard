"use client";

/**
 * TV-Seite Haus (/tv/haus): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die Räume als Karten.
 * Pfeiltasten wechseln mit Umlauf, OK/Enter öffnet den Raum, Zurück führt zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-haus-start.css";
import { heroBild } from "@/lib/bild/hero";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface HausKarte {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/haus-detail.jpg";

export default function TvHausStart({
  titel,
  status,
  gesamt,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  gesamt?: string | null;
  feld: string;
  karten: HausKarte[];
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
      page="haus"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      extra={
        gesamt ? (
          <p className="tvh__total" data-tvh-total>
            {gesamt}
          </p>
        ) : null
      }
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Haus am TV")}
      stageLabel={s("Räume")}
      onKeyDown={beiTaste}
    >
      <ul className="tvh__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvh__item is-active" : "tvh__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvh__card is-active" : "tvh__card"}
                data-tvh-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvh__frame">
                  <img
                    className="tvh__img"
                    src={heroBild(k.art).src}
                    srcSet={heroBild(k.art).srcSet}
                    sizes="(max-width: 899px) 50vw, 480px"
                    width={1392}
                    height={752}
                    alt=""
                    loading="eager"
                    decoding="async"
                  />
                </span>
                <span className="tvh__label">{k.titel}</span>
                <span className="tvh__note">{k.text}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </TvKeyart>
  );
}
