"use client";

/**
 * Kartenreihe der Handy-Seiten Essen und Haus: fünf Bereiche als 16:9-Karten
 * mit eigenem Keyart, Name in Messing im Bild (wie HandyStart: 3 oben, 2
 * mittig darunter). Die erste Karte trägt den Goldfokus; Fokus (Tippen,
 * Tab, Pfeiltasten) setzt ihn auf die jeweilige Karte: 2-px-Messingrand,
 * helles Bild, Messingname. Kein Leuchtschein, kein Scrollen.
 */
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { heroBild } from "@/lib/bild/hero";

export interface HandyKarte {
  slug: string;
  titel: string;
  href: string;
  art: string;
}

export default function HandyKarten({
  karten,
  label,
}: {
  karten: HandyKarte[];
  label: string;
}) {
  const [aktiv, setAktiv] = useState(0);
  const refs = useRef<Array<HTMLAnchorElement | null>>([]);
  const aktivRef = useRef(0);

  useEffect(() => {
    aktivRef.current = aktiv;
  }, [aktiv]);

  const setzeAktiv = useCallback(
    (index: number, fokus: boolean) => {
      if (karten.length === 0) return;
      const n = ((index % karten.length) + karten.length) % karten.length;
      aktivRef.current = n;
      setAktiv(n);
      if (fokus) refs.current[n]?.focus({ preventScroll: true });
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
    <nav className="hpage__cards" aria-label={label} onKeyDown={beiTaste}>
      <ul className="hstart__row" role="list">
        {karten.map((k, index) => {
          const istAktiv = index === aktiv;
          return (
            <li key={k.slug} className={istAktiv ? "hstart__item is-active" : "hstart__item"}>
              <Link
                ref={(el) => {
                  refs.current[index] = el;
                }}
                href={k.href}
                className={istAktiv ? "hstart__card is-active" : "hstart__card"}
                data-hcard={k.slug}
                data-active={istAktiv ? "true" : "false"}
                onFocus={() => {
                  if (aktivRef.current !== index) setzeAktiv(index, false);
                }}
              >
                <span className="hstart__frame">
                  <img
                    className="hstart__img"
                    src={heroBild(k.art).src}
                    srcSet={heroBild(k.art).srcSet}
                    sizes="(max-width: 780px) 50vw, 400px"
                    width={heroBild(k.art).width}
                    height={heroBild(k.art).height}
                    alt=""
                    loading={istAktiv ? "eager" : "lazy"}
                    decoding="async"
                  />
                  <span className="hstart__label">{k.titel}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
