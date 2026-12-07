/**
 * Der Tisch als reine Daten. Alles, was passiert – Geben, Ziehen, Aufdecken –,
 * ist eine Funktion von Zustand zu Zustand; der Server entscheidet.
 *
 * Sichtbarkeit: `tableView` beschreibt nur, was alle sehen dürfen (Stapel,
 * offene Karten, wer dran ist). Handkarten stehen ausschließlich in
 * `handView` für genau eine Person.
 */
import { DECK_SIZE, shuffledDeck, sortHand } from "./deck";
import type { Card } from "./deck";

export interface TablePlayer {
  id: string;
  name: string;
  hand: Card[];
  /** Figuren-Seed fürs Porträt am Platz, falls vorhanden. */
  avatarSeed?: string | null;
}

export interface CardTableState {
  code: string;
  seed: string;
  players: TablePlayer[];
  deck: Card[];
  open: Card[];
  discard: Card[];
  /** Index des aktiven Platzes in `players`. */
  turn: number;
  dealt: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface TableSeatView {
  id: string;
  name: string;
  handCount: number;
  active: boolean;
  avatarSeed: string | null;
}

export interface TableView {
  code: string;
  dealt: boolean;
  turnId: string | null;
  seats: TableSeatView[];
  deckCount: number;
  open: Card[];
  discardTop: Card | null;
  discardCount: number;
  /** 52 – Summe aus Stapel, Händen, offenen Karten und Ablage. */
  total: number;
}

export interface HandView {
  code: string;
  playerId: string;
  name: string;
  cards: Card[];
  turnId: string | null;
  myTurn: boolean;
  deckCount: number;
  dealt: boolean;
}

export const HAND_SIZE = 5;
export const MAX_SEATS = 4;
export const TABLE_TTL_MS = 2 * 60 * 60 * 1000;

export function openCardsOf(state: CardTableState): number {
  return state.deck.length + state.open.length + state.discard.length;
}

/** Alle Karten im Spiel – für die Bilanz und für Tests. */
export function allCards(state: CardTableState): Card[] {
  return [
    ...state.deck,
    ...state.open,
    ...state.discard,
    ...state.players.flatMap((player) => player.hand),
  ];
}

export function playerById(state: CardTableState, playerId: string): TablePlayer | null {
  return state.players.find((player) => player.id === playerId) ?? null;
}

export function turnPlayer(state: CardTableState): TablePlayer | null {
  return state.players[state.turn] ?? null;
}

export function createTable(
  code: string,
  seed: string,
  players: { id: string; name: string; avatarSeed?: string | null }[],
  now: number,
): CardTableState {
  const seats = players.slice(0, MAX_SEATS);
  if (seats.length === 0) throw new Error("Ein Tisch braucht mindestens einen Platz.");
  return {
    code,
    seed,
    players: seats.map((player) => ({
      id: player.id,
      name: player.name,
      hand: [],
      avatarSeed: player.avatarSeed ?? null,
    })),
    deck: shuffledDeck(seed),
    open: [],
    discard: [],
    turn: 0,
    dealt: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function joinTable(
  state: CardTableState,
  player: { id: string; name: string; avatarSeed?: string | null },
  now: number,
): CardTableState {
  if (playerById(state, player.id)) return state;
  if (state.dealt) throw new Error("Es wird schon gespielt.");
  if (state.players.length >= MAX_SEATS) throw new Error("Der Tisch ist voll.");
  return {
    ...state,
    players: [
      ...state.players,
      { id: player.id, name: player.name, hand: [], avatarSeed: player.avatarSeed ?? null },
    ],
    updatedAt: now,
  };
}

/**
 * Geben: reihum eine Karte je Person. Danach stimmt die Bilanz wieder – keine
 * Karte doppelt, keine verloren.
 */
export function deal(
  state: CardTableState,
  perPlayer: number = HAND_SIZE,
  now: number = Date.now(),
): CardTableState {
  if (state.dealt) return state;
  const deck = state.deck.slice();
  const players = state.players.map((player) => ({ ...player, hand: [] as Card[] }));

  for (let round = 0; round < perPlayer; round += 1) {
    for (const player of players) {
      const card = deck.shift();
      if (!card) break;
      player.hand.push(card);
    }
  }

  return {
    ...state,
    players: players.map((player) => ({ ...player, hand: sortHand(player.hand) })),
    deck,
    dealt: true,
    turn: 0,
    updatedAt: now,
  };
}

function requireTurn(state: CardTableState, playerId: string): void {
  const current = turnPlayer(state);
  if (!current || current.id !== playerId) throw new Error("Du bist nicht dran.");
}

function nextTurn(state: CardTableState): number {
  return state.players.length === 0 ? 0 : (state.turn + 1) % state.players.length;
}

/** Karte nachziehen: vom Stapel in die eigene Hand. */
export function drawCard(
  state: CardTableState,
  playerId: string,
  now: number = Date.now(),
): CardTableState {
  requireTurn(state, playerId);
  const [card, ...rest] = state.deck;
  if (!card) throw new Error("Der Stapel ist leer.");
  return {
    ...state,
    deck: rest,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, hand: sortHand([...player.hand, card]) } : player,
    ),
    turn: nextTurn(state),
    updatedAt: now,
  };
}

/** Eine Karte aus der eigenen Hand offen auf den Tisch legen. */
export function playCard(
  state: CardTableState,
  playerId: string,
  cardId: string,
  now: number = Date.now(),
): CardTableState {
  requireTurn(state, playerId);
  const player = playerById(state, playerId);
  const card = player?.hand.find((entry) => entry.id === cardId);
  if (!player || !card) throw new Error("Diese Karte hast du nicht.");
  return {
    ...state,
    players: state.players.map((entry) =>
      entry.id === playerId
        ? { ...entry, hand: entry.hand.filter((held) => held.id !== cardId) }
        : entry,
    ),
    open: [...state.open, card],
    turn: nextTurn(state),
    updatedAt: now,
  };
}

/** Oben vom Stapel aufdecken, ohne dass es jemand auf die Hand nimmt. */
export function revealCard(
  state: CardTableState,
  playerId: string,
  now: number = Date.now(),
): CardTableState {
  requireTurn(state, playerId);
  const [card, ...rest] = state.deck;
  if (!card) throw new Error("Der Stapel ist leer.");
  return {
    ...state,
    deck: rest,
    open: [...state.open, card],
    turn: nextTurn(state),
    updatedAt: now,
  };
}

/** Offene Karten in den Ablagestapel schieben – die Bilanz bleibt gleich. */
export function clearOpen(
  state: CardTableState,
  playerId: string,
  now: number = Date.now(),
): CardTableState {
  requireTurn(state, playerId);
  if (state.open.length === 0) return state;
  return {
    ...state,
    open: [],
    discard: [...state.discard, ...state.open],
    turn: nextTurn(state),
    updatedAt: now,
  };
}

/**
 * Was am Fernseher steht: nur Öffentliches. Kein Handinhalt, nirgends.
 */
export function tableView(state: CardTableState): TableView {
  const turnId = turnPlayer(state)?.id ?? null;
  const discardTop = state.discard.length > 0 ? state.discard[state.discard.length - 1] : null;
  return {
    code: state.code,
    dealt: state.dealt,
    turnId,
    seats: state.players.map((player) => ({
      id: player.id,
      name: player.name,
      handCount: player.hand.length,
      active: player.id === turnId,
      avatarSeed: player.avatarSeed ?? null,
    })),
    deckCount: state.deck.length,
    open: state.open,
    discardTop,
    discardCount: state.discard.length,
    total: allCards(state).length,
  };
}

/**
 * Die eigene Hand. Für fremde Plätze gibt es keine Antwort – kein Pfad führt
 * von hier zu den Karten einer anderen Person.
 */
export function handView(state: CardTableState, playerId: string): HandView {
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du sitzt nicht an diesem Tisch.");
  const turnId = turnPlayer(state)?.id ?? null;
  return {
    code: state.code,
    playerId: player.id,
    name: player.name,
    cards: player.hand,
    turnId,
    myTurn: turnId === player.id,
    deckCount: state.deck.length,
    dealt: state.dealt,
  };
}

/** Bilanzprüfung: 52 Karten, keine doppelt. */
export function deckBalanced(state: CardTableState): boolean {
  const cards = allCards(state);
  if (cards.length !== DECK_SIZE) return false;
  return new Set(cards.map((card) => card.id)).size === DECK_SIZE;
}
