"use client";

import { useState, type ReactNode } from "react";
import type { BoardState, BoardPlayerState } from "@/lib/games/familieparty/board-engine";
import { boardJunctionOptions, boardNode, boardNodeLabel } from "@/lib/games/familieparty/board-graph";
import { familyItem, type FamilyItemId } from "@/lib/games/familieparty/items-v2";
import styles from "./FamiliePartyPhone.module.css";

function totalKeys(player: BoardPlayerState): number {
  return player.keys.haus + player.keys.golden + player.keys.rostig;
}

export interface FamiliePartyPhoneProps {
  state: BoardState;
  shop: readonly FamilyItemId[];
  shopLockReason: string | null;
  disabled?: boolean;
  message?: ReactNode;
  onRoll: () => void;
  onChooseJunction: (to: string) => void;
  onBuy: (item: FamilyItemId) => void;
  onUseItem: (item: FamilyItemId, targetId?: string) => void;
  onCloseShop?: () => void;
  /** Handy der Person, auch wenn der Brettzug schon weitergegeben ist. */
  actorId?: string | null;
  /** Minispiel- oder Duellsteuerung ersetzt die Wurfaktion. */
  children?: ReactNode;
  phaseLabel?: string;
}

export default function FamiliePartyPhone({
  state,
  shop,
  shopLockReason,
  disabled = false,
  message,
  onRoll,
  onChooseJunction,
  onBuy,
  onUseItem,
  onCloseShop,
  actorId,
  children,
  phaseLabel,
}: FamiliePartyPhoneProps) {
  const [targetItem, setTargetItem] = useState<FamilyItemId | null>(null);
  const player =
    state.players.find((entry) => entry.id === (actorId ?? state.players[state.turnIndex]?.id)) ??
    state.players[state.turnIndex];
  if (!player) return null;
  const node = boardNode(player.position);
  const pending = state.pending;
  const options = pending ? boardJunctionOptions(pending.nodeId) : null;
  const others = state.players.filter((entry) => entry.id !== player.id);
  const item = targetItem ? familyItem(targetItem) : null;
  const needsTarget = item?.id === "tausch" || item?.id === "diebeshandschuh";
  const canBuy = !shopLockReason;
  const shopMode = shop.length > 0 && onCloseShop !== undefined;

  return (
    <section className={styles.phone} aria-label="Handy-Controller">
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>{phaseLabel ?? "Dein Zug"}</p>
          <h2 className={styles.name}>{player.name}</h2>
        </div>
        <span className={styles.coins}>{player.coins} Taler</span>
      </header>

      <div className={styles.stats}>
        <span>{totalKeys(player)} Schlüssel</span>
        <span>Feld {(node?.index ?? 0) + 1}/20</span>
        <span>{player.items.length}/3 Gepäck</span>
      </div>

      <p className={styles.place}>{node ? boardNodeLabel(node.id) : "Unterwegs"}</p>

      {message ? (
        <div className={styles.message} role="status" aria-live="polite">
          {message}
        </div>
      ) : null}

      {children ? (
        <div className={styles.slot}>{children}</div>
      ) : pending && options ? (
        <div className={styles.choice} role="group" aria-label="Weg an der Gabelung">
          <p className={styles.prompt}>Du stehst an der Gabelung. Wähle den Weg.</p>
          {options.map((edge) => {
            const cost = edge.cost;
            const blocked = edge.shortcut && !player.freeShortcut && player.coins < cost;
            return (
              <button
                key={edge.to}
                type="button"
                className={`${styles.primary} ${edge.shortcut ? styles.shortcutButton : ""}`}
                disabled={disabled || blocked}
                onClick={() => onChooseJunction(edge.to)}
              >
                <span>{boardNodeLabel(edge.to)}</span>
                <small>
                  {edge.shortcut
                    ? player.freeShortcut
                      ? "Abkürzung · Weiche kostenlos"
                      : `Abkürzung · ${cost} Taler`
                    : "Hauptweg · kostenlos"}
                </small>
              </button>
            );
          })}
          {options.some((edge) => edge.shortcut && player.coins < edge.cost && !player.freeShortcut) ? (
            <p className={styles.hint}>Für die Abkürzung fehlen Taler. Der Hauptweg bleibt offen.</p>
          ) : null}
        </div>
      ) : shopMode ? (
        <button type="button" className={styles.primary} onClick={onCloseShop}>
          <span aria-hidden>✓</span>
          Weiter
          <small>Kauf beendet, der nächste Zug beginnt</small>
        </button>
      ) : (
        <button
          type="button"
          className={styles.primary}
          disabled={disabled || state.finished}
          onClick={onRoll}
        >
          <span aria-hidden>🎲</span>
          Würfeln
          <small>
            {player.rollMode === "double"
              ? "Doppelwurf aktiv"
              : player.rollMode === "chaos"
                ? "Chaoswürfel aktiv"
                : "Ein Wurf, dann zieht die Figur"}
          </small>
        </button>
      )}

      {player.items.length > 0 ? (
        <details className={styles.drawer}>
          <summary>Gepäck · {player.items.length} von 3</summary>
          <div className={styles.items}>
            {player.items.map((id) => {
              const entry = familyItem(id);
              if (!entry) return null;
              return (
                <button
                  key={id}
                  type="button"
                  className={styles.item}
                  disabled={disabled || Boolean(children) || shopMode}
                  onClick={() => {
                    if (entry.id === "tausch" || entry.id === "diebeshandschuh") {
                      setTargetItem(entry.id);
                    } else {
                      onUseItem(entry.id);
                    }
                  }}
                >
                  <strong>{entry.name}</strong>
                  <small>{entry.description}</small>
                </button>
              );
            })}
          </div>
          {needsTarget && item ? (
            <div className={styles.targets} role="group" aria-label={`Ziel für ${item.name}`}>
              <p>{item.id === "tausch" ? "Mit wem tauschen?" : "Wen bestehlen?"}</p>
              {others.map((other) => (
                <button
                  key={other.id}
                  type="button"
                  className={styles.target}
                  disabled={disabled}
                  onClick={() => {
                    onUseItem(item.id, other.id);
                    setTargetItem(null);
                  }}
                >
                  {other.name}
                  <small>{other.coins} Taler</small>
                </button>
              ))}
              <button type="button" className={styles.cancel} onClick={() => setTargetItem(null)}>
                Abbrechen
              </button>
            </div>
          ) : null}
        </details>
      ) : null}

      {shop.length > 0 ? (
        <details className={styles.drawer}>
          <summary>Shop · diese Runde</summary>
          <div className={styles.shop}>
            {shop.map((id) => {
              const entry = familyItem(id);
              if (!entry) return null;
              const unavailable =
                !canBuy ||
                player.items.includes(id) ||
                player.coins < entry.price ||
                player.items.length >= 3;
              return (
                <article key={id} className={styles.card}>
                  <div>
                    <strong>{entry.name}</strong>
                    <small>{entry.description}</small>
                  </div>
                  <span>{entry.price} Taler</span>
                  <button
                    type="button"
                    className={styles.buy}
                    disabled={disabled || unavailable}
                    onClick={() => onBuy(id)}
                  >
                    Kaufen
                  </button>
                </article>
              );
            })}
          </div>
          {shopLockReason ? <p className={styles.hint}>{shopLockReason}</p> : null}
        </details>
      ) : null}

      <footer className={styles.foot}>
        <span>{state.players.length} Figuren</span>
        <span>
          {state.goal ? `Ziel: ${boardNodeLabel(state.goal)}` : ""}
        </span>
      </footer>
    </section>
  );
}
