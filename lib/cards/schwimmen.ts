/**
 * Schwimmen (31): drei Karten, Ziel 31 in einer Farbe, drei Gleiche zählen
 * 30,5 und dürfen sofort klopfen. Klopfen heißt: noch eine Runde, dann
 * aufdecken. Wer fünf Striche hat, ist raus.
 *
 * Alles hier ist eine reine Funktion von Zustand zu Zustand – der Server
 * entscheidet, das Gerät zeigt.
 */
import { cardLabel, shuffledDeck, sortHand } from "./deck";
import type { Card } from "./deck";

export const HAND_CARDS = 3;
export const MAX_STROKES = 5;
export const THREE_OF_A_KIND = 30.5;

export type SchwimmenPhase = "geben" | "spiel" | "ziehen" | "klopfen" | "aufdecken" | "runde";

export interface SchwimmenPlayer {
  id: string;
  name: string;
  hand: Card[];
  strokes: number;
  avatarSeed?: string | null;
}

export interface SchwimmenResultRow {
  playerId: string;
  name: string;
  score: number;
  label: string;
  cards: Card[];
  strokes: number;
  out: boolean;
  loser: boolean;
}

export interface SchwimmenResult {
  rows: SchwimmenResultRow[];
  loserIds: string[];
  knockerId: string | null;
  best: number;
}

export interface SchwimmenState {
  code: string;
  seed: string;
  players: SchwimmenPlayer[];
  deck: Card[];
  discard: Card[];
  /** Index des Platzes, der am Zug ist. */
  turn: number;
  phase: SchwimmenPhase;
  /** Nach einem verdeckten Zug: die Karte, für die noch etwas abgelegt wird. */
  drawn: Card | null;
  knockerId: string | null;
  /** Wie viele Plätze nach dem Klopfen noch ziehen dürfen. */
  knockTurns: number;
  round: number;
  result: SchwimmenResult | null;
  dealt: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface SchwimmenSeatView {
  id: string;
  name: string;
  cards: number;
  strokes: number;
  active: boolean;
  out: boolean;
  avatarSeed: string | null;
}

export interface SchwimmenView {
  code: string;
  phase: SchwimmenPhase;
  round: number;
  turnId: string | null;
  seats: SchwimmenSeatView[];
  deckCount: number;
  discardTop: Card | null;
  knockerId: string | null;
  /** Erst ab dem Aufdecken: die Karten aller Plätze. */
  reveal: { playerId: string; name: string; cards: Card[]; score: number; label: string }[] | null;
  result: SchwimmenResult | null;
  total: number;
}

export interface SchwimmenHandView {
  code: string;
  playerId: string;
  name: string;
  cards: Card[];
  phase: SchwimmenPhase;
  myTurn: boolean;
  turnId: string | null;
  deckCount: number;
  discardTop: Card | null;
  drawn: Card | null;
  strokes: number;
  knockerId: string | null;
  /** Name der Person, die geklopft hat – für die Ansage am Handy. */
  knockerName: string | null;
  result: SchwimmenResult | null;
}

/** Ass 11, Bilder 10, Zahlen wie aufgedruckt. */
export function cardValue(card: Card): number {
  switch (card.rank) {
    case "ass":
      return 11;
    case "koenig":
    case "dame":
    case "bube":
    case "zehn":
      return 10;
    case "neun":
      return 9;
    case "acht":
      return 8;
    case "sieben":
      return 7;
    case "sechs":
      return 6;
    case "fuenf":
      return 5;
    case "vier":
      return 4;
    case "drei":
      return 3;
    case "zwei":
      return 2;
    default:
      return 0;
  }
}

export interface Score {
  score: number;
  label: string;
  /** Drei Gleiche: damit ist man „fertig" und darf klopfen. */
  ready: boolean;
  suit: string | null;
  /** Anzahl der Karten in der Wertungsfarbe – entscheidet Gleichstände. */
  suitCards: number;
  high: number;
}

/**
 * Wert einer Hand: die höchste Summe in einer Farbe. Drei Gleiche zählen
 * 30,5. Geprüft wird nur nach Zahlen – 31 schlägt 30,5.
 */
export function scoreOf(cards: readonly Card[]): Score {
  if (cards.length !== HAND_CARDS) {
    return { score: 0, label: "–", ready: false, suit: null, suitCards: 0, high: 0 };
  }
  if (cards.every((card) => card.rank === cards[0].rank)) {
    return {
      score: THREE_OF_A_KIND,
      label: "Drei Gleiche · 30,5",
      ready: true,
      suit: null,
      suitCards: HAND_CARDS,
      high: cardValue(cards[0]),
    };
  }

  const bySuit = new Map<string, Card[]>();
  for (const card of cards) {
    const list = bySuit.get(card.suit) ?? [];
    list.push(card);
    bySuit.set(card.suit, list);
  }

  let best: { suit: string; cards: Card[]; sum: number } | null = null;
  for (const [suit, list] of bySuit) {
    const sum = list.reduce((total, card) => total + cardValue(card), 0);
    if (!best || sum > best.sum) best = { suit, cards: list, sum };
  }

  const suitCards = best?.cards.length ?? 0;
  const high = Math.max(...(best?.cards.map(cardValue) ?? [0]));
  const sum = best?.sum ?? 0;
  return {
    score: sum,
    label: suitCards === HAND_CARDS ? `${sum} in einer Farbe` : `${sum} aus ${suitCards} Karten`,
    ready: suitCards === HAND_CARDS && sum === 31,
    suit: best?.suit ?? null,
    suitCards,
    high,
  };
}

/** Vergleicht zwei Hände: > 0 heißt a ist besser. */
export function compareHands(a: readonly Card[], b: readonly Card[]): number {
  const left = scoreOf(a);
  const right = scoreOf(b);
  if (left.score !== right.score) return left.score - right.score;
  if (left.suitCards !== right.suitCards) return left.suitCards - right.suitCards;
  return left.high - right.high;
}

export function isOut(player: SchwimmenPlayer): boolean {
  return player.strokes >= MAX_STROKES;
}

export function activePlayers(state: SchwimmenState): SchwimmenPlayer[] {
  return state.players.filter((player) => !isOut(player));
}

export function playerById(state: SchwimmenState, playerId: string): SchwimmenPlayer | null {
  return state.players.find((player) => player.id === playerId) ?? null;
}

export function createSchwimmen(
  code: string,
  seed: string,
  players: { id: string; name: string; avatarSeed?: string | null }[],
  now: number,
): SchwimmenState {
  if (players.length < 1) throw new Error("Ein Tisch braucht mindestens einen Platz.");
  return {
    code,
    seed,
    players: players.slice(0, 4).map((player) => ({
      id: player.id,
      name: player.name,
      hand: [],
      strokes: 0,
      avatarSeed: player.avatarSeed ?? null,
    })),
    deck: shuffledDeck(seed),
    discard: [],
    turn: 0,
    phase: "geben",
    drawn: null,
    knockerId: null,
    knockTurns: 0,
    round: 1,
    result: null,
    dealt: false,
    createdAt: now,
    updatedAt: now,
  };
}

function variants(seed: string, round: number): string {
  return `${seed}#${round}`;
}

/** Geben: drei Karten je Person, eine offene Karte als Anfang der Ablage. */
export function dealRound(state: SchwimmenState, now: number): SchwimmenState {
  const deck = shuffledDeck(variants(state.seed, state.round));
  const players = state.players.map((player) => ({ ...player, hand: [] as Card[] }));
  const seated = players.filter((player) => !isOut(player));
  if (seated.length < 2) throw new Error("Schwimmen braucht mindestens zwei Personen.");

  for (let round = 0; round < HAND_CARDS; round += 1) {
    for (const player of seated) {
      const card = deck.shift();
      if (card) player.hand.push(card);
    }
  }

  const first = deck.shift();
  return {
    ...state,
    players: players.map((player) => ({ ...player, hand: sortHand(player.hand) })),
    deck,
    discard: first ? [first] : [],
    turn: state.players.findIndex((player) => !isOut(player)),
    phase: "spiel",
    drawn: null,
    knockerId: null,
    knockTurns: 0,
    result: null,
    dealt: true,
    updatedAt: now,
  };
}

function nextTurn(state: SchwimmenState): number {
  const count = state.players.length;
  for (let step = 1; step <= count; step += 1) {
    const candidate = (state.turn + step) % count;
    if (!isOut(state.players[candidate])) return candidate;
  }
  return state.turn;
}

/** Nach einem Klopfen wird ganz normal weitergespielt – eine Runde lang. */
function canAct(phase: SchwimmenPhase): boolean {
  return phase === "spiel" || phase === "klopfen";
}

function requireTurn(state: SchwimmenState, playerId: string): void {
  const player = state.players[state.turn];
  if (!player || player.id !== playerId) throw new Error("Du bist nicht dran.");
  if (isOut(player)) throw new Error("Du bist raus.");
}

/** Nach dem Zug weitergeben; nach einem Klopfen zählt der Server mit. */
function passTurn(state: SchwimmenState, now: number): SchwimmenState {
  const next = nextTurn(state);
  // Nach dem Klopfen zählt der Server die Züge mit – auch über ein Ziehen hinweg.
  if (state.knockTurns <= 0) {
    return { ...state, phase: state.phase === "ziehen" ? "spiel" : state.phase, turn: next, updatedAt: now };
  }

  const left = state.knockTurns - 1;
  if (left <= 0) return reveal({ ...state, knockTurns: 0, drawn: null, updatedAt: now, turn: next }, now);
  return { ...state, turn: next, knockTurns: left, phase: "klopfen", updatedAt: now };
}

/** Offene Karte vom Ablagestapel gegen eine Handkarte tauschen. */
export function takeDiscard(
  state: SchwimmenState,
  playerId: string,
  handCardId: string,
  now: number,
): SchwimmenState {
  requireTurn(state, playerId);
  if (!canAct(state.phase)) throw new Error("Jetzt wird nicht getauscht.");
  const open = state.discard[state.discard.length - 1];
  if (!open) throw new Error("Die Ablage ist leer.");
  const player = playerById(state, playerId);
  const held = player?.hand.find((card) => card.id === handCardId);
  if (!player || !held) throw new Error("Diese Karte hast du nicht.");

  const hand = sortHand([...player.hand.filter((card) => card.id !== handCardId), open]);
  return passTurn(
    {
      ...state,
      players: state.players.map((entry) => (entry.id === playerId ? { ...entry, hand } : entry)),
      discard: [...state.discard.slice(0, -1), held],
      updatedAt: now,
    },
    now,
  );
}

/** Verdeckt ziehen: die Karte kommt auf die Hand, danach wird abgelegt. */
export function drawFromDeck(state: SchwimmenState, playerId: string, now: number): SchwimmenState {
  requireTurn(state, playerId);
  if (!canAct(state.phase)) throw new Error("Jetzt wird nicht gezogen.");
  const [card, ...rest] = state.deck;
  if (!card) throw new Error("Der Stapel ist leer.");
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du sitzt nicht am Tisch.");
  return {
    ...state,
    deck: rest,
    players: state.players.map((entry) =>
      entry.id === playerId ? { ...entry, hand: sortHand([...entry.hand, card]) } : entry,
    ),
    drawn: card,
    phase: "ziehen",
    updatedAt: now,
  };
}

/** Nach dem verdeckten Ziehen eine Karte abwerfen. */
export function discardDrawn(
  state: SchwimmenState,
  playerId: string,
  cardId: string,
  now: number,
): SchwimmenState {
  if (state.phase !== "ziehen") throw new Error("Es liegt keine gezogene Karte bereit.");
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du sitzt nicht am Tisch.");
  const card = player.hand.find((entry) => entry.id === cardId);
  if (!card) throw new Error("Diese Karte hast du nicht.");
  const hand = player.hand.filter((entry) => entry.id !== cardId);
  if (hand.length !== HAND_CARDS) throw new Error("Es müssen drei Karten bleiben.");

  return passTurn(
    {
      ...state,
      players: state.players.map((entry) => (entry.id === playerId ? { ...entry, hand } : entry)),
      discard: [...state.discard, card],
      drawn: null,
      phase: "spiel",
      updatedAt: now,
    },
    now,
  );
}

/** Klopfen: eine Runde noch, dann wird aufgedeckt. */
export function knock(state: SchwimmenState, playerId: string, now: number): SchwimmenState {
  requireTurn(state, playerId);
  if (!canAct(state.phase)) throw new Error("Jetzt wird nicht geklopft.");
  const others = activePlayers(state).length - 1;
  if (others <= 0) throw new Error("Es sitzt niemand mehr am Tisch.");
  return {
    ...state,
    phase: "klopfen",
    knockerId: playerId,
    knockTurns: others,
    turn: nextTurn(state),
    updatedAt: now,
  };
}

/**
 * Aufdecken und vergleichen. Alle mit der schlechtesten Punktzahl bekommen
 * einen Strich; bei Gleichstand auf dem letzten Platz bekommt niemand einen.
 */
export function reveal(state: SchwimmenState, now: number): SchwimmenState {
  const active = activePlayers(state);
  const scored = active.map((player) => ({ player, score: scoreOf(player.hand) }));
  const worst = scored.length > 0 ? Math.min(...scored.map((entry) => entry.score.score)) : 0;
  const lowest = scored.filter((entry) => entry.score.score === worst);

  // Gleichstand unter den Schlechtesten: kein Strich für niemanden.
  const tie = lowest.length > 1;
  const loserIds = tie ? [] : lowest.map((entry) => entry.player.id);

  const players = state.players.map((player) => {
    if (isOut(player)) return player;
    const alive = state.players.find((entry) => entry.id === player.id);
    if (!alive) return player;
    return loserIds.includes(player.id) ? { ...player, strokes: player.strokes + 1 } : player;
  });

  const rows: SchwimmenResultRow[] = scored.map((entry) => {
    const updated = players.find((player) => player.id === entry.player.id) ?? entry.player;
    return {
      playerId: entry.player.id,
      name: entry.player.name,
      score: entry.score.score,
      label: entry.score.label,
      cards: entry.player.hand,
      strokes: updated.strokes,
      out: isOut(updated),
      loser: loserIds.includes(entry.player.id),
    };
  });

  return {
    ...state,
    players,
    phase: "aufdecken",
    result: {
      rows,
      loserIds,
      knockerId: state.knockerId,
      best: scored.length > 0 ? Math.max(...scored.map((entry) => entry.score.score)) : 0,
    },
    updatedAt: now,
  };
}

/** Neue Runde nach dem Aufdecken: gleiche Plätze, frische Hände, gleiche Striche. */
export function nextRound(state: SchwimmenState, now: number): SchwimmenState {
  if (state.phase !== "aufdecken" && state.phase !== "runde") {
    throw new Error("Die Runde läuft noch.");
  }
  const continuing = state.players.filter((player) => !isOut(player));
  if (continuing.length < 2) return { ...state, phase: "runde", updatedAt: now };

  const startIndex = (state.round % continuing.length + continuing.length) % continuing.length;
  const turn = state.players.findIndex((player) => player.id === continuing[startIndex].id);
  return dealRound(
    {
      ...state,
      round: state.round + 1,
      turn,
    },
    now,
  );
}

export function allCards(state: SchwimmenState): Card[] {
  return [
    ...state.deck,
    ...state.discard,
    ...state.players.flatMap((player) => player.hand),
  ];
}

export function cardsBalanced(state: SchwimmenState): boolean {
  const cards = allCards(state);
  return cards.length === 52 && new Set(cards.map((card) => card.id)).size === 52;
}

/** Was am TV steht – Handkarten erst beim Aufdecken. */
export function schwimmenView(state: SchwimmenState): SchwimmenView {
  const turnId = state.players[state.turn]?.id ?? null;
  const revealed = state.phase === "aufdecken" || state.phase === "runde";
  return {
    code: state.code,
    phase: state.phase,
    round: state.round,
    turnId,
    seats: state.players.map((player) => ({
      id: player.id,
      name: player.name,
      cards: player.hand.length,
      strokes: player.strokes,
      active: player.id === turnId,
      out: isOut(player),
      avatarSeed: player.avatarSeed ?? null,
    })),
    deckCount: state.deck.length,
    discardTop: state.discard[state.discard.length - 1] ?? null,
    knockerId: state.knockerId,
    reveal: revealed
      ? state.players
          .filter((player) => player.hand.length === HAND_CARDS)
          .map((player) => {
            const row = state.result?.rows.find((entry) => entry.playerId === player.id);
            const score = scoreOf(player.hand);
            return {
              playerId: player.id,
              name: player.name,
              cards: row?.cards ?? player.hand,
              score: row?.score ?? score.score,
              label: row?.label ?? score.label,
            };
          })
      : null,
    result: state.result,
    total: allCards(state).length,
  };
}

/** Nur die eigene Hand – fremde Plätze gibt es hier nicht. */
export function schwimmenHand(state: SchwimmenState, playerId: string): SchwimmenHandView {
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du sitzt nicht an diesem Tisch.");
  const turnId = state.players[state.turn]?.id ?? null;
  return {
    code: state.code,
    playerId: player.id,
    name: player.name,
    cards: player.hand,
    phase: state.phase,
    myTurn: turnId === player.id,
    turnId,
    deckCount: state.deck.length,
    discardTop: state.discard[state.discard.length - 1] ?? null,
    drawn: state.drawn,
    strokes: player.strokes,
    knockerId: state.knockerId,
    knockerName: state.knockerId === player.id ? "Du" : (playerById(state, state.knockerId ?? "")?.name ?? null),
    result: state.result,
  };
}

/** Kurztext für die Ansage am TV und am Handy. */
export function describeCard(card: Card): string {
  return cardLabel(card);
}
