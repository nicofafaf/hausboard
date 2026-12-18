"use client";

/**
 * Z-06 Shop-Ansicht: Theke mit fünf Auslagen, Preis-Schildern und
 * Kauf-Animation. Die Waren kommen aus dem Serverstand.
 */
import { useState } from "react";
import { familiepartyBuyAction } from "@/lib/gameActions";
import { fpCurrencyAsset } from "@/lib/familieparty/design";
import styles from "./zustand.module.css";

export interface ThekeWare {
  id: string;
  name: string;
  price: number;
  effect: string;
}

export interface ThekeKauf {
  code: string;
  carried: number;
  maxCarried: number;
  disabled: boolean;
  lockReason: string | null;
}

export function Z06ShopTheke({
  items,
  coins,
  buy = null,
  onDemoKauf,
  buyAction,
}: {
  items: readonly ThekeWare[];
  coins: number;
  buy?: ThekeKauf | null;
  /** Nur für den Styleguide: löst die Kauf-Animation ohne Server aus. */
  onDemoKauf?: (id: string) => void;
  /** Dev-Route: Kauf ohne Anmeldung. */
  buyAction?: (formData: FormData) => void | Promise<void>;
}) {
  const [gekauft, setGekauft] = useState<string | null>(null);
  const auslagen = items.slice(0, 5);
  return (
    <div className={`${styles.box} ${styles.theke}`} data-screen="Z-06" aria-label="Shop-Theke mit fünf Auslagen">
      <div className={styles.theke__kopf}>
        <p className={styles.theke__titel}>Weindorf · Theke</p>
        <p className={styles.kicker}>{coins} Taler</p>
      </div>
      <ul className={styles.theke__auslagen} style={{ listStyle: "none", padding: 0 }}>
        {auslagen.map((item) => {
          const zuTeuer = coins < item.price;
          const voll = buy ? buy.carried >= buy.maxCarried : false;
          const gekauftJetzt = gekauft === item.id;
          return (
            <li
              key={item.id}
              className={`${styles.theke__auslage}${gekauftJetzt ? ` ${styles.isGekauft}` : ""}`}
            >
              <span className={styles.theke__muenze} aria-hidden="true" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className={styles.theke__icon}
                src={`/assets/familieparty/shop/${item.id}.svg`}
                alt=""
                width={256}
                height={256}
              />
              <strong className={styles.theke__name}>{item.name}</strong>
              <span className={styles.theke__wirkung}>{item.effect}</span>
              <span className={styles.theke__schild}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fpCurrencyAsset("taler")} alt="" width={256} height={256} />
                {item.price}
                <span className={styles.srOnly}> Taler</span>
              </span>
              {onDemoKauf ? (
                <button
                  type="button"
                  className={styles.theke__kaufen}
                  onClick={() => {
                    setGekauft(item.id);
                    onDemoKauf(item.id);
                  }}
                  aria-label={`${item.name} für ${item.price} Taler kaufen`}
                >
                  Kaufen
                </button>
              ) : buy ? (
                <form
                  action={buyAction ?? familiepartyBuyAction}
                  onSubmit={() => setGekauft(item.id)}
                >
                  <input type="hidden" name="code" value={buy.code} />
                  <input type="hidden" name="item" value={item.id} />
                  <button
                    type="submit"
                    className={styles.theke__kaufen}
                    disabled={buy.disabled || Boolean(buy.lockReason) || zuTeuer || voll}
                    aria-label={`${item.name} für ${item.price} Taler kaufen`}
                  >
                    Kaufen
                  </button>
                </form>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className={styles.theke__tresen} aria-hidden="true" />
    </div>
  );
}

export default Z06ShopTheke;
