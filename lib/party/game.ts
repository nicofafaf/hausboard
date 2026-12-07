/**
 * Partymodus: eine Partie mit 2–8 Plätzen, acht Runden, Server führt Buch.
 *
 * Alles hier ist reine Logik: kein Zufall aus der Umgebung (nur der Seed),
 * keine Uhr außer den übergebenen Zeitstempeln, kein Netz.
 */
import { BOARD_SIZE, STAR_PRICE, step, tileAt } from "./board";
import type { Tile } from "./board";
import { drawEvent } from "./events";
import type { EventCard } from "./events";
import { ITEMS, MAX_ITEMS, itemById } from "./items";
import { seededRandom } from "../cards/deck";

export const MAX_PLAYERS = 8;
export const MIN_PLAYERS = 2;
export const ROUNDS = 8;
export const TURN_MS = 45_000;
export const REJOIN_MS = 60_000;
export const START_COINS = 10;
export const MAX_DICE = 10;

export type PartyPhase = "lobby" | "spiel" | "abend";

export interface PartyPlayer {
  id: string;
  name: string;
  avatarSeed: string | null;
  coins: number;
  /** Feld 0–43. */
  position: number;
  items: string[];
  /** Runden, die noch ausgesetzt werden. */
  skipTurns: number;
  lastSeenAt: number;
}

export interface PartyLog {
  id: string;
  text: string;
  playerId: string | null;
}

export interface PartyDice {
  playerId: string;
  roll: number;
  from: number;
  landed: number;
  to: number;
}

export interface PartyState {
  code: string;
  seed: string;
  phase: PartyPhase;
  round: number;
  /** Reihenfolge der Plätze; rotiert nach jeder Runde. */
  order: string[];
  turnIndex: number;
  players: PartyPlayer[];
  /** In P1 nur ein Feld – acht Spieler sind zwei Teams von vier. */
  teamMode: boolean;
  starOwner: string | null;
  dice: PartyDice | null;
  lastEvent: { playerId: string; card: EventCard } | null;
  turnStartedAt: number;
  deadlineAt: number;
  log: PartyLog[];
  updatedAt: number;
}

function log(state: PartyState, text: string, playerId: string | null = null): PartyLog[] {
  return [...state.log.slice(-30), { id: `${state.round}-${state.turnIndex}-${state.log.length + 1}`, text, playerId }];
}

export function playerById(state: PartyState, playerId: string): PartyPlayer | null {
  return state.players.find((player) => player.id === playerId) ?? null;
}

export function currentPlayer(state: PartyState): PartyPlayer | null {
  const id = state.order[state.turnIndex];
  return id ? playerById(state, id) : null;
}

export function createParty(
  code: string,
  seed: string,
  seats: { id: string; name: string; avatarSeed?: string | null }[],
  now: number,
  teamMode: boolean = false,
): PartyState {
  if (seats.length < 1) throw new Error("Ein Tisch braucht mindestens einen Platz.");
  if (seats.length > MAX_PLAYERS) throw new Error("Mehr als acht Plätze gibt es nicht.");
  if (new Set(seats.map((seat) => seat.id)).size !== seats.length) {
    throw new Error("Jede Person sitzt nur einmal am Tisch.");
  }

  return {
    code,
    seed,
    phase: "lobby",
    round: 1,
    order: seats.map((seat) => seat.id),
    turnIndex: 0,
    players: seats.map((seat, index) => ({
      id: seat.id,
      name: seat.name,
      avatarSeed: seat.avatarSeed ?? null,
      coins: START_COINS,
      position: (index * 5) % BOARD_SIZE,
      items: [],
      skipTurns: 0,
      lastSeenAt: now,
    })),
    teamMode,
    starOwner: null,
    dice: null,
    lastEvent: null,
    turnStartedAt: now,
    deadlineAt: now,
    log: [],
    updatedAt: now,
  };
}

export function joinParty(
  state: PartyState,
  seat: { id: string; name: string; avatarSeed?: string | null },
  now: number,
): PartyState {
  if (state.phase !== "lobby") throw new Error("Die Partie läuft schon.");
  if (state.players.length >= MAX_PLAYERS) throw new Error("Alle acht Plätze sind besetzt.");
  if (playerById(state, seat.id)) return touch(state, seat.id, now);

  const player: PartyPlayer = {
    id: seat.id,
    name: seat.name,
    avatarSeed: seat.avatarSeed ?? null,
    coins: START_COINS,
    position: (state.players.length * 5) % BOARD_SIZE,
    items: [],
    skipTurns: 0,
    lastSeenAt: now,
  };
  return {
    ...state,
    players: [...state.players, player],
    order: [...state.order, player.id],
    updatedAt: now,
    log: log(state, `${player.name} sitzt mit`),
  };
}

function touch(state: PartyState, playerId: string, now: number): PartyState {
  return {
    ...state,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, lastSeenAt: now } : player,
    ),
    updatedAt: now,
  };
}

/** Wiedereinstieg: innerhalb von 60 Sekunden ist der Platz reserviert. */
export function rejoinParty(state: PartyState, playerId: string, now: number): { state: PartyState; ok: boolean } {
  const player = playerById(state, playerId);
  if (!player) return { state, ok: false };
  if (now - player.lastSeenAt > REJOIN_MS) return { state, ok: false };
  return { state: touch(state, playerId, now), ok: true };
}

export function startParty(state: PartyState, now: number): PartyState {
  if (state.players.length < MIN_PLAYERS) throw new Error("Es fehlen Mitspieler.");
  return {
    ...state,
    phase: "spiel",
    round: 1,
    turnIndex: 0,
    turnStartedAt: now,
    deadlineAt: now + TURN_MS,
    updatedAt: now,
    log: log(state, `Runde 1 beginnt – ${playerById(state, state.order[0])?.name ?? "?"} würfelt`),
  };
}

function autoRoll(state: PartyState): number {
  const random = seededRandom(`${state.seed}:auto:${state.round}:${state.turnIndex}`);
  return 1 + Math.floor(random() * MAX_DICE);
}

function applyEvent(player: PartyPlayer, card: EventCard, random: () => number): { player: PartyPlayer; note: string } {
  switch (card.kind) {
    case "coins": {
      const coins = Math.max(0, player.coins + card.amount);
      return { player: { ...player, coins }, note: `${card.text} (${coins} Münzen)` };
    }
    case "move": {
      const position = step(player.position, card.amount);
      return { player: { ...player, position }, note: `${card.text} (Feld ${position + 1})` };
    }
    case "skip":
      return { player: { ...player, skipTurns: player.skipTurns + 1 }, note: card.text };
    case "item": {
      if (player.items.length >= MAX_ITEMS) return { player, note: `${card.text} – aber zwei Gegenstände sind das Maximum.` };
      const item = ITEMS[Math.floor(random() * ITEMS.length)];
      return { player: { ...player, items: [...player.items, item.id] }, note: `${card.text} (${item.name})` };
    }
    default:
      return { player, note: card.text };
  }
}

/** Ein Feldeffekt, genau einmal – deshalb gibt es hier keinen Wiedereintritt. */
function resolveTile(
  player: PartyPlayer,
  tile: Tile,
  random: () => number,
  context: { seed: string; round: number; turnIndex: number },
): { player: PartyPlayer; note: string; card: EventCard | null } {
  switch (tile.kind) {
    case "muenze":
      return {
        player: { ...player, coins: player.coins + (tile.coins ?? 0) },
        note: `${tile.name}: ${tile.coins ?? 0} Münzen`,
        card: null,
      };
    case "falle":
      return {
        player: { ...player, coins: Math.max(0, player.coins + (tile.coins ?? 0)) },
        note: `${tile.name}: ${tile.coins ?? 0} Münzen`,
        card: null,
      };
    case "schleuse":
      return {
        player: { ...player, skipTurns: player.skipTurns + 1 },
        note: `${tile.name}: eine Runde aussetzen`,
        card: null,
      };
    case "geist": {
      if (player.items.length > 0) {
        const lost = player.items[player.items.length - 1];
        return {
          player: { ...player, items: player.items.slice(0, -1) },
          note: `${tile.name}: ${itemById(lost)?.name ?? lost} ist weg`,
          card: null,
        };
      }
      return {
        player: { ...player, coins: Math.max(0, player.coins - 10) },
        note: `${tile.name}: 10 Münzen weg`,
        card: null,
      };
    }
    case "abkuerzung":
    case "sackgasse": {
      const to = tile.to ?? player.position;
      return {
        player: { ...player, position: to },
        note: tile.kind === "abkuerzung" ? `${tile.name}: Abkürzung auf Feld ${to + 1}` : `${tile.name}: zurück auf Feld ${to + 1}`,
        card: null,
      };
    }
    case "ereignis": {
      const card = drawEvent(context.seed, context.round, context.turnIndex, random());
      return { player, note: `${tile.name}: Karte gezogen`, card };
    }
    case "stern":
      return { player, note: `${tile.name}: Stern für ${STAR_PRICE} Münzen zu haben`, card: null };
    case "shop":
      return { player, note: `${tile.name}: Shop offen`, card: null };
    case "duell":
    case "minispiel-duell":
      return { player, note: `${tile.name}: Duell – Minispiele kommen später`, card: null };
    case "kreuzung":
      return { player, note: `${tile.name}: Kreuzung`, card: null };
    default:
      return { player, note: `${tile.name}: Ruhe`, card: null };
  }
}

function advanceTurn(state: PartyState, now: number): PartyState {
  let order = state.order;
  let round = state.round;
  let index = state.turnIndex;
  let players = state.players;
  const logs: string[] = [];

  for (let guard = 0; guard < MAX_PLAYERS * 2; guard += 1) {
    index += 1;
    if (index >= order.length) {
      index = 0;
      round += 1;
      // Wer anfängt, wechselt jede Runde.
      order = [...order.slice(1), order[0]];
    }
    if (round > ROUNDS) {
      return {
        ...state,
        players,
        order,
        phase: "abend",
        round: ROUNDS,
        turnIndex: 0,
        deadlineAt: 0,
        updatedAt: now,
        log: [...state.log.slice(-30), ...logs.map((text, i) => ({ id: `end-${i}`, text, playerId: null })), { id: "end", text: "Acht Runden sind gespielt", playerId: null }],
      };
    }
    const candidate = playerById({ ...state, players }, order[index]);
    if (!candidate) break;
    if (candidate.skipTurns > 0) {
      players = players.map((player) =>
        player.id === candidate.id ? { ...player, skipTurns: player.skipTurns - 1 } : player,
      );
      logs.push(`${candidate.name} setzt aus`);
      continue;
    }
    break;
  }

  const next = playerById({ ...state, players }, order[index]);
  return {
    ...state,
    players,
    order,
    round,
    turnIndex: index,
    turnStartedAt: now,
    deadlineAt: now + TURN_MS,
    updatedAt: now,
    log: [...state.log.slice(-30), ...logs.map((text, i) => ({ id: `${round}-skip-${i}`, text, playerId: null })), ...(next ? [{ id: `${round}-turn-${index}`, text: `${next.name} ist dran`, playerId: next.id }] : [])],
  };
}

/** Würfeln und ziehen – der Effekt des Zielfelds wird genau einmal ausgelöst. */
export function rollTurn(
  state: PartyState,
  playerId: string,
  now: number,
  forcedRoll?: number,
): PartyState {
  if (state.phase !== "spiel") throw new Error("Gerade wird nicht gespielt.");
  const player = currentPlayer(state);
  if (!player || player.id !== playerId) throw new Error("Du bist nicht dran.");

  const roll = forcedRoll ?? autoRoll(state);
  if (!Number.isInteger(roll) || roll < 1 || roll > MAX_DICE) throw new Error("Der Würfel zeigt 1 bis 10.");

  const from = player.position;
  const landed = step(from, roll);
  const random = seededRandom(`${state.seed}:tile:${state.round}:${state.turnIndex}:${roll}`);
  const tile = tileAt(landed);
  // Erst auf das Feld stellen, dann seinen Effekt auslösen.
  const resolved = resolveTile({ ...player, position: landed }, tile, random, {
    seed: state.seed,
    round: state.round,
    turnIndex: state.turnIndex,
  });

  let moved = { ...resolved.player, lastSeenAt: now };
  let note = resolved.note;
  let lastEvent: PartyState["lastEvent"] = null;

  if (resolved.card) {
    const applied = applyEvent(moved, resolved.card, random);
    moved = applied.player;
    note = `${tile.name}: ${resolved.card.text}`;
    lastEvent = { playerId, card: resolved.card };
  }

  const players = state.players.map((entry) => (entry.id === playerId ? moved : entry));
  const withLogs: PartyState = {
    ...state,
    players,
    dice: { playerId, roll, from, landed, to: moved.position },
    lastEvent,
    updatedAt: now,
    log: [...state.log.slice(-30), { id: `${state.round}-${state.turnIndex}-roll`, text: `${player.name} würfelt ${roll}: ${note}`, playerId }],
  };

  return advanceTurn(withLogs, now);
}

/** Nach 45 Sekunden würfelt der Server selbst. */
export function autoRollIfDue(state: PartyState, now: number): PartyState {
  if (state.phase !== "spiel") return state;
  if (now < state.deadlineAt) return state;
  const player = currentPlayer(state);
  if (!player) return state;
  return rollTurn(state, player.id, now, autoRoll(state));
}

export function buyItem(state: PartyState, playerId: string, itemId: string, now: number): PartyState {
  if (state.phase !== "spiel") throw new Error("Gerade wird nicht gespielt.");
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du spielst nicht mit.");
  if (tileAt(player.position).kind !== "shop") throw new Error("Hier gibt es keinen Shop.");
  const item = itemById(itemId);
  if (!item) throw new Error("Diesen Gegenstand gibt es nicht.");
  if (player.items.length >= MAX_ITEMS) throw new Error("Mehr als zwei Gegenstände gehen nicht.");
  if (player.coins < item.price) throw new Error("Dafür reichen die Münzen nicht.");

  const players = state.players.map((entry) =>
    entry.id === playerId
      ? { ...entry, coins: entry.coins - item.price, items: [...entry.items, item.id], lastSeenAt: now }
      : entry,
  );
  return {
    ...state,
    players,
    updatedAt: now,
    log: [...state.log.slice(-30), { id: `${state.round}-buy-${player.items.length}`, text: `${player.name} kauft ${item.name}`, playerId }],
  };
}

/** Der Stern wandert zur Person, die ihn kauft. */
export function buyStar(state: PartyState, playerId: string, now: number): PartyState {
  if (state.phase !== "spiel") throw new Error("Gerade wird nicht gespielt.");
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du spielst nicht mit.");
  if (tileAt(player.position).kind !== "stern") throw new Error("Hier gibt es keinen Stern.");
  if (player.coins < STAR_PRICE) throw new Error("Dafür reichen die Münzen nicht.");

  const players = state.players.map((entry) =>
    entry.id === playerId
      ? { ...entry, coins: entry.coins - STAR_PRICE, lastSeenAt: now }
      : entry,
  );
  return {
    ...state,
    players,
    starOwner: playerId,
    updatedAt: now,
    log: [
      ...state.log.slice(-30),
      { id: `${state.round}-star-${playerId}`, text: `${player.name} kauft den Stern`, playerId },
    ],
  };
}

/* ---------------------------------------------------------------- */
/* Sichten                                                            */
/* ---------------------------------------------------------------- */

export interface PartySeatView {
  id: string;
  name: string;
  avatarSeed: string | null;
  coins: number;
  position: number;
  items: string[];
  skipTurns: number;
  active: boolean;
  star: boolean;
}

export interface PartyView {
  code: string;
  phase: PartyPhase;
  round: number;
  rounds: number;
  turnId: string | null;
  turnName: string;
  deadlineAt: number;
  teamMode: boolean;
  starOwner: string | null;
  dice: PartyDice | null;
  seats: PartySeatView[];
  log: PartyLog[];
  lastEvent: { playerId: string; card: EventCard } | null;
}

export function partyView(state: PartyState): PartyView {
  const current = currentPlayer(state);
  return {
    code: state.code,
    phase: state.phase,
    round: state.round,
    rounds: ROUNDS,
    turnId: current?.id ?? null,
    turnName: current?.name ?? "",
    deadlineAt: state.deadlineAt,
    teamMode: state.teamMode,
    starOwner: state.starOwner,
    dice: state.dice,
    seats: state.players.map((player) => ({
      id: player.id,
      name: player.name,
      avatarSeed: player.avatarSeed,
      coins: player.coins,
      position: player.position,
      items: player.items,
      skipTurns: player.skipTurns,
      active: current?.id === player.id,
      star: state.starOwner === player.id,
    })),
    log: state.log.slice(-10),
    lastEvent: state.lastEvent,
  };
}

export interface PartyHandView {
  code: string;
  playerId: string;
  name: string;
  phase: PartyPhase;
  round: number;
  coins: number;
  position: number;
  items: string[];
  skipTurns: number;
  isTurn: boolean;
  canRoll: boolean;
  canBuy: boolean;
  canBuyStar: boolean;
  starTile: boolean;
  shopTile: boolean;
  shop: typeof ITEMS;
  deadlineAt: number;
  starOwner: string | null;
  log: PartyLog[];
  lastEvent: { playerId: string; card: EventCard } | null;
}

export function partyHand(state: PartyState, playerId: string): PartyHandView {
  const player = playerById(state, playerId);
  if (!player) throw new Error("Du spielst nicht mit.");
  const current = currentPlayer(state);
  const isTurn = state.phase === "spiel" && current?.id === playerId;
  const tile = tileAt(player.position);

  return {
    code: state.code,
    playerId: player.id,
    name: player.name,
    phase: state.phase,
    round: state.round,
    coins: player.coins,
    position: player.position,
    items: player.items,
    skipTurns: player.skipTurns,
    isTurn,
    canRoll: isTurn && player.skipTurns === 0,
    canBuy: isTurn && tile.kind === "shop" && player.items.length < MAX_ITEMS && player.coins > 0,
    canBuyStar: isTurn && tile.kind === "stern" && player.coins >= STAR_PRICE,
    starTile: tile.kind === "stern",
    shopTile: tile.kind === "shop",
    shop: ITEMS,
    deadlineAt: state.deadlineAt,
    starOwner: state.starOwner,
    log: state.log.slice(-6),
    lastEvent: state.lastEvent,
  };
}
