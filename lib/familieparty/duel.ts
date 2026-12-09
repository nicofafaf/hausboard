import {
  totalBoardKeys,
  type BoardPlayerState,
} from "./board-engine";
import type { FamiliePartyKey } from "../games/types";

export type DuelStakeKind = "coins" | "key";

export interface DuelStake {
  kind: DuelStakeKind;
  amount: number;
}

export interface DuelState {
  challengerId: string;
  opponentId: string;
  stake: DuelStake;
  status: "ready" | "active" | "done";
  wins: Record<string, number>;
  round: number;
  winnerId: string | null;
  log: string[];
}

export interface DuelRoundResult {
  players: BoardPlayerState[];
  duel: DuelState;
}

export const DUEL_KEY_PRIORITY: readonly FamiliePartyKey[] = ["rostig", "haus", "golden"];

const DUEL_KEY_NAMES: Record<FamiliePartyKey, string> = {
  haus: "Hausschlüssel",
  golden: "goldenen Schlüssel",
  rostig: "rostigen Schlüssel",
};

function playerById(players: readonly BoardPlayerState[], id: string): BoardPlayerState {
  const player = players.find((entry) => entry.id === id);
  if (!player) throw new Error("Spieler nicht im Duell.");
  return player;
}

export function duelStakeLabel(stake: DuelStake): string {
  return stake.kind === "key" ? "1 Schlüssel" : `${stake.amount} Taler`;
}

export function duelPotLabel(stake: DuelStake): string {
  return stake.kind === "key" ? "2 Schlüssel" : `${stake.amount * 2} Taler`;
}

/** Nur Einsätze, die beide wirklich bezahlen können. */
export function affordableDuelStakes(
  players: readonly BoardPlayerState[],
  challengerId: string,
  opponentId: string,
): DuelStake[] {
  const challenger = playerById(players, challengerId);
  const opponent = playerById(players, opponentId);
  const stakes: DuelStake[] = [];
  for (const amount of [1, 3, 5, 10]) {
    if (challenger.coins >= amount && opponent.coins >= amount) {
      stakes.push({ kind: "coins", amount });
    }
  }
  if (totalBoardKeys(challenger.keys) > 0 && totalBoardKeys(opponent.keys) > 0) {
    stakes.push({ kind: "key", amount: 1 });
  }
  return stakes;
}

/**
 * Rad 1 wählt den Gegner, Rad 2 den Einsatz. Keine manuelle Wahl; der
 * Challenger ist immer die Person, die auf dem Duellfeld gelandet ist.
 */
export function createDuel(
  players: readonly BoardPlayerState[],
  challengerId: string,
  random: () => number = Math.random,
): DuelState {
  const challenger = playerById(players, challengerId);
  const opponents = players.filter(
    (player) =>
      player.id !== challenger.id &&
      (player.coins > 0 || totalBoardKeys(player.keys) > 0),
  );
  if (opponents.length === 0) throw new Error("Kein zahlungsfähiger Gegner.");
  const opponent = opponents[Math.min(opponents.length - 1, Math.floor(random() * opponents.length))];
  const stakes = affordableDuelStakes(players, challenger.id, opponent.id);
  if (stakes.length === 0) throw new Error("Kein bezahlbarer Einsatz.");
  const stake = stakes[Math.min(stakes.length - 1, Math.floor(random() * stakes.length))];
  return {
    challengerId: challenger.id,
    opponentId: opponent.id,
    stake,
    status: "ready",
    wins: { [challenger.id]: 0, [opponent.id]: 0 },
    round: 1,
    winnerId: null,
    log: [`${challenger.name} fordert ${opponent.name}: ${duelStakeLabel(stake)}.`],
  };
}

function takeOneKey(player: BoardPlayerState): FamiliePartyKey | null {
  for (const key of DUEL_KEY_PRIORITY) {
    if (player.keys[key] > 0) {
      player.keys = { ...player.keys, [key]: player.keys[key] - 1 };
      return key;
    }
  }
  return null;
}

function settleDuel(
  players: BoardPlayerState[],
  duel: DuelState,
  winnerId: string,
): void {
  const loserId = winnerId === duel.challengerId ? duel.opponentId : duel.challengerId;
  const winner = playerById(players, winnerId);
  const loser = playerById(players, loserId);
  if (duel.stake.kind === "coins") {
    const amount = Math.min(duel.stake.amount, loser.coins);
    loser.coins -= amount;
    winner.coins += amount;
    duel.log.push(`${winner.name} gewinnt ${amount} Taler von ${loser.name}.`);
    return;
  }
  const key = takeOneKey(loser);
  if (key) {
    winner.keys = { ...winner.keys, [key]: winner.keys[key] + 1 };
    duel.log.push(`${winner.name} gewinnt den ${DUEL_KEY_NAMES[key]} von ${loser.name}.`);
  } else {
    duel.log.push(`${loser.name} hat keinen Schlüssel mehr; der Einsatz verfällt.`);
  }
}

/** Ein Duellspiel; nach zwei Siegen ist das Best-of-3 vorbei. */
export function resolveDuelRound(
  players: readonly BoardPlayerState[],
  duel: DuelState,
  winnerId: string,
): DuelRoundResult {
  if (duel.status === "done") throw new Error("Das Duell ist vorbei.");
  if (winnerId !== duel.challengerId && winnerId !== duel.opponentId) {
    throw new Error("Diese Person kämpft nicht in diesem Duell.");
  }
  const nextPlayers = structuredClone(players) as BoardPlayerState[];
  const nextDuel: DuelState = structuredClone(duel);
  nextDuel.status = "active";
  nextDuel.wins[winnerId] = (nextDuel.wins[winnerId] ?? 0) + 1;
  nextDuel.log.push(`${playerById(nextPlayers, winnerId).name} gewinnt Runde ${nextDuel.round}.`);

  if (nextDuel.wins[winnerId] >= 2) {
    nextDuel.status = "done";
    nextDuel.winnerId = winnerId;
    settleDuel(nextPlayers, nextDuel, winnerId);
    return { players: nextPlayers, duel: nextDuel };
  }

  nextDuel.round += 1;
  return { players: nextPlayers, duel: nextDuel };
}

export function duelWinner(duel: DuelState): string | null {
  return duel.winnerId;
}
