import type { FamiliePartyKey, FamiliePartyKeys } from "../games/types";
import type { FamilyItemId } from "./items-v2";
import {
  BOARD_FINAL_ID,
  BOARD_SHORTCUT_COST,
  BOARD_START_ID,
  boardAdvance,
  boardGoalNode,
  boardJunctionOptions,
  boardNode,
  boardOutgoingEdges,
  nextBoardGoal,
  type BoardEdge,
} from "./board-graph";

export const BOARD_START_COINS = 10;
export const BOARD_TALER_GAIN = 3;
export const BOARD_NIGHT_LOSS = 3;
export const BOARD_CONSOLATION_COINS = 3;
export const BOARD_MAX_ROUNDS = 60;
export const BOARD_MIN_PLAYERS = 2;
export const BOARD_MAX_PLAYERS = 4;

export type BoardPhase = "turn" | "junction" | "finished";

export interface BoardPlayerSeed {
  id: string;
  name: string;
}

export type BoardRollMode = "normal" | "double" | "chaos";

export interface BoardPlayerState extends BoardPlayerSeed {
  position: string;
  coins: number;
  keys: FamiliePartyKeys;
  items: FamilyItemId[];
  rollBonus: number;
  moveBonus: number;
  rollMode: BoardRollMode;
  nightShield: boolean;
  lossShield: boolean;
  freeShortcut: boolean;
  skipMinigame: boolean;
  lastShopRound: number;
}

export interface BoardJunctionPending {
  playerId: string;
  nodeId: string;
  /** Schritte, die nach der Wahl noch übrig sind. 0 = exakt gelandet. */
  remainingSteps: number;
  options: string[];
}

export interface BoardLogEntry {
  type:
    | "start"
    | "roll"
    | "move"
    | "junction"
    | "landing"
    | "target"
    | "turn"
    | "round"
    | "consolation"
    | "finish";
  text: string;
  playerId?: string;
}

export interface BoardLanding {
  playerId: string;
  nodeId: string;
  effect: string;
  coinDelta: number;
  keyDelta: number;
  key: FamiliePartyKey | null;
  targetKey: FamiliePartyKey | null;
  targetClaimed: boolean;
  doubledCoins: boolean;
  goalAfter: string;
}

export interface BoardLastRoll {
  playerId: string;
  die: number;
  steps: number;
  path: string[];
  shortcut: string | null;
}

export interface BoardState {
  players: BoardPlayerState[];
  round: number;
  totalRounds: number;
  turnIndex: number;
  goal: string;
  phase: BoardPhase;
  pending: BoardJunctionPending | null;
  /** Wahl für den nächsten Zug, wenn exakt auf einer Gabelung gelandet wurde. */
  routeChoices: Record<string, string | null>;
  /** Bereits bezahlter Shortcut, damit er beim Losgehen nicht doppelt kostet. */
  paidShortcuts: Record<string, string | null>;
  finished: boolean;
  winnerIds: string[];
  lastRoll: BoardLastRoll | null;
  lastLanding: BoardLanding | null;
  log: BoardLogEntry[];
}

export interface BoardRankingRow {
  playerId: string;
  name: string;
  keys: number;
  coins: number;
  position: string;
  positionIndex: number;
  place: number;
  winner: boolean;
}

export interface BoardCreateOptions {
  totalRounds?: number;
  goal?: string;
}

function emptyKeys(): FamiliePartyKeys {
  return { haus: 0, golden: 0, rostig: 0 };
}

function cloneState(state: BoardState): BoardState {
  return structuredClone(state);
}

function log(state: BoardState, entry: BoardLogEntry): void {
  state.log = [...state.log.slice(-19), entry];
}

export function totalBoardKeys(keys: FamiliePartyKeys | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

export function createBoardState(
  seeds: readonly BoardPlayerSeed[],
  options: BoardCreateOptions = {},
): BoardState {
  if (seeds.length < BOARD_MIN_PLAYERS || seeds.length > BOARD_MAX_PLAYERS) {
    throw new Error(`FamilieParty braucht ${BOARD_MIN_PLAYERS} bis ${BOARD_MAX_PLAYERS} Spieler.`);
  }
  const ids = new Set(seeds.map((player) => player.id));
  if (ids.size !== seeds.length) throw new Error("Spieler-IDs müssen eindeutig sein.");

  const totalRounds = options.totalRounds ?? 10;
  if (!Number.isInteger(totalRounds) || totalRounds < 1 || totalRounds > BOARD_MAX_ROUNDS) {
    throw new Error(`Rundenzahl muss zwischen 1 und ${BOARD_MAX_ROUNDS} liegen.`);
  }

  const goal = options.goal ?? boardGoalNode();
  if (!boardNode(goal)) throw new Error(`Unbekannte Zielposition: ${goal}`);

  const state: BoardState = {
    players: seeds.map((player) => ({
      ...player,
      position: BOARD_START_ID,
      coins: BOARD_START_COINS,
      keys: emptyKeys(),
      items: [],
      rollBonus: 0,
      moveBonus: 0,
      rollMode: "normal",
      nightShield: false,
      lossShield: false,
      freeShortcut: false,
      skipMinigame: false,
      lastShopRound: 0,
    })),
    round: 1,
    totalRounds,
    turnIndex: 0,
    goal,
    phase: "turn",
    pending: null,
    routeChoices: Object.fromEntries(seeds.map((player) => [player.id, null])),
    paidShortcuts: Object.fromEntries(seeds.map((player) => [player.id, null])),
    finished: false,
    winnerIds: [],
    lastRoll: null,
    lastLanding: null,
    log: [],
  };
  log(state, {
    type: "start",
    text: `${seeds.length} Spieler starten am Marktplatz. Das Ziel steht auf ${goal}.`,
  });
  return state;
}

export function currentBoardPlayer(state: BoardState): BoardPlayerState | null {
  return state.players[state.turnIndex] ?? null;
}

export function boardPlayer(state: BoardState, playerId: string): BoardPlayerState {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Spieler nicht in dieser Runde.");
  return player;
}

export function rollBoardDie(random: () => number = Math.random, sides = 6): number {
  return Math.min(sides, Math.max(1, 1 + Math.floor(random() * sides)));
}

/** Die letzten fünf Runden verdoppeln nur positive Taler aus Feldern. */
export function boardCoinMultiplier(state: BoardState): number {
  const firstDoubleRound = Math.max(1, state.totalRounds - 4);
  return state.round >= firstDoubleRound ? 2 : 1;
}

export function boardScore(state: BoardState, playerId: string): readonly [number, number, number] {
  const player = boardPlayer(state, playerId);
  return [totalBoardKeys(player.keys), player.coins, boardNode(player.position)?.index ?? 0];
}

function compareScore(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function idsWithBest(state: BoardState, best: boolean): string[] {
  if (state.players.length === 0) return [];
  const scores = state.players.map((player) => boardScore(state, player.id));
  const target = scores.reduce((current, score) =>
    best
      ? compareScore(score, current) > 0
        ? score
        : current
      : compareScore(score, current) < 0
        ? score
        : current,
  );
  return state.players
    .filter((player) => compareScore(boardScore(state, player.id), target) === 0)
    .map((player) => player.id);
}

export function boardLeaderIds(state: BoardState): string[] {
  return idsWithBest(state, true);
}

export function boardLastPlaceIds(state: BoardState): string[] {
  return idsWithBest(state, false);
}

function addCoins(state: BoardState, player: BoardPlayerState, amount: number): number {
  const before = player.coins;
  player.coins = Math.max(0, player.coins + amount);
  return player.coins - before;
}

function addKey(player: BoardPlayerState, key: FamiliePartyKey, amount = 1): void {
  player.keys = { ...player.keys, [key]: player.keys[key] + amount };
}

function applyLanding(state: BoardState, player: BoardPlayerState): BoardLanding {
  const node = boardNode(player.position);
  if (!node) throw new Error(`Unbekanntes Feld: ${player.position}`);

  const doubledCoins = boardCoinMultiplier(state) === 2;
  let coinDelta = 0;
  let keyDelta = 0;
  let key: FamiliePartyKey | null = null;
  let targetKey: FamiliePartyKey | null = null;
  let targetClaimed = false;

  if (node.night) coinDelta -= BOARD_NIGHT_LOSS;

  if (node.effect.kind === "taler") {
    coinDelta += BOARD_TALER_GAIN * (doubledCoins ? 2 : 1);
  } else if (node.effect.kind === "schluessel" && node.effect.key) {
    key = node.effect.key;
    keyDelta += 1;
  }

  if (coinDelta < 0) {
    if (node.night && player.nightShield) {
      coinDelta = 0;
      player.nightShield = false;
    } else if (player.lossShield) {
      coinDelta = 0;
      player.lossShield = false;
    }
  }

  if (player.position === state.goal) {
    targetKey = "golden";
    keyDelta += 1;
    targetClaimed = true;
  }

  const actualCoinDelta = addCoins(state, player, coinDelta);
  if (key) addKey(player, key, 1);
  if (targetKey) addKey(player, targetKey, 1);
  if (targetClaimed) state.goal = nextBoardGoal(state.goal);

  const landing: BoardLanding = {
    playerId: player.id,
    nodeId: player.position,
    effect: node.effect.kind,
    coinDelta: actualCoinDelta,
    keyDelta,
    key,
    targetKey,
    targetClaimed,
    doubledCoins,
    goalAfter: state.goal,
  };
  state.lastLanding = landing;
  log(state, {
    type: "landing",
    playerId: player.id,
    text: `${player.name} landet auf ${node.id} (${node.effect.kind})${targetClaimed ? " und erreicht das Ziel" : ""}.`,
  });
  if (targetClaimed) {
    log(state, {
      type: "target",
      playerId: player.id,
      text: `${player.name} nimmt einen Schlüssel; das Ziel wandert nach ${state.goal}.`,
    });
  }
  return landing;
}

function takeEdge(
  state: BoardState,
  player: BoardPlayerState,
  edge: BoardEdge,
): void {
  const free = edge.shortcut && player.freeShortcut;
  const prepaid = edge.shortcut && state.paidShortcuts[player.id] === edge.to;
  if (edge.shortcut && !free && !prepaid && player.coins < edge.cost) {
    throw new Error(`Shortcut braucht ${edge.cost} Taler.`);
  }
  if (edge.cost > 0 && !free && !prepaid) addCoins(state, player, -edge.cost);
  if (free) player.freeShortcut = false;
  if (prepaid) state.paidShortcuts[player.id] = null;
  player.position = edge.to;
  if (state.lastRoll?.playerId === player.id) {
    state.lastRoll.path = [...state.lastRoll.path, edge.to];
    if (edge.shortcut) state.lastRoll.shortcut = edge.label ?? edge.to;
  }
  log(state, {
    type: "move",
    playerId: player.id,
    text: `${player.name} geht nach ${edge.to}${edge.shortcut ? " (Shortcut)" : ""}.`,
  });
}

function setJunctionPending(
  state: BoardState,
  player: BoardPlayerState,
  remainingSteps: number,
): void {
  const options = boardJunctionOptions(player.position);
  if (!options) throw new Error("Keine Gabelung an dieser Position.");
  state.pending = {
    playerId: player.id,
    nodeId: player.position,
    remainingSteps,
    options: options.map((edge) => edge.to),
  };
  state.phase = "junction";
  log(state, {
    type: "junction",
    playerId: player.id,
    text: `${player.name} steht an der Gabelung ${player.position}; Ziel wählen.`,
  });
}

/**
 * Läuft die übergebenen Schritte. An einer Gabelung wird angehalten; die
 * Restschritte bleiben im Pending-Zustand erhalten.
 */
function moveSteps(
  state: BoardState,
  player: BoardPlayerState,
  steps: number,
): boolean {
  let remaining = steps;

  while (remaining > 0) {
    if (player.position === BOARD_FINAL_ID) break;
    const outgoing = boardOutgoingEdges(player.position);
    if (outgoing.length === 0) break;

    // `boardAdvance` ist die einzige Quelle für den nächsten Knoten: Es prüft
    // die Kante, verlangt an einer Gabelung eine Wahl und verhindert Rückwege.
    let choice: string | undefined;
    if (outgoing.length === 2) {
      const stored = state.routeChoices[player.id];
      if (!stored) {
        setJunctionPending(state, player, remaining);
        return false;
      }
      choice = stored;
    }
    const to = boardAdvance(player.position, choice);
    const edge = outgoing.find((entry) => entry.to === to);
    if (!edge) throw new Error(`Keine Kante von ${player.position} nach ${to}.`);
    if (outgoing.length === 2) state.routeChoices[player.id] = null;

    takeEdge(state, player, edge);
    remaining -= 1;
  }

  applyLanding(state, player);

  if (boardJunctionOptions(player.position)) {
    // Exakt auf der Gabelung gelandet: Feldmodifier zählt, Wahl für den
    // nächsten Zug bleibt offen.
    setJunctionPending(state, player, 0);
    return false;
  }

  state.phase = "turn";
  return true;
}

function finishGame(state: BoardState): void {
  state.finished = true;
  state.phase = "finished";
  state.pending = null;
  state.winnerIds = boardLeaderIds(state);
  const names = state.winnerIds
    .map((id) => state.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  log(state, {
    type: "finish",
    text: `Spielende: ${names.join(" & ") || "niemand"} gewinnt.`,
  });
}

function awardConsolation(state: BoardState): void {
  const lastIds = boardLastPlaceIds(state);
  for (const id of lastIds) {
    const player = boardPlayer(state, id);
    addCoins(state, player, BOARD_CONSOLATION_COINS);
  }
  if (lastIds.length > 0) {
    log(state, {
      type: "consolation",
      text: `${lastIds.length === 1 ? "Der Letzte bekommt" : "Die Letzten bekommen"} ${BOARD_CONSOLATION_COINS} Trosttaler.`,
    });
  }
}

/** Beendet den Zug und wechselt Spieler bzw. Runde. */
export function advanceBoardTurn(state: BoardState): BoardState {
  if (state.finished) return state;
  if (state.pending) throw new Error("Erst die Gabelung wählen.");
  const next = cloneState(state);
  next.pending = null;
  next.phase = "turn";

  if (next.turnIndex < next.players.length - 1) {
    next.turnIndex += 1;
    const player = currentBoardPlayer(next);
    log(next, {
      type: "turn",
      text: `Weiter mit ${player?.name ?? "der nächsten Person"}.`,
    });
    return next;
  }

  if (next.round >= next.totalRounds) {
    finishGame(next);
    return next;
  }

  next.round += 1;
  next.turnIndex = 0;
  log(next, {
    type: "round",
    text: `Runde ${next.round} von ${next.totalRounds}.`,
  });
  awardConsolation(next);
  const player = currentBoardPlayer(next);
  log(next, {
    type: "turn",
    text: `Weiter mit ${player?.name ?? "der ersten Person"}.`,
  });
  return next;
}

/** Würfelt und zieht; an einer Gabelung bleibt der Zustand dort stehen. */
export function rollBoardTurn(
  state: BoardState,
  playerId: string,
  random: () => number = Math.random,
): BoardState {
  if (state.finished) throw new Error("Das Spiel ist vorbei.");
  if (state.phase === "junction") throw new Error("Erst die Gabelung wählen.");
  const current = currentBoardPlayer(state);
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  if (current.position === BOARD_FINAL_ID) {
    return advanceBoardTurn(state);
  }

  const next = cloneState(state);
  const player = boardPlayer(next, playerId);
  let die: number;
  if (player.rollMode === "double") {
    die = Math.max(rollBoardDie(random), rollBoardDie(random));
  } else if (player.rollMode === "chaos") {
    die = rollBoardDie(random, 10);
  } else {
    const base = rollBoardDie(random);
    die = Math.min(player.rollBonus > 0 ? 7 : 6, base + player.rollBonus);
  }
  const steps = die + player.moveBonus;
  player.rollMode = "normal";
  player.rollBonus = 0;
  player.moveBonus = 0;
  next.lastRoll = { playerId, die, steps, path: [], shortcut: null };
  next.lastLanding = null;
  log(next, {
    type: "roll",
    playerId,
    text: `${player.name} würfelt ${die}.`,
  });

  const arrived = moveSteps(next, player, steps);
  if (!arrived) return next;
  return advanceBoardTurn(next);
}

/** Zielwahl an einer Gabelung; bei Restschritten läuft die Figur weiter. */
export function chooseBoardJunction(
  state: BoardState,
  playerId: string,
  to: string,
): BoardState {
  if (state.finished) throw new Error("Das Spiel ist vorbei.");
  const pending = state.pending;
  if (!pending || pending.playerId !== playerId) throw new Error("Du stehst nicht an einer Gabelung.");
  const options = boardJunctionOptions(pending.nodeId);
  if (!options) throw new Error("Keine Gabelung an dieser Position.");
  const edge = options.find((entry) => entry.to === to);
  if (!edge) throw new Error("Dieses Ziel liegt nicht an dieser Gabelung.");

  const next = cloneState(state);
  const player = boardPlayer(next, playerId);
  const free = edge.shortcut && player.freeShortcut;
  if (edge.shortcut && !free && player.coins < BOARD_SHORTCUT_COST) {
    throw new Error(`Shortcut braucht ${BOARD_SHORTCUT_COST} Taler.`);
  }

  next.pending = null;
  next.phase = "turn";
  if (pending.remainingSteps === 0) {
    // Exakt gelandet: Die Wahl gilt für den nächsten Zug, der Shortcut wird
    // aber schon jetzt bezahlt.
    if (free) player.freeShortcut = false;
    if (edge.cost > 0 && !free) {
      addCoins(next, player, -edge.cost);
      next.paidShortcuts[playerId] = to;
    } else {
      next.paidShortcuts[playerId] = null;
    }
    next.routeChoices[playerId] = to;
    log(next, {
      type: "junction",
      playerId,
      text: `${player.name} wählt ${to} für den nächsten Zug.`,
    });
    return advanceBoardTurn(next);
  }

  takeEdge(next, player, edge);
  const remaining = pending.remainingSteps - 1;
  const arrived = moveSteps(next, player, remaining);
  if (!arrived) return next;
  return advanceBoardTurn(next);
}

/** Wertung: Schlüssel, dann Taler, dann Position; Gleichstand bleibt Gleichstand. */
export function boardRanking(state: BoardState): BoardRankingRow[] {
  const rows = state.players.map((player) => {
    const score = boardScore(state, player.id);
    return {
      playerId: player.id,
      name: player.name,
      keys: score[0],
      coins: score[1],
      position: player.position,
      positionIndex: score[2],
      place: 0,
      winner: false,
    };
  });
  rows.sort((a, b) => {
    if (a.keys !== b.keys) return b.keys - a.keys;
    if (a.coins !== b.coins) return b.coins - a.coins;
    if (a.positionIndex !== b.positionIndex) return b.positionIndex - a.positionIndex;
    return 0;
  });
  rows.forEach((row, index) => {
    const previous = rows[index - 1];
    row.place =
      index === 0 || !previous || previous.place === 0
        ? index + 1
        : previous.keys === row.keys &&
            previous.coins === row.coins &&
            previous.positionIndex === row.positionIndex
          ? previous.place
          : index + 1;
  });
  const best = rows[0];
  if (best) {
    for (const row of rows) {
      row.winner =
        row.keys === best.keys &&
        row.coins === best.coins &&
        row.positionIndex === best.positionIndex;
    }
  }
  return rows;
}
