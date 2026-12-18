"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./zustand.module.css";

/**
 * Z-02 Verbindungsverlust: eigener Schirm mit Kabel-getrennt-Symbol,
 * Countdown und dem Knopf „Weiter als Gast“.
 */
export function Z02Verbindung({
  sekunden = 12,
  onWeiterAlsGast,
  onErneut,
  auto = true,
}: {
  sekunden?: number;
  onWeiterAlsGast?: () => void;
  onErneut?: () => void;
  /** Nach Ablauf des Countdowns selbstständig als Gast weitergehen. */
  auto?: boolean;
}) {
  const [rest, setRest] = useState(Math.max(0, Math.ceil(sekunden)));
  const weiterRef = useRef(onWeiterAlsGast);
  weiterRef.current = onWeiterAlsGast;

  useEffect(() => {
    setRest(Math.max(0, Math.ceil(sekunden)));
  }, [sekunden]);

  useEffect(() => {
    if (rest <= 0) {
      if (auto) weiterRef.current?.();
      return;
    }
    const timer = window.setTimeout(() => setRest((wert) => wert - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [rest, auto]);

  return (
    <section
      className={`${styles.screen} ${styles.verbindung}`}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="z02-titel"
      aria-describedby="z02-text"
      data-screen="Z-02"
    >
      {/* Inline statt <img>: der Schirm erscheint erst, wenn das Netz weg ist.
          Ein nachgeladenes SVG käme dann nicht mehr an (Cache max-age=0). */}
      <svg
        className={styles.verbindung__symbol}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 256 256"
        width={256}
        height={256}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        role="img"
        aria-label="Kabel getrennt"
      >
        <g data-motif="kabel-getrennt">
          <path d="M12 92 C58 92 70 120 104 120" stroke="#9aa3ad" strokeWidth="7" />
          <path d="M12 92 C58 92 70 120 104 120" stroke="#f2efe9" strokeWidth="2.5" />
          <rect x="102" y="98" width="30" height="44" rx="8" fill="#0b0d10" stroke="#c9a227" strokeWidth="6" />
          <path d="M112 120 H124" stroke="#c9a227" strokeWidth="5" />
          <path d="M244 164 C198 164 186 136 152 136" stroke="#9aa3ad" strokeWidth="7" />
          <path d="M244 164 C198 164 186 136 152 136" stroke="#f2efe9" strokeWidth="2.5" />
          <rect x="124" y="114" width="30" height="44" rx="8" fill="#0b0d10" stroke="#c9a227" strokeWidth="6" />
          <path d="M132 136 H144" stroke="#c9a227" strokeWidth="5" />
          <path d="M128 74 V92" stroke="#c9a227" strokeWidth="5" strokeDasharray="6 10" />
          <path d="M128 164 V182" stroke="#c9a227" strokeWidth="5" strokeDasharray="6 10" />
          <path d="M112 68 L120 84" stroke="#9aa3ad" strokeWidth="4" />
          <path d="M146 172 L154 188" stroke="#9aa3ad" strokeWidth="4" />
          <circle cx="128" cy="128" r="7" stroke="#9aa3ad" strokeWidth="3" />
        </g>
        <desc>Kabel getrennt: zwei Stecker mit Abstand, dazwischen eine unterbrochene Linie.</desc>
      </svg>
      <p className={styles.kicker}>Verbindung verloren</p>
      <h1 className={styles.verbindung__titel} id="z02-titel">
        Die Verbindung ist weg
      </h1>
      <p className={styles.verbindung__text} id="z02-text">
        Die Runde läuft weiter. Neuer Versuch in{" "}
        <span className={styles.verbindung__count}>
          <strong>{rest}</strong>
          <span>Sekunden</span>
        </span>
        . Oder du schaust als Gast weiter zu.
      </p>
      <div className={styles.verbindung__actions}>
        <button
          type="button"
          className={`${styles.knopf} ${styles.knopfBrass}`}
          onClick={() => onWeiterAlsGast?.()}
          autoFocus
        >
          Weiter als Gast
        </button>
        <button type="button" className={styles.knopf} onClick={() => onErneut?.()}>
          Erneut versuchen
        </button>
      </div>
    </section>
  );
}

export default Z02Verbindung;
