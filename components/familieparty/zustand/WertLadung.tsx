"use client";

/**
 * Sichtbare Taler- und Schlüssel-Ladung im Stil der Welle K.
 *
 * Die Ladung erscheint, wenn sich Taler oder Schlüssel in einer laufenden
 * Sitzung ändern (Shop-Kauf, Feldgewinn, Schlüsselfund). Sie bleibt kurz
 * sichtbar, nennt den Unterschied und zeigt einen Messing-Balken. Kein Neon,
 * keine Emojis, keine fremden Farben.
 */
import { useEffect, useRef, useState } from "react";
import { fpCurrencyAsset } from "@/lib/familieparty/design";
import styles from "./zustand.module.css";

export type WertLadungArt = "taler" | "schluessel";

export interface WertLadungEintrag {
  art: WertLadungArt;
  delta: number;
}

const ICON: Record<WertLadungArt, string> = {
  taler: "taler",
  schluessel: "schluessel-golden",
};

const LABEL: Record<WertLadungArt, string> = {
  taler: "Taler",
  schluessel: "Schlüssel",
};

/**
 * Vergleicht zwei aufeinanderfolgende Werte. Bei einer Änderung liefert der
 * Hook für `dauerMs` die passenden Ladungen; beim ersten Bild ist er still.
 */
export function useWertLadung(
  coins: number,
  keys: number,
  dauerMs = 900,
): WertLadungEintrag[] {
  const vorher = useRef({ coins, keys });
  const timer = useRef<number | null>(null);
  const [ladungen, setLadungen] = useState<WertLadungEintrag[]>([]);

  useEffect(() => {
    const alt = vorher.current;
    if (alt.coins === coins && alt.keys === keys) return;
    vorher.current = { coins, keys };
    const nächste: WertLadungEintrag[] = [];
    if (alt.coins !== coins) nächste.push({ art: "taler", delta: coins - alt.coins });
    if (alt.keys !== keys) nächste.push({ art: "schluessel", delta: keys - alt.keys });
    setLadungen(nächste);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setLadungen([]);
    }, dauerMs);
    return undefined;
  }, [coins, keys, dauerMs]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    },
    [],
  );

  return ladungen;
}

export function WertLadung({
  art,
  delta,
  groesse = "tv",
  text,
}: {
  art: WertLadungArt;
  delta: number;
  groesse?: "tv" | "pad";
  text?: string;
}) {
  const vorzeichen = delta > 0 ? "+" : delta < 0 ? "−" : "±";
  const label = text ?? `${LABEL[art]} ${vorzeichen}${Math.abs(delta)}`;
  return (
    <div
      className={`${styles.wertladung}${groesse === "pad" ? ` ${styles.wertladungPad}` : ""}`}
      role="status"
      aria-live="polite"
      data-zustand={`${art}-ladung`}
      data-delta={delta}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={styles.wertladung__icon}
        src={fpCurrencyAsset(ICON[art])}
        alt=""
        width={256}
        height={256}
      />
      <span className={styles.wertladung__text}>{label}</span>
      <span className={styles.wertladung__balken} aria-hidden="true">
        <span />
      </span>
    </div>
  );
}

export default WertLadung;
