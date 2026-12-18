/**
 * Shop-Ansicht mit den neun Item-Icons aus `public/assets/familieparty/shop/`
 * und der Währungsleiste (Taler plus drei Schlüsselarten) aus `currency/`.
 *
 * Dieselbe Komponente dient am TV (nur Anzeige) und am Handy (mit Kaufen).
 * Sie entscheidet nichts: Preis, Sperre und Inventar kommen aus dem
 * öffentlichen Spielzustand.
 */
"use client";

import type { CSSProperties } from "react";
import { familiepartyKeyAction, familiepartyStarAction } from "@/lib/gameActions";
import type { FamiliePartyKeys } from "@/lib/games/types";
import { FP_PALETTE } from "@/lib/familieparty/design";
import { fpCurrencyAsset } from "@/lib/familieparty/design";
import styles from "./familiepartyCards.module.css";
import { Z06ShopTheke } from "./zustand/Z06ShopTheke";

const themeVars = {
  "--fpc-ink": FP_PALETTE.ink,
  "--fpc-card": FP_PALETTE.inkCard,
  "--fpc-brass": FP_PALETTE.brass,
  "--fpc-brass-deep": FP_PALETTE.brassDeep,
  "--fpc-cream": FP_PALETTE.cream,
  "--fpc-muted": FP_PALETTE.creamMuted,
} as CSSProperties;

export interface ShopItemView {
  id: string;
  name: string;
  price: number;
  effect: string;
}

export function FamiliePartyCurrencyBar({
  coins,
  keys,
  extra,
}: {
  coins: number;
  keys?: FamiliePartyKeys | null;
  extra?: string | null;
}) {
  const entries: { id: string; label: string; value: number }[] = [
    { id: "taler", label: "Taler", value: coins },
  ];
  if (keys) {
    entries.push(
      { id: "schluessel-haus", label: "Hausschlüssel", value: keys.haus },
      { id: "schluessel-golden", label: "Goldene Schlüssel", value: keys.golden },
      { id: "schluessel-rostig", label: "Rostige Schlüssel", value: keys.rostig },
    );
  }

  return (
    <ul className={styles.currency} style={themeVars} aria-label="Taler und Schlüssel">
      {entries.map((entry) => (
        <li key={entry.id} className={styles.currencyItem}>
          <img className={styles.currencyIcon} src={fpCurrencyAsset(entry.id)} alt="" width={256} height={256} />
          <span aria-hidden="true">{entry.value}</span>
          <span className={styles.screenReader}>
            {entry.value} {entry.label}
          </span>
        </li>
      ))}
      {extra ? <li className={styles.currencyItem}>{extra}</li> : null}
    </ul>
  );
}

interface ShopProps {
  items: readonly ShopItemView[];
  coins: number;
  keys?: FamiliePartyKeys | null;
  /** Mit Kaufen-Knopf: Code und Zustand der kaufenden Person. */
  buy?: {
    code: string;
    carried: number;
    maxCarried: number;
    disabled: boolean;
    lockReason: string | null;
  } | null;
  label?: string;
  /** Dev-Route: Kauf ohne Anmeldung. */
  buyAction?: (formData: FormData) => void | Promise<void>;
}

export function FamiliePartyShop({ items, coins, keys, buy = null, label = "Shop", buyAction }: ShopProps) {
  return (
    <section className={styles.shop} style={themeVars} aria-label={label}>
      <FamiliePartyCurrencyBar coins={coins} keys={keys} extra={buy?.lockReason ?? null} />
      <Z06ShopTheke items={items} coins={coins} buy={buy} buyAction={buyAction} />
      {buy ? (
        <div className={styles.shopExtras}>
          <form action={familiepartyStarAction}>
            <input type="hidden" name="code" value={buy.code} />
            <button
              type="submit"
              className="btn btn--quiet"
              disabled={buy.disabled || Boolean(buy.lockReason) || coins < 20}
            >
              Stern · 20 Taler
            </button>
          </form>
          <form action={familiepartyKeyAction}>
            <input type="hidden" name="code" value={buy.code} />
            <button
              type="submit"
              className="btn btn--quiet"
              disabled={buy.disabled || Boolean(buy.lockReason) || coins < 5}
            >
              Schlüssel · 5 Taler
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
