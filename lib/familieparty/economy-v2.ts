import {
  advanceBoardTurn,
  boardCoinMultiplier,
  boardPlayer,
  currentBoardPlayer,
  type BoardPlayerState,
  type BoardState,
} from "./board-engine";
import { boardNode } from "./board-graph";
import {
  FAMILY_ITEMS,
  familyItem,
  familyItemPrice,
  type FamilyItemId,
} from "./items-v2";

export const FAMILY_MAX_ITEMS = 3;
export const FAMILY_STEAL_COINS = 3;
export const FAMILY_MINIGAME_AWARDS = {
  4: [10, 5, 3, 1],
  3: [10, 5, 2],
  2: [10, 4],
} as const;

export interface FamilyMinigameAwardResult {
  state: BoardState;
  awards: Record<string, number>;
  doubled: boolean;
}

export function familyMinigameAwards(
  playerCount: number,
  doubled = false,
): readonly number[] {
  const table =
    playerCount >= 4
      ? FAMILY_MINIGAME_AWARDS[4]
      : playerCount === 3
        ? FAMILY_MINIGAME_AWARDS[3]
        : FAMILY_MINIGAME_AWARDS[2];
  return doubled ? table.map((value) => value * 2) : table;
}

/** Schreibt die Platzierungs-Taler gut; die Reihenfolge ist bereits die Wertung. */
export function awardFamilyMinigame(
  state: BoardState,
  ranking: readonly string[],
): FamilyMinigameAwardResult {
  const doubled = boardCoinMultiplier(state) === 2;
  const awards = familyMinigameAwards(state.players.length, doubled);
  const next = structuredClone(state);
  const payouts: Record<string, number> = {};
  ranking.forEach((playerId, index) => {
    const player = next.players.find((entry) => entry.id === playerId);
    if (!player) return;
    const amount = awards[index] ?? 0;
    player.coins += amount;
    payouts[playerId] = amount;
  });
  return { state: next, awards: payouts, doubled };
}

export function familyShopLockReason(
  state: BoardState,
  playerId: string,
): string | null {
  const player = boardPlayer(state, playerId);
  const node = boardNode(player.position);
  if (!node || node.effect.kind !== "shop") return "Der Shop ist nur auf einem Shopfeld.";
  if (player.lastShopRound === state.round) return "Diese Runde schon gekauft.";
  if (player.items.length >= FAMILY_MAX_ITEMS) return "Gepäck voll (3 Gegenstände).";
  return null;
}

/** Ein Kauf pro Shop-Besuch und Runde; keine Schlüssel, kein Katalog. */
export function buyFamilyItem(
  state: BoardState,
  playerId: string,
  itemId: string,
): BoardState {
  const item = familyItem(itemId);
  if (!item) throw new Error("Diesen Gegenstand gibt es nicht.");
  const player = boardPlayer(state, playerId);
  const lock = familyShopLockReason(state, playerId);
  if (lock) throw new Error(lock);
  if (player.items.includes(item.id)) throw new Error("Dieser Gegenstand ist schon im Gepäck.");
  if (player.coins < item.price) throw new Error("Zu wenig Taler.");

  const next = structuredClone(state);
  const buyer = boardPlayer(next, playerId);
  buyer.coins -= item.price;
  buyer.items = [...buyer.items, item.id];
  buyer.lastShopRound = next.round;
  return next;
}

export interface FamilyItemUseOptions {
  targetId?: string;
}

function removeOneItem(player: BoardPlayerState, itemId: FamilyItemId): void {
  const index = player.items.indexOf(itemId);
  if (index === -1) throw new Error("Dieser Gegenstand ist nicht im Gepäck.");
  player.items.splice(index, 1);
}

/**
 * Nutzt ein Item vor dem Wurf. Tausch beendet den Zug; Diebeshandschuh und
 * Aussetzer verbrauchen nur den Gegenstand.
 */
export function useFamilyItem(
  state: BoardState,
  playerId: string,
  itemId: FamilyItemId,
  options: FamilyItemUseOptions = {},
): BoardState {
  if (state.finished) throw new Error("Das Spiel ist vorbei.");
  if (state.phase === "junction") throw new Error("Erst die Gabelung wählen.");
  const current = currentBoardPlayer(state);
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  const item = familyItem(itemId);
  if (!item) throw new Error("Diesen Gegenstand gibt es nicht.");
  if (!current.items.includes(itemId)) throw new Error("Dieser Gegenstand ist nicht im Gepäck.");

  const next = structuredClone(state);
  const player = boardPlayer(next, playerId);
  removeOneItem(player, itemId);

  switch (item.id) {
    case "wurfglueck":
      player.rollBonus += 1;
      return next;
    case "doppelwurf":
      player.rollMode = "double";
      return next;
    case "chaoswuerfel":
      player.rollMode = "chaos";
      return next;
    case "rueckenwind":
      player.moveBonus += 2;
      return next;
    case "weiche":
      player.freeShortcut = true;
      return next;
    case "nachtarmband":
      player.nightShield = true;
      return next;
    case "schild":
      player.lossShield = true;
      return next;
    case "aussetzer":
      player.skipMinigame = true;
      return next;
    case "diebeshandschuh": {
      const targetId = options.targetId;
      if (!targetId || targetId === playerId) throw new Error("Ziel für den Diebeshandschuh fehlt.");
      const target = boardPlayer(next, targetId);
      const amount = Math.min(FAMILY_STEAL_COINS, target.coins);
      target.coins -= amount;
      player.coins += amount;
      return next;
    }
    case "tausch": {
      const targetId = options.targetId;
      if (!targetId || targetId === playerId) throw new Error("Ziel für den Tausch fehlt.");
      const target = boardPlayer(next, targetId);
      const playerIndex = boardNode(player.position)?.index ?? -1;
      const targetIndex = boardNode(target.position)?.index ?? -1;
      if (targetIndex <= playerIndex) throw new Error("Tausch nur mit einer Person vor dir.");
      const position = player.position;
      player.position = target.position;
      target.position = position;
      return advanceBoardTurn(next);
    }
    default:
      throw new Error("Unbekannte Itemwirkung.");
  }
}

export function familyItemCatalog(): readonly (typeof FAMILY_ITEMS)[number][] {
  return FAMILY_ITEMS;
}

export function familyItemBuyPrice(id: string): number {
  return familyItemPrice(id);
}
