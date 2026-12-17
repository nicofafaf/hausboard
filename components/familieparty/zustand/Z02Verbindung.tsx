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
      <img
        className={styles.verbindung__symbol}
        src="/assets/familieparty/zustand/kabel-getrennt.svg"
        alt="Kabel getrennt"
        width={256}
        height={256}
      />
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
