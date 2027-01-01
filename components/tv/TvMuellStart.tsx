"use client";

/**
 * TV-Seite Müll (/tv/muell): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die nächsten Abholungen je Sorte als
 * Karten mit eigenem Bild, Wochentag und Tagen. Pfeiltasten wechseln mit
 * Umlauf, OK/Enter öffnet, Zurück führt zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-muell-start.css";
import { heroBild } from "@/lib/bild/hero";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface MuellKarte {
  slug: string;
  titel: string;
  wann: string;
  tage: string | null;
  href: string;
  art: string;
}

const BG = "/art/keyart/start/muell-detail.jpg";

export default function TvMuellStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: MuellKarte[];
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
      page="muell"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Müll am TV")}
      stageLabel={s("Nächste Abholungen")}
      onKeyDown={beiTaste}
    >
      <ul className="tvmu__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "tvmu__item is-active" : "tvmu__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvmu__card is-active" : "tvmu__card"}
                data-tvmu-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvmu__frame">
                  <img
                    className="tvmu__img"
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
                <span className="tvmu__label">{k.titel}</span>
                <span className="tvmu__note" data-tvmu-wann>
                  {k.wann}
                </span>
                {k.tage ? (
                  <span className="tvmu__days" data-tvmu-tage>
                    {k.tage}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </TvKeyart>
  );
}
