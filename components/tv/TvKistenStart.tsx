"use client";

/**
 * TV-Seite Kistenstaffel (/tv/kisten): Keyart, Kopf, Datum, Titelblock und
 * Rückweg kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße).
 * Die Seite liefert nur Bild, Texte und die Kisten der Staffel als Karten mit
 * eigener Kistenzeichnung, Name, Stand und dem, was sie bringt. Sichtbar sind
 * vier Karten; die Pfeiltasten führen mit Umlauf durch alle sieben und schieben
 * das Fenster mit. OK/Enter öffnet die aktive Karte.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import ChestArt from "@/components/kisten/ChestArt";
import type { ChestId } from "@/lib/kisten/staffel";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-kisten-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface KistenKarte {
  slug: ChestId;
  titel: string;
  stand: string;
  bringt: string;
  href: string;
}

const BG = "/art/keyart/start/kisten-detail.jpg";
/** So viele Karten stehen gleichzeitig im Fenster. */
const FENSTER = 4;

export default function TvKistenStart({
  titel,
  status,
  feld,
  karten,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: KistenKarte[];
}) {
  const s = sFuer(useSprache());
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);
  const fokusAusstehend = useRef(false);

  useEffect(() => {
    aktivRef.current = aktiv;
    // Erst wenn das Fenster die neue Karte zeigt, bekommt sie den Fokus.
    if (fokusAusstehend.current) {
      fokusAusstehend.current = false;
      refs.current[aktiv]?.focus({ preventScroll: true });
    }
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
      fokusAusstehend.current = focusDom;
      setAktiv(n);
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

  // Das Fenster folgt der aktiven Karte; am Rand bleibt es stehen.
  const anfang =
    karten.length <= FENSTER ? 0 : Math.min(Math.max(0, aktiv - (FENSTER - 1)), karten.length - FENSTER);

  return (
    <TvKeyart
      page="kisten"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Kistenstaffel am TV")}
      stageLabel={s("Kisten der Staffel")}
      onKeyDown={beiTaste}
    >
      <ul className="tvks__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          const imFenster = index >= anfang && index < anfang + FENSTER;
          return (
            <li
              key={k.slug}
              className={`tvks__item${istAktiv ? " is-active" : ""}${imFenster ? "" : " is-out"}`}
            >
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "tvks__card is-active" : "tvks__card"}
                data-tvks-card={k.slug}
                data-active={istAktiv ? "true" : "false"}
                aria-current={istAktiv ? "true" : undefined}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="tvks__top">
                  <span className="tvks__art" aria-hidden="true">
                    <ChestArt chestId={k.slug} state="zu" />
                  </span>
                </span>
                <span className="tvks__label" data-tvks-label>
                  {k.titel}
                </span>
                <span className="tvks__stand" data-tvks-stand>
                  {k.stand}
                </span>
                <span className="tvks__bringt" data-tvks-bringt>
                  {k.bringt}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </TvKeyart>
  );
}
