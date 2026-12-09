import {
  boardPlayer,
  chooseBoardJunction,
  createBoardState,
  currentBoardPlayer,
  rollBoardTurn,
  type BoardCreateOptions,
  type BoardPlayerSeed,
  type BoardState,
} from "./board-engine";
import { boardNode } from "./board-graph";
import {
  FAMILY_MAX_ITEMS,
  FAMILY_STEAL_COINS,
  awardFamilyMinigame,
  buyFamilyItem,
  familyShopLockReason,
  useFamilyItem,
} from "./economy-v2";
import { familyItem, familyShopOffer, type FamilyItemId } from "./items-v2";
import {
  createDuel,
  resolveDuelRound,
  type DuelState,
} from "./duel";
import {
  cardsForPool,
  commitMinigameChoice,
  createMinigameBag,
  drawMinigameOffer,
  type MinigameBagState,
  type MinigameCard,
  type MinigamePoolId,
} from "./minigame-pool";

export type FamilyGameStage =
  | "turn"
  | "junction"
  | "shop"
  | "duel"
  | "minigame-offer"
  | "minigame"
  | "finished";

export interface FamilyHeatResult {
  playerId: string;
  score: number;
  label: string;
  valid: boolean;
}

export interface FamilyMinigameSession {
  card: MinigameCard;
  playerIds: string[];
  index: number;
  seed: number;
  results: Record<string, FamilyHeatResult>;
  skipped: string[];
}

export interface FamilyDuelSession {
  duel: DuelState;
  card: MinigameCard;
  /** Challenger zuerst, dann der Gegner; danach wieder von vorn. */
  heats: { playerId: string; score: number; valid: boolean }[];
  seed: number;
}

export interface FamilyGameState {
  board: BoardState;
  bag: MinigameBagState;
  stage: FamilyGameStage;
  /** Person, die die laufende Aktion auslöst (auch wenn der Zug schon weiter ist). */
  actorId: string | null;
  shop: FamilyItemId[];
  offer: MinigameCard[];
  minigame: FamilyMinigameSession | null;
  duel: FamilyDuelSession | null;
  /** Runde, deren Minispiel noch aussteht (nach dem Zugwechsel). */
  minigameRound: number | null;
  lastAwards: Record<string, number>;
  message: string;
}

export interface FamilyGameCreateOptions extends BoardCreateOptions {
  bag?: MinigameBagState;
}

function current(state: FamilyGameState) {
  return currentBoardPlayer(state.board);
}

function requireActor(state: FamilyGameState, actorId?: string): string {
  const player = current(state);
  if (!player) throw new Error("Keine Person am Zug.");
  if (actorId && actorId !== player.id) throw new Error("Diese Person ist nicht am Zug.");
  return player.id;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function createFamilyGame(
  seeds: readonly BoardPlayerSeed[],
  options: FamilyGameCreateOptions = {},
  random: () => number = Math.random,
): FamilyGameState {
  const board = createBoardState(seeds, options);
  const bag = options.bag ?? createMinigameBag(undefined, random);
  return {
    board,
    bag,
    stage: "turn",
    actorId: board.players[0]?.id ?? null,
    shop: [],
    offer: [],
    minigame: null,
    duel: null,
    minigameRound: null,
    lastAwards: {},
    message: `${board.players[0]?.name ?? "Die erste Person"} würfelt.`,
  };
}

function finishIfNeeded(state: FamilyGameState): FamilyGameState {
  if (!state.board.finished) return state;
  return {
    ...state,
    stage: "finished",
    actorId: null,
    message: "Die Partie ist entschieden.",
  };
}

function beginMinigameOffer(
  state: FamilyGameState,
  actorId: string,
  round: number,
  random: () => number,
): FamilyGameState {
  const offer = drawMinigameOffer(state.bag, random, { count: 3, mode: "ffa" });
  if (offer.cards.length === 0) {
    return { ...state, stage: "turn", actorId: state.board.players[state.board.turnIndex]?.id ?? null, message: "Kein Minispiel verfügbar." };
  }
  return {
    ...state,
    bag: offer.bag,
    offer: offer.cards,
    stage: "minigame-offer",
    actorId,
    minigameRound: round,
    message: `${boardPlayer(state.board, actorId).name} wählt die Minispielkarte.`,
  };
}

/**
 * Nach jedem Brettschritt: Gabelung, Feldaktion oder Rundenende.
 * Der Brettkern hat den Zug bereits weitergegeben; `actorId` hält fest,
 * wessen Feld noch abgehandelt wird.
 */
function afterBoardProgress(
  state: FamilyGameState,
  actorId: string,
  previousRound: number,
  random: () => number,
): FamilyGameState {
  if (state.board.finished) return finishIfNeeded(state);
  if (state.board.pending) {
    return {
      ...state,
      stage: "junction",
      actorId,
      message: "Gabelung: Der Weg wird gewählt, nicht automatisch genommen.",
    };
  }

  const landing = state.board.lastLanding;
  const landingPlayer = landing?.playerId === actorId ? landing : null;
  const roundEnded = state.board.round !== previousRound;

  if (landingPlayer?.effect === "duell") {
    try {
      const duel = createDuel(state.board.players, actorId, random);
      const duelCards = cardsForPool().filter((card) => card.duelCapable && !card.isMap);
      const card = duelCards[Math.floor(random() * duelCards.length)] ?? duelCards[0];
      if (!card) throw new Error("Kein Duell-Minispiel im Katalog.");
      return {
        ...state,
        stage: "duel",
        actorId,
        duel: { duel, card, heats: [], seed: Math.floor(random() * 1_000_000) },
        minigameRound: roundEnded ? previousRound : state.minigameRound,
        message: `${boardPlayer(state.board, actorId).name} fordert ${boardPlayer(state.board, duel.opponentId).name} im Best of 3.`,
      };
    } catch {
      // Kein zahlungsfähiger Gegner: Das Duell entfällt, der Zug läuft normal weiter.
    }
  }

  if (landingPlayer?.effect === "shop") {
    return {
      ...state,
      stage: "shop",
      actorId,
      shop: familyShopOffer(random),
      minigameRound: roundEnded ? previousRound : state.minigameRound,
      message: "Ein Shopfeld: drei Karten liegen bereit.",
    };
  }

  if (roundEnded) {
    return beginMinigameOffer(state, actorId, previousRound, random);
  }

  return {
    ...state,
    stage: "turn",
    actorId: state.board.players[state.board.turnIndex]?.id ?? null,
    message: `${state.board.players[state.board.turnIndex]?.name ?? "Die nächste Person"} ist am Zug.`,
  };
}

export function rollFamilyTurn(
  state: FamilyGameState,
  random: () => number = Math.random,
): FamilyGameState {
  if (state.stage !== "turn") throw new Error("Jetzt ist keine Wurfaktion offen.");
  const actorId = requireActor(state);
  const previousRound = state.board.round;
  const nextBoard = rollBoardTurn(state.board, actorId, random);
  return afterBoardProgress({ ...state, board: nextBoard }, actorId, previousRound, random);
}

export function chooseFamilyJunction(
  state: FamilyGameState,
  to: string,
  random: () => number = Math.random,
): FamilyGameState {
  if (state.stage !== "junction" || !state.actorId) throw new Error("Keine Gabelung offen.");
  const previousRound = state.board.round;
  const nextBoard = chooseBoardJunction(state.board, state.actorId, to);
  return afterBoardProgress({ ...state, board: nextBoard }, state.actorId, previousRound, random);
}

export function buyFamilyShopItem(
  state: FamilyGameState,
  itemId: string,
): FamilyGameState {
  if (state.stage !== "shop" || !state.actorId) throw new Error("Kein Shop offen.");
  const nextBoard = buyFamilyItem(state.board, state.actorId, itemId);
  return { ...state, board: nextBoard, message: "Gekauft. Ein Kauf pro Shop und Runde." };
}

export function closeFamilyShop(state: FamilyGameState, random: () => number = Math.random): FamilyGameState {
  if (state.stage !== "shop") throw new Error("Kein Shop offen.");
  if (state.minigameRound !== null) {
    return beginMinigameOffer({ ...state, shop: [] }, state.actorId ?? current(state)?.id ?? "", state.minigameRound, random);
  }
  return {
    ...state,
    stage: "turn",
    actorId: state.board.players[state.board.turnIndex]?.id ?? null,
    shop: [],
    message: `${state.board.players[state.board.turnIndex]?.name ?? "Die nächste Person"} ist am Zug.`,
  };
}

export function useFamilyInventoryItem(
  state: FamilyGameState,
  itemId: FamilyItemId,
  targetId?: string,
  random: () => number = Math.random,
): FamilyGameState {
  if (state.stage !== "turn") throw new Error("Gegenstände nur vor dem Wurf nutzen.");
  const actorId = requireActor(state);
  const previousRound = state.board.round;
  const nextBoard = useFamilyItem(state.board, actorId, itemId, { targetId });
  const item = familyItem(itemId);
  const next = { ...state, board: nextBoard, message: `${item?.name ?? "Gegenstand"} eingesetzt.` };
  if (item?.id === "tausch") {
    return afterBoardProgress(next, actorId, previousRound, random);
  }
  return next;
}

/** Öffnet die drei Shopkarten für die laufende Runde. */
export function stockFamilyShop(
  state: FamilyGameState,
  items: readonly FamilyItemId[],
): FamilyGameState {
  return { ...state, shop: [...items] };
}

export function familyShopReason(state: FamilyGameState): string | null {
  if (state.stage !== "shop" || !state.actorId) return "Kein Shop offen.";
  return familyShopLockReason(state.board, state.actorId);
}

export function chooseFamilyMinigame(
  state: FamilyGameState,
  id: MinigamePoolId,
  random: () => number = Math.random,
): FamilyGameState {
  if (state.stage !== "minigame-offer") throw new Error("Keine Kartenwahl offen.");
  const card = state.offer.find((entry) => entry.id === id);
  if (!card) throw new Error("Diese Karte liegt nicht im Angebot.");
  const bag = commitMinigameChoice(state.bag, id);
  const skipped = state.board.players
    .filter((player) => player.skipMinigame)
    .map((player) => player.id);
  if (skipped.length > 0) {
    state = clone(state);
    for (const player of state.board.players) {
      if (player.skipMinigame) player.skipMinigame = false;
    }
  }
  const playerIds = state.board.players
    .filter((player) => !skipped.includes(player.id))
    .map((player) => player.id);
  return {
    ...state,
    bag,
    offer: [],
    stage: "minigame",
    minigame: {
      card,
      playerIds,
      index: 0,
      seed: Math.floor(random() * 1_000_000),
      results: {},
      skipped,
    },
    message:
      skipped.length > 0
        ? `${skipped.map((id) => boardPlayer(state.board, id).name).join(" & ")} setzt aus.`
        : `${card.title}: ${playerIds.map((id) => boardPlayer(state.board, id).name).join(", ")} spielen nacheinander.`,
  };
}

/** Ein Durchgang pro Person; danach steht die Rangfolge. */
export function recordFamilyHeat(
  state: FamilyGameState,
  result: FamilyHeatResult,
): FamilyGameState {
  if (!state.minigame) throw new Error("Kein Minispiel offen.");
  const session = state.minigame;
  if (!session.playerIds.includes(result.playerId)) throw new Error("Diese Person spielt nicht mit.");
  const results = { ...session.results, [result.playerId]: result };
  const nextIndex = session.index + 1;
  return {
    ...state,
    minigame: { ...session, results, index: nextIndex },
    message:
      nextIndex < session.playerIds.length
        ? `${boardPlayer(state.board, session.playerIds[nextIndex]).name} ist am Handy.`
        : "Alle Durchgänge sind gespielt.",
  };
}

function rankHeatResults(
  playerIds: readonly string[],
  results: Record<string, FamilyHeatResult>,
): FamilyHeatResult[] {
  return playerIds
    .map(
      (id) =>
        results[id] ?? { playerId: id, score: 0, label: "nicht gespielt", valid: false },
    )
    .sort((a, b) => {
      if (a.valid !== b.valid) return a.valid ? -1 : 1;
      if (a.score !== b.score) return b.score - a.score;
      return a.playerId.localeCompare(b.playerId);
    });
}

/** Wertet das Minispiel und schreibt die Taler nach dem 10/5/3/1-Schema gut. */
export function finishFamilyMinigame(state: FamilyGameState): FamilyGameState {
  if (!state.minigame) throw new Error("Kein Minispiel offen.");
  const session = state.minigame;
  const ranking = rankHeatResults(session.playerIds, session.results).map((row) => row.playerId);
  const round = state.minigameRound ?? state.board.round;
  const scoringBoard: BoardState = { ...state.board, round };
  const award = awardFamilyMinigame(scoringBoard, ranking);
  const board = clone(state.board);
  for (const player of board.players) {
    const paid = award.state.players.find((entry) => entry.id === player.id);
    if (paid) player.coins = paid.coins;
  }
  return {
    ...state,
    board,
    stage: "turn",
    actorId: board.players[board.turnIndex]?.id ?? null,
    minigame: null,
    minigameRound: null,
    offer: [],
    lastAwards: award.awards,
    message: `Minispiel gewertet: ${ranking
      .map((id) => `${boardPlayer(board, id).name} +${award.awards[id] ?? 0}`)
      .join(" · ")}.`,
  };
}

/** Ein Duell-Durchgang; nach zwei Siegen ist das Best of 3 vorbei. */
export function recordFamilyDuelHeat(
  state: FamilyGameState,
  winnerId: string,
  random: () => number = Math.random,
): FamilyGameState {
  if (!state.duel) throw new Error("Kein Duell offen.");
  const result = resolveDuelRound(state.board.players, state.duel.duel, winnerId);
  const board = { ...state.board, players: result.players };
  const duel = { ...state.duel, duel: result.duel };
  if (result.duel.status !== "done") {
    return {
      ...state,
      board,
      duel,
      message: `Duell-Runde ${result.duel.round}: ${boardPlayer(board, winnerId).name} gewinnt.`,
    };
  }

  const next = {
    ...state,
    board,
    duel: null,
    lastAwards: {},
    message: `${boardPlayer(board, winnerId).name} gewinnt das Duell (${result.duel.stake.kind === "key" ? "1 Schlüssel" : `${result.duel.stake.amount} Taler`}).`,
  };
  if (state.minigameRound !== null) {
    return beginMinigameOffer(next, state.actorId ?? winnerId, state.minigameRound, random);
  }
  return {
    ...next,
    stage: "turn",
    actorId: board.players[board.turnIndex]?.id ?? null,
  };
}

/** Nur für die Anzeige: wer gerade das Handy hält. */
export function familyPhonePlayerId(state: FamilyGameState): string | null {
  if (state.stage === "finished") return null;
  if (state.stage === "shop" || state.stage === "duel") return state.actorId;
  if (state.stage === "junction") return state.actorId;
  if (state.stage === "minigame-offer") return state.actorId;
  if (state.stage === "minigame" && state.minigame) {
    return state.minigame.playerIds[state.minigame.index] ?? null;
  }
  return current(state)?.id ?? null;
}

export function familyActor(state: FamilyGameState): ReturnType<typeof boardPlayer> | null {
  const id = familyPhonePlayerId(state);
  return id ? boardPlayer(state.board, id) : null;
}

export function familyCurrentNode(state: FamilyGameState) {
  const actor = familyActor(state);
  return actor ? boardNode(actor.position) : null;
}

export function familyCanUseItems(state: FamilyGameState): boolean {
  return state.stage === "turn" && state.board.players.length > 0;
}

export function familyItemSlots(state: FamilyGameState): number {
  const actor = familyActor(state);
  return actor ? FAMILY_MAX_ITEMS - actor.items.length : FAMILY_MAX_ITEMS;
}

export function familyStealAmount(): number {
  return FAMILY_STEAL_COINS;
}
