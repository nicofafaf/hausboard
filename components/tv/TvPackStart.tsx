"use client";

/**
 * TV-Seite Pack (/tv/pack): Keyart, Kopf, Datum, Titelblock und Rückweg
 * kommen aus der gemeinsamen Hülle TvKeyart (klassische Keyart-Maße). Die
 * Seite liefert nur Bild, Texte und die vorhandenen Einträge als Karten.
 * Pfeiltasten wechseln mit Umlauf, Enter öffnet die Kiste, Zurück kommt aus
 * der Hülle (TvBackMemory) zum vorherigen Ort oder zum Start.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-pack-start.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

export interface PackKarte {
  slug: string;
  titel: string;
  zustand: string;
  href: string;
  /** Wochentag als Zahl: 0 = Montag bis 6 = Sonntag. */
  tag: number;
}

const BG = "/art/keyart/start/pack-detail.jpg";

/** Römische Tageszeichen I–VII als eigene Linien, 0 = Montag (I). */
const ROEMISCH: string[] = [
  "M3 10V38",
  "M3 10V38M9 10V38",
  "M3 10V38M9 10V38M15 10V38",
  "M3 10V38M13 10L19 38M25 10L19 38",
  "M2 10L8 38M14 10L8 38",
  "M2 10L8 38M14 10L8 38M19 10V38",
  "M2 10L8 38M14 10L8 38M19 10V38M25 10V38",
];
const ROEMISCH_W: number[] = [6, 12, 18, 28, 16, 22, 28];

function Zeichen({ tag }: { tag: number }) {
  const i = ((tag % 7) + 7) % 7;
  const x = (48 - ROEMISCH_W[i]) / 2;
  return (
    <svg
      className="tvpa__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ROEMISCH[i]} transform={`translate(${x} 0)`} />
    </svg>
  );
}

export default function TvPackStart({
  titel,
  status,
  feld,
  karten,
  leer,
}: {
  titel: string;
  status: string;
  feld: string;
  karten: PackKarte[];
  /** Ruhiger, klarer Satz, wenn kein Pack ansteht. */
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
      page="pack"
      klassisch
      bg={BG}
      titel={titel}
      status={status}
      feld={feld}
      aktiv={karten[aktiv]?.slug ?? ""}
      ariaLabel={s("Pack am TV")}
      stageLabel={karten.length === 0 ? s("Pack") : s("Tageskarten")}
      stageClass={karten.length === 0 ? "tvpa__stage--leer" : undefined}
      onKeyDown={beiTaste}
    >
      {karten.length === 0 ? (
        <p className="tvpa__leer" data-tvpa-leer>
          {leer}
        </p>
      ) : (
        <ul className="tvpa__row" role="list">
          {karten.map((k, index) => {
            const istAktiv = index === aktiv;
            return (
              <li key={k.slug} className={istAktiv ? "tvpa__item is-active" : "tvpa__item"}>
                <Link
                  ref={(el) => {
                    refs.current[index] = el;
                  }}
                  href={k.href}
                  className={istAktiv ? "tvpa__card is-active" : "tvpa__card"}
                  data-tvpa-card={k.slug}
                  data-active={istAktiv ? "true" : "false"}
                  aria-current={istAktiv ? "true" : undefined}
                  onFocus={() => {
                    if (aktivRef.current !== index) setzeAktiv(index, false);
                  }}
                >
                  <span className="tvpa__top">
                    <Zeichen tag={k.tag} />
                  </span>
                  <span className="tvpa__label" data-tvpa-label>
                    {k.titel}
                  </span>
                  <span className="tvpa__stand" data-tvpa-stand>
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
