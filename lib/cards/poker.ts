/**
 * Fünf-Karten-Ziehpoker für den Familienabend.
 *
 * Chips haben keinen Geldwert: Startstapel 500, Small Blind 10, Big Blind 20,
 * kein All-in-Zwang. Wer setzt, setzt höchstens seinen Stapel; wer bei 0 ankommt,
 * setzt die Hand aus und bekommt danach einen Nachkauf angeboten.
 *
 * Alles hier ist reine Logik: kein Zufall aus der Umgebung, keine Uhr, kein Netz.
 */
import { buildDeck, shuffledDeck, sortHand } from "./deck";
import type { Card, Rank } from "./deck";

export const START_STACK = 500;
export const SMALL_BLIND = 10;
export const BIG_BLIND = 20;
export const HAND_SIZE = 5;
export const MAX_DISCARD = 3;
export const MAX_PLAYERS = 6;

export type PokerPhase = "geben" | "tauschen" | "setzen" | "zeigen" | "showdown" | "abend";

export type HandCategory =
  | "royal-flush"
  | "straight-flush"
  | "four"
  | "full-house"
  | "flush"
  | "straight"
  | "three"
  | "two-pair"
  | "pair"
  | "high";

const CATEGORY_ORDER: HandCategory[] = [
  "royal-flush",
  "straight-flush",
  "four",
  "full-house",
  "flush",
  "straight",
  "three",
  "two-pair",
  "pair",
  "high",
];

const CATEGORY_LABEL: Record<HandCategory, string> = {
  "royal-flush": "Royal Flush",
  "straight-flush": "Straße in einer Farbe",
  four: "Vierling",
  "full-house": "Full House",
  flush: "Flush",
  straight: "Straße",
  three: "Drilling",
  "two-pair": "Zwei Paare",
  pair: "Paar",
  high: "Hoch",
};

export interface HandValue {
  category: HandCategory;
  /** Vergleichswerte von der wichtigsten zur letzten Karte. */
  rank: number[];
  label: string;
}

/** Ass = 14, Bilder = 10, Zahlen wie aufgedruckt. */
export function rankValue(rank: Rank): number {
  switch (rank) {
    case "ass":
      return 14;
    case "koenig":
      return 13;
    case "dame":
      return 12;
    case "bube":
      return 11;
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

function straightHigh(values: readonly number[]): number | null {
  const unique = [...new Set(values)].sort((a, b) => b - a);
  if (unique.length !== 5) return null;
  if (unique[0] - unique[4] === 4) return unique[0];
  // Ass zählt auch unten: A-2-3-4-5 ist eine Straße bis Fünf.
  if (unique[0] === 14 && unique[1] === 5 && unique[4] === 2) return 5;
  return null;
}

/**
 * Wert einer Fünf-Karten-Hand. Reihenfolge: Royal Flush, Straight Flush,
 * Vierling, Full House, Flush, Straße, Drilling, Zwei Paare, Paar, Hoch.
 */
export function evaluateFive(cards: readonly Card[]): HandValue {
  if (cards.length !== HAND_SIZE) {
    return { category: "high", rank: [0], label: "Keine fünf Karten" };
  }

  const values = cards.map((card) => rankValue(card.rank)).sort((a, b) => b - a);
  const flush = cards.every((card) => card.suit === cards[0].suit);
  const high = straightHigh(values);

  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const grouped = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);

  if (flush && high === 14) {
    return { category: "royal-flush", rank: [14], label: "Royal Flush" };
  }
  if (flush && high !== null) {
    return { category: "straight-flush", rank: [high], label: `${CATEGORY_LABEL["straight-flush"]} bis ${high}` };
  }
  if (grouped[0][1] === 4) {
    return { category: "four", rank: [grouped[0][0], grouped[1][0]], label: `${CATEGORY_LABEL.four} ${grouped[0][0]}` };
  }
  if (grouped[0][1] === 3 && grouped[1][1] === 2) {
    return {
      category: "full-house",
      rank: [grouped[0][0], grouped[1][0]],
      label: `${CATEGORY_LABEL["full-house"]} ${grouped[0][0]} über ${grouped[1][0]}`,
    };
  }
  if (flush) {
    return { category: "flush", rank: values, label: `${CATEGORY_LABEL.flush} bis ${values[0]}` };
  }
  if (high !== null) {
    return { category: "straight", rank: [high], label: `${CATEGORY_LABEL.straight} bis ${high}` };
  }
  if (grouped[0][1] === 3) {
    const kickers = grouped.slice(1).map(([value]) => value);
    return { category: "three", rank: [grouped[0][0], ...kickers], label: `${CATEGORY_LABEL.three} ${grouped[0][0]}` };
  }
  if (grouped[0][1] === 2 && grouped[1][1] === 2) {
    const [first, second] = [grouped[0][0], grouped[1][0]].sort((a, b) => b - a);
    const kicker = grouped[2][0];
    return {
      category: "two-pair",
      rank: [first, second, kicker],
      label: `${CATEGORY_LABEL["two-pair"]} ${first} und ${second}`,
    };
  }
  if (grouped[0][1] === 2) {
    const kickers = grouped.slice(1).map(([value]) => value);
    return { category: "pair", rank: [grouped[0][0], ...kickers], label: `${CATEGORY_LABEL.pair} ${grouped[0][0]}` };
  }
  return { category: "high", rank: values, label: `${CATEGORY_LABEL.high} ${values[0]}` };
}

/** > 0 heißt: links gewinnt. 0 heißt echtes Unentschieden. */
export function compareValues(left: HandValue, right: HandValue): number {
  const leftRank = CATEGORY_ORDER.indexOf(left.category);
  const rightRank = CATEGORY_ORDER.indexOf(right.category);
  if (leftRank !== rightRank) return rightRank - leftRank;
  const length = Math.max(left.rank.length, right.rank.length);
  for (let index = 0; index < length; index += 1) {
    const a = left.rank[index] ?? 0;
    const b = right.rank[index] ?? 0;
    if (a !== b) return a - b;
  }
  return 0;
}

export interface PokerPlayer {
  id: string;
  name: string;
  avatarSeed: string | null;
  stack: number;
  hand: Card[];
  /** In dieser Runde gesetzt. */
  bet: number;
  folded: boolean;
  /** Hat in dieser Runde getauscht. */
  drew: boolean;
  /** Hat in dieser Runde gesetzt oder gepasst. */
  acted: boolean;
  /** Hat beim Aufdecken seine Karten gezeigt. */
  shown: boolean;
  /** Steht bei 0 Chips: setzt die Hand aus. */
  sittingOut: boolean;
}

export interface PokerEvent {
  id: string;
  playerId: string | null;
  name: string;
  action: "blind" | "call" | "fold" | "draw" | "show" | "win" | "deal";
  amount: number;
  text: string;
}

export interface PokerResultRow {
  playerId: string;
  name: string;
  cards: Card[];
  value: HandValue;
  winner: boolean;
  shown: boolean;
  net: number;
}

export interface PokerState {
  code: string;
  seed: string;
  round: number;
  phase: PokerPhase;
  players: PokerPlayer[];
  deck: Card[];
  /** Abgeworfene Karten: bleiben aus dem Spiel, bis neu gegeben wird. */
  muck: Card[];
  pot: number;
  currentBet: number;
  turn: number;
  dealerIndex: number;
  smallBlindIndex: number;
  bigBlindIndex: number;
  winners: string[] | null;
  results: PokerResultRow[] | null;
  history: PokerEvent[];
  updatedAt: number;
}

export function isInHand(player: PokerPlayer): boolean {
  return !player.folded && !player.sittingOut;
}

function activeCount(state: PokerState): number {
  return state.players.filter((player) => !player.sittingOut).length;
}

function nextIndex(state: PokerState, from: number, predicate: (player: PokerPlayer) => boolean): number {
  const count = state.players.length;
  for (let step = 1; step <= count; step += 1) {
    const index = (from + step) % count;
    if (predicate(state.players[index])) return index;
  }
  return -1;
}

function event(
  state: PokerState,
  playerId: string | null,
  name: string,
  action: PokerEvent["action"],
  amount: number,
  text: string,
): PokerEvent[] {
  const entry: PokerEvent = {
    id: `${state.round}-${state.history.length + 1}`,
    playerId,
    name,
    action,
    amount,
    text,
  };
  return [...state.history.slice(-40), entry];
}

export function createPoker(
  code: string,
  seed: string,
  players: { id: string; name: string; avatarSeed?: string | null; stack?: number }[],
  now: number,
): PokerState {
  if (players.length < 1) throw new Error("Ein Tisch braucht mindestens einen Platz.");
  if (players.length > MAX_PLAYERS) throw new Error("Mehr als sechs Plätze gibt es nicht.");
  const seen = new Set<string>();
  for (const player of players) {
    if (seen.has(player.id)) throw new Error("Jede Person sitzt nur einmal am Tisch.");
    seen.add(player.id);
  }

  return {
    code,
    seed,
    round: 0,
    phase: "geben",
    players: players.map((player) => ({
      id: player.id,
      name: player.name,
      avatarSeed: player.avatarSeed ?? null,
      stack: player.stack ?? START_STACK,
      hand: [],
      bet: 0,
      folded: false,
      drew: false,
      acted: false,
      shown: false,
      sittingOut: (player.stack ?? START_STACK) <= 0,
    })),
    deck: [],
    muck: [],
    pot: 0,
    currentBet: 0,
    turn: 0,
    dealerIndex: 0,
    smallBlindIndex: 1 % players.length,
    bigBlindIndex: 2 % players.length,
    winners: null,
    results: null,
    history: [],
    updatedAt: now,
  };
}

/** Geben: Blinds setzen, fünf Karten je Person, dann tauschen. */
export function dealHand(state: PokerState, now: number): PokerState {
  const inHand = state.players.filter((player) => !player.sittingOut);
  if (inHand.length < 2) throw new Error("Es sind nicht genug Leute mit Chips da.");

  const round = state.round + 1;
  const deck = shuffledDeck(`${state.seed}:poker:${round}`);
  const muck: Card[] = [];
  const previousDealer = state.round === 0 ? -1 : state.dealerIndex;
  const dealerIndex = nextIndex(state, previousDealer, (player) => !player.sittingOut);
  const smallBlindIndex = nextIndex(state, dealerIndex, (player) => !player.sittingOut);
  const bigBlindIndex = nextIndex(state, smallBlindIndex, (player) => !player.sittingOut);

  const players: PokerPlayer[] = state.players.map((player) => {
    if (player.sittingOut) {
      return { ...player, hand: [], bet: 0, folded: false, drew: false, acted: false, shown: false };
    }
    return { ...player, hand: [], bet: 0, folded: false, drew: false, acted: false, shown: false };
  });

  const draw = deck.slice();
  const dealt = players.map((player) => {
    if (player.sittingOut) return player;
    return { ...player, hand: sortHand(draw.splice(0, HAND_SIZE)) };
  });

  let history: PokerEvent[] = [
    ...state.history,
    {
      id: `${round}-deal`,
      playerId: null,
      name: "",
      action: "deal",
      amount: 0,
      text: `Runde ${round} wird gegeben`,
    },
  ];

  const posted = dealt.map((player, index) => {
    const blind = index === smallBlindIndex ? SMALL_BLIND : index === bigBlindIndex ? BIG_BLIND : 0;
    if (blind === 0) return player;
    const amount = Math.min(blind, player.stack);
    history = [
      ...history,
      {
        id: `${round}-blind-${index}`,
        playerId: player.id,
        name: player.name,
        action: "blind",
        amount,
        text: `${player.name} setzt ${amount} Blind`,
      },
    ];
    return { ...player, stack: player.stack - amount, bet: amount };
  });

  const pot = posted.reduce((total, player) => total + player.bet, 0);
  const currentBet = posted.reduce((best, player) => Math.max(best, player.bet), 0);
  const turn = nextIndex({ ...state, players: posted }, bigBlindIndex, (player) => isInHand(player));

  return {
    ...state,
    round,
    phase: "tauschen",
    players: posted,
    deck: draw,
    muck,
    pot,
    currentBet,
    dealerIndex,
    smallBlindIndex,
    bigBlindIndex,
    turn: turn === -1 ? bigBlindIndex : turn,
    winners: null,
    results: null,
    history,
    updatedAt: now,
  };
}

function advance(state: PokerState, now: number): PokerState {
  const inRound = state.players.filter((player) => isInHand(player));
  const pending = inRound.filter((player) => (state.phase === "tauschen" ? !player.drew : !player.acted));

  let next: PokerState = { ...state, updatedAt: now };
  if (pending.length === 0) {
    if (state.phase === "tauschen") {
      return {
        ...next,
        phase: "setzen",
        turn: nextIndex(state, state.dealerIndex, (player) => isInHand(player)),
        history: event(state, null, "", "deal", 0, "Jetzt wird gesetzt"),
      };
    }
    if (state.phase === "setzen") {
      return { ...next, phase: "zeigen", turn: -1 };
    }
    return next;
  }

  const turn = nextIndex(state, state.turn, (player) =>
    isInHand(player) && (state.phase === "tauschen" ? !player.drew : !player.acted),
  );
  next = { ...next, turn: turn === -1 ? state.turn : turn };
  return next;
}

/** Bis zu drei Karten tauschen – einmal pro Runde. */
export function discardCards(
  state: PokerState,
  playerId: string,
  cardIds: readonly string[],
  now: number,
): PokerState {
  if (state.phase !== "tauschen") throw new Error("Jetzt wird nicht getauscht.");
  const player = state.players[state.turn];
  if (!player || player.id !== playerId) throw new Error("Du bist nicht dran.");
  if (player.drew) throw new Error("Du hast schon getauscht.");
  const unique = [...new Set(cardIds)];
  if (unique.length > MAX_DISCARD) throw new Error("Höchstens drei Karten tauschen.");
  for (const id of unique) {
    if (!player.hand.some((card) => card.id === id)) throw new Error("Diese Karte hast du nicht.");
  }

  const deck = state.deck.slice();
  const fresh = deck.splice(0, unique.length);
  const kept = player.hand.filter((card) => !unique.includes(card.id));
  const hand = sortHand([...kept, ...fresh]);
  const players = state.players.map((entry) =>
    entry.id === playerId ? { ...entry, hand, drew: true } : entry,
  );
  const history = event(
    state,
    playerId,
    player.name,
    "draw",
    unique.length,
    unique.length === 0 ? `${player.name} tauscht keine Karte` : `${player.name} tauscht ${unique.length} Karte(n)`,
  );

  return advance({ ...state, players, deck, muck: [...state.muck, ...unique.map((id) => player.hand.find((card) => card.id === id)!)], history }, now);
}

/** Mitgehen: höchstens bis zum eigenen Stapel, ohne All-in-Zwang. */
export function callBet(state: PokerState, playerId: string, now: number): PokerState {
  if (state.phase !== "setzen") throw new Error("Jetzt wird nicht gesetzt.");
  const player = state.players[state.turn];
  if (!player || player.id !== playerId) throw new Error("Du bist nicht dran.");
  if (player.acted) throw new Error("Du hast schon gesetzt.");

  const open = Math.max(0, state.currentBet - player.bet);
  const amount = Math.min(open, player.stack);
  const players = state.players.map((entry) =>
    entry.id === playerId
      ? { ...entry, stack: entry.stack - amount, bet: entry.bet + amount, acted: true }
      : entry,
  );
  const history = event(
    state,
    playerId,
    player.name,
    "call",
    amount,
    amount === 0 ? `${player.name} geht mit` : `${player.name} legt ${amount} dazu`,
  );

  return advance(
    {
      ...state,
      players,
      pot: state.pot + amount,
      currentBet: Math.max(state.currentBet, player.bet + amount),
      history,
    },
    now,
  );
}

/** Passen kostet nichts und zählt nicht als Einsatz. */
export function foldHand(state: PokerState, playerId: string, now: number): PokerState {
  if (state.phase !== "setzen") throw new Error("Jetzt wird nicht gepasst.");
  const player = state.players[state.turn];
  if (!player || player.id !== playerId) throw new Error("Du bist nicht dran.");
  if (player.acted) throw new Error("Du hast schon gesetzt.");

  const players = state.players.map((entry) =>
    entry.id === playerId ? { ...entry, folded: true, acted: true } : entry,
  );
  const history = event(state, playerId, player.name, "fold", 0, `${player.name} passt`);
  const remaining = players.filter((entry) => isInHand(entry));

  if (remaining.length === 1) {
    // Alle anderen sind raus: der Letzte nimmt den Topf, ohne zu zeigen.
    const winner = remaining[0];
    const nextPlayers = players.map((entry) =>
      entry.id === winner.id ? { ...entry, stack: entry.stack + state.pot } : entry,
    );
    const results: PokerResultRow[] = state.players.map((entry) => ({
      playerId: entry.id,
      name: entry.name,
      cards: nextPlayers.find((next) => next.id === entry.id)?.hand ?? [],
      value: evaluateFive(entry.hand.length === HAND_SIZE ? entry.hand : []),
      winner: entry.id === winner.id,
      shown: false,
      net: (nextPlayers.find((next) => next.id === entry.id)?.stack ?? 0) - (entry.stack + entry.bet),
    }));
    return {
      ...state,
      players: nextPlayers,
      phase: "showdown",
      turn: -1,
      winners: [winner.id],
      results,
      history: event(
        { ...state, history },
        winner.id,
        winner.name,
        "win",
        state.pot,
        `${winner.name} nimmt ${state.pot} – alle anderen passen`,
      ),
      updatedAt: now,
    };
  }

  return advance({ ...state, players, history }, now);
}

/** Beim Aufdecken zeigt jede Person ihre Karten; der Server merkt es sich. */
export function showHand(state: PokerState, playerId: string, now: number): PokerState {
  if (state.phase !== "zeigen" && state.phase !== "showdown") {
    throw new Error("Jetzt wird nicht gezeigt.");
  }
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Du sitzt nicht am Tisch.");
  const players = state.players.map((entry) => (entry.id === playerId ? { ...entry, shown: true } : entry));
  const next = { ...state, players, updatedAt: now };
  const waiting = players.filter((entry) => isInHand(entry) && !entry.shown);
  if (waiting.length === 0) return showdown(next, now);
  return next;
}

/** Vergleich und Auszahlung – bei Gleichstand wird geteilt. */
export function showdown(state: PokerState, now: number): PokerState {
  const contenders = state.players.filter((player) => isInHand(player));
  if (contenders.length === 0) throw new Error("Niemand hat Karten gezeigt.");

  const scored = contenders.map((player) => ({ player, value: evaluateFive(player.hand) }));
  const best = scored.reduce((winner, entry) => (compareValues(entry.value, winner.value) > 0 ? entry : winner));
  const winners = scored.filter((entry) => compareValues(entry.value, best.value) === 0).map((entry) => entry.player.id);

  const share = Math.floor(state.pot / winners.length);
  const remainder = state.pot - share * winners.length;
  let extra = remainder;
  const players = state.players.map((player) => {
    if (!winners.includes(player.id)) {
      return { ...player, shown: player.shown || isInHand(player) };
    }
    const bonus = extra > 0 ? 1 : 0;
    extra -= bonus;
    return { ...player, stack: player.stack + share + bonus, shown: true };
  });

  const results: PokerResultRow[] = state.players.map((player) => {
    const value = player.hand.length === HAND_SIZE ? evaluateFive(player.hand) : evaluateFive([]);
    const after = players.find((entry) => entry.id === player.id);
    return {
      playerId: player.id,
      name: player.name,
      cards: player.hand,
      value,
      winner: winners.includes(player.id),
      shown: isInHand(player),
      // Was vor der Hand auf dem Stapel lag, ist der Vergleichspunkt.
      net: (after?.stack ?? player.stack) - (player.stack + player.bet),
    };
  });

  const names = players.filter((player) => winners.includes(player.id)).map((player) => player.name).join(" und ");
  const text = winners.length > 1 ? `${names} teilen den Topf` : `${names} gewinnt ${state.pot}`;

  return {
    ...state,
    players,
    phase: "showdown",
    turn: -1,
    winners,
    results,
    history: [...state.history, {
      id: `${state.round}-win`,
      playerId: winners[0] ?? null,
      name: names,
      action: "win" as const,
      amount: state.pot,
      text,
    }],
    updatedAt: now,
  };
}

/** Nachkauf: 500 ohne Wert, nur wer leer ist. */
export function rebuy(state: PokerState, playerId: string, now: number): PokerState {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Du sitzt nicht am Tisch.");
  if (player.stack > 0) throw new Error("Du hast noch Chips.");
  const players = state.players.map((entry) =>
    entry.id === playerId
      ? { ...entry, stack: START_STACK, sittingOut: false, folded: false, acted: false, drew: false, shown: false }
      : entry,
  );
  return {
    ...state,
    players,
    history: event(state, playerId, player.name, "deal", START_STACK, `${player.name} kauft 500 nach`),
    updatedAt: now,
  };
}

/** Neue Hand nach dem Vergleich; leere Stapel setzen aus. */
export function nextHand(state: PokerState, now: number): PokerState {
  if (state.phase !== "showdown") throw new Error("Die Hand ist noch nicht vorbei.");
  const players = state.players.map((player) => ({
    ...player,
    sittingOut: player.stack <= 0,
    hand: [],
    bet: 0,
    folded: false,
    drew: false,
    acted: false,
    shown: false,
  }));
  return dealHand(
    {
      ...state,
      players,
      pot: 0,
      currentBet: 0,
      winners: null,
      results: null,
      phase: "geben",
    },
    now,
  );
}

export function finishEvening(state: PokerState, now: number): PokerState {
  return { ...state, phase: "abend", turn: -1, updatedAt: now };
}

/* ---------------------------------------------------------------- */
/* Sichten: der TV sieht nur Öffentliches, die Hand nur das Eigene.  */
/* ---------------------------------------------------------------- */

export interface PokerSeatView {
  id: string;
  name: string;
  avatarSeed: string | null;
  stack: number;
  bet: number;
  cards: number;
  folded: boolean;
  sittingOut: boolean;
  active: boolean;
  dealer: boolean;
  smallBlind: boolean;
  bigBlind: boolean;
  shown: boolean;
}

export interface PokerView {
  code: string;
  round: number;
  phase: PokerPhase;
  pot: number;
  currentBet: number;
  turnId: string | null;
  deckCount: number;
  seats: PokerSeatView[];
  history: PokerEvent[];
  winners: string[] | null;
  results: PokerResultRow[] | null;
  /** Nur beim Aufdecken gefüllt und nur für gezeigte Hände. */
  showdown: { playerId: string; name: string; cards: Card[]; label: string; winner: boolean }[] | null;
}

export function pokerView(state: PokerState): PokerView {
  const turnId = state.phase === "tauschen" || state.phase === "setzen"
    ? (state.players[state.turn]?.id ?? null)
    : null;
  const reveal = state.phase === "zeigen" || state.phase === "showdown" || state.phase === "abend";

  return {
    code: state.code,
    round: state.round,
    phase: state.phase,
    pot: state.pot,
    currentBet: state.currentBet,
    turnId,
    deckCount: state.deck.length,
    seats: state.players.map((player, index) => ({
      id: player.id,
      name: player.name,
      avatarSeed: player.avatarSeed,
      stack: player.stack,
      bet: player.bet,
      cards: player.hand.length,
      folded: player.folded,
      sittingOut: player.sittingOut,
      active: turnId === player.id,
      dealer: index === state.dealerIndex,
      smallBlind: index === state.smallBlindIndex,
      bigBlind: index === state.bigBlindIndex,
      shown: player.shown,
    })),
    history: state.history.slice(-8),
    winners: state.winners,
    results: state.results,
    showdown: reveal
      ? state.players
          .filter((player) => player.hand.length === HAND_SIZE && player.shown)
          .map((player) => {
            const value = evaluateFive(player.hand);
            return {
              playerId: player.id,
              name: player.name,
              cards: player.hand,
              label: value.label,
              winner: (state.winners ?? []).includes(player.id),
            };
          })
      : null,
  };
}

export interface PokerHandView {
  code: string;
  playerId: string;
  name: string;
  stack: number;
  bet: number;
  phase: PokerPhase;
  myTurn: boolean;
  cards: Card[];
  pot: number;
  currentBet: number;
  toCall: number;
  deckCount: number;
  folded: boolean;
  sittingOut: boolean;
  drew: boolean;
  shown: boolean;
  canDraw: boolean;
  canBet: boolean;
  canShow: boolean;
  canRebuy: boolean;
  winners: string[] | null;
  results: PokerResultRow[] | null;
  history: PokerEvent[];
}

export function pokerHand(state: PokerState, playerId: string): PokerHandView {
  const player = state.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Du sitzt nicht an diesem Tisch.");
  const turnId = state.phase === "tauschen" || state.phase === "setzen"
    ? (state.players[state.turn]?.id ?? null)
    : null;
  const myTurn = turnId === player.id;

  return {
    code: state.code,
    playerId: player.id,
    name: player.name,
    stack: player.stack,
    bet: player.bet,
    phase: state.phase,
    myTurn,
    cards: player.hand,
    pot: state.pot,
    currentBet: state.currentBet,
    toCall: Math.max(0, Math.min(state.currentBet - player.bet, player.stack)),
    deckCount: state.deck.length,
    folded: player.folded,
    sittingOut: player.sittingOut,
    drew: player.drew,
    shown: player.shown,
    canDraw: myTurn && state.phase === "tauschen" && !player.drew,
    canBet: myTurn && state.phase === "setzen" && !player.folded,
    canShow:
      (state.phase === "zeigen" || state.phase === "showdown") && isInHand(player) && !player.shown,
    canRebuy: player.stack === 0 && (state.phase === "showdown" || state.phase === "geben"),
    winners: state.winners,
    results: state.results,
    history: state.history.slice(-6),
  };
}

/** Alle Karten einer Hand, für Tests und Bilanzen. */
export function allCards(state: PokerState): Card[] {
  const cards = [...state.deck, ...state.muck];
  for (const player of state.players) cards.push(...player.hand);
  return cards;
}

/** Keine Karte doppelt im Spiel. */
export function cardsBalanced(state: PokerState): boolean {
  const cards = allCards(state);
  return new Set(cards.map((card) => card.id)).size === cards.length && cards.length === buildDeck().length;
}
