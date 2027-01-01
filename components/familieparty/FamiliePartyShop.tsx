/**
 * Shop-Ansicht mit den neun Item-Icons aus `public/assets/familieparty/shop/`
 * und der Währungsleiste (Ruhm plus drei Schlüsselarten) aus `currency/`.
 *
 * Dieselbe Komponente dient am TV (nur Anzeige) und am Handy (mit Kaufen).
 * Sie entscheidet nichts: Preis, Sperre und Inventar kommen aus dem
 * öffentlichen Spielzustand.
 */
"use client";

import type { CSSProperties } from "react";
import {
  familiepartyBuyAction,
  familiepartyKeyAction,
  familiepartyStarAction,
} from "@/lib/gameActions";
import type { FamiliePartyKeys } from "@/lib/games/types";
import { FP_PALETTE } from "@/lib/familieparty/design";
import { fpCurrencyAsset } from "@/lib/familieparty/design";
import styles from "./familiepartyCards.module.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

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
    { id: "taler", label: "Ruhm", value: coins }, // s() unten
  ];
  if (keys) {
    entries.push(
      { id: "schluessel-haus", label: "Hausschlüssel", value: keys.haus },
      { id: "schluessel-golden", label: "Goldene Schlüssel", value: keys.golden },
      { id: "schluessel-rostig", label: "Rostige Schlüssel", value: keys.rostig },
    );
  }

  const s = sFuer(useSprache());
  return (
    <ul className={styles.currency} style={themeVars} aria-label={s("Ruhm und Schlüssel")}>
      {entries.map((entry) => (
        <li key={entry.id} className={styles.currencyItem}>
          <img className={styles.currencyIcon} src={fpCurrencyAsset(entry.id)} alt="" width={256} height={256} />
          <span aria-hidden="true">{entry.value}</span>
          <span className={styles.screenReader}>
            {entry.value} {s(entry.label)}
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
}

export function FamiliePartyShop({ items, coins, keys, buy = null, label }: ShopProps) {
  const s = sFuer(useSprache());
  return (
    <section className={styles.shop} style={themeVars} aria-label={label ? s(label) : s("Shop")}>
      <FamiliePartyCurrencyBar coins={coins} keys={keys} extra={buy?.lockReason ? s(buy.lockReason) : null} />
      <ul className={styles.shopList}>
        {items.map((item) => {
          const tooExpensive = coins < item.price;
          const full = buy ? buy.carried >= buy.maxCarried : false;
          return (
            <li key={item.id} className={styles.shopItem}>
              <img
                className={styles.shopIcon}
                src={`/assets/familieparty/shop/${item.id}.svg`}
                alt=""
                width={256}
                height={256}
              />
              <span className={styles.shopText}>
                <strong className={styles.shopName}>{s(item.name)}</strong>
                <span className={styles.shopEffect}>{s(item.effect)}</span>
              </span>
              <span className={styles.price}>
                <img
                  className={styles.priceIcon}
                  src={fpCurrencyAsset("taler")}
                  alt=""
                  width={256}
                  height={256}
                />
                {item.price}
              </span>
              {buy ? (
                <form action={familiepartyBuyAction}>
                  <input type="hidden" name="code" value={buy.code} />
                  <input type="hidden" name="item" value={item.id} />
                  <button
                    type="submit"
                    className="btn btn--quiet"
                    disabled={buy.disabled || Boolean(buy.lockReason) || tooExpensive || full}
                  >
                    {s("Kaufen")}
                  </button>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
      {buy ? (
        <div className={styles.shopExtras}>
          <form action={familiepartyStarAction}>
            <input type="hidden" name="code" value={buy.code} />
            <button
              type="submit"
              className="btn btn--quiet"
              disabled={buy.disabled || Boolean(buy.lockReason) || coins < 20}
            >
              {s("Stern · 20 Ruhm")}
            </button>
          </form>
          <form action={familiepartyKeyAction}>
            <input type="hidden" name="code" value={buy.code} />
            <button
              type="submit"
              className="btn btn--quiet"
              disabled={buy.disabled || Boolean(buy.lockReason) || coins < 5}
            >
              {s("Schlüssel · 5 Ruhm")}
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
