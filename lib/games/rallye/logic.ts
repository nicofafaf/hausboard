/**
 * Rundenlogik der Hausrallye – reine Funktionen auf einem Raum-Objekt.
 * Serverzeit kommt von außen, der Würfel nimmt eine Zufallsquelle entgegen,
 * damit Tests feste Würfe spielen können.
 */
import {
  RALLYE_EFFECTS,
  RALLYE_GOAL_INDEX,
  RALLYE_TILES,
  tileAt,
  tileFullName,
  type RallyeTile,
} from "./board";
import type { GamePlayer, RallyeRoom } from "../types";
import {
  MINIGAME_ANNOUNCE_MS,
  MINIGAME_RESULT_MS,
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  minigameTitle,
  pickMinigame,
  pointsForResult,
  type MinigameInput,
} from "./minigames/framework";

export const RALLYE_MIN_PLAYERS = 2;
export const RALLYE_MAX_PLAYERS = 4;
export const RALLYE_MIN_ROUNDS = 5;
export const RALLYE_MAX_ROUNDS = 15;
export const RALLYE_DEFAULT_ROUNDS = 8;
export const RALLYE_DIE_SIDES = 6;

export function clampRounds(value: number | undefined): number {
  const rounds = Number.isFinite(value) ? Math.round(Number(value)) : RALLYE_DEFAULT_ROUNDS;
  return Math.min(RALLYE_MAX_ROUNDS, Math.max(RALLYE_MIN_ROUNDS, rounds));
}

/** Gleichverteilter Würfel 1..6, nie 0 und nie 7. */
export function rollDie(random: () => number = Math.random): number {
  const raw = random();
  const safe = Number.isFinite(raw) ? Math.min(0.999999, Math.max(0, raw)) : 0;
  return 1 + Math.floor(safe * RALLYE_DIE_SIDES);
}

export function startRallye(
  room: RallyeRoom,
  actorId: string,
  now: number,
  rounds?: number,
): RallyeRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet die Runde.");
  if (room.phase !== "lobby") throw new Error("Die Runde läuft bereits.");
  if (room.players.length < RALLYE_MIN_PLAYERS) {
    throw new Error("Für die Rallye braucht es mindestens zwei Spieler.");
  }
  if (room.players.length > RALLYE_MAX_PLAYERS) {
    throw new Error("Die Rallye spielt mit höchstens vier Personen.");
  }

  const next = structuredClone(room);
  next.totalRounds = clampRounds(rounds);
  next.round = 1;
  next.roundsPlayed = 1;
  next.turnIndex = 0;
  next.positions = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.points = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.lastRoll = null;
  next.lastMove = null;
  next.winnerId = null;
  next.lastEvent = "Los geht's – die erste Person würfelt.";
  next.phase = "brett";
  next.phaseAt = now;
  next.nextAt = null;
  next.finished = false;
  next.updatedAt = now;
  next.log = [
    ...next.log.slice(-5),
    { at: now, text: `Rallye gestartet: ${next.totalRounds} Runden.` },
  ];
  return next;
}

export function currentPlayer(room: RallyeRoom): GamePlayer | null {
  return room.players[room.turnIndex] ?? null;
}

export function canRoll(room: RallyeRoom, playerId: string): boolean {
  if (room.phase !== "brett" || room.finished) return false;
  return currentPlayer(room)?.id === playerId;
}

function capAtGoal(position: number): number {
  return Math.min(RALLYE_GOAL_INDEX, Math.max(0, position));
}

function finish(room: RallyeRoom, now: number, reason: string, winnerId: string | null): void {
  room.phase = "ergebnis";
  room.finished = true;
  room.nextAt = null;
  room.winnerId = winnerId;
  room.updatedAt = now;
  room.log = [...room.log.slice(-5), { at: now, text: reason }];
}

function leaderId(room: RallyeRoom): string | null {
  const ranked = rallyeRanking(room);
  return ranked[0]?.playerId ?? null;
}

function applyTile(room: RallyeRoom, tile: RallyeTile, roller: GamePlayer, now: number): string {
  switch (tile.type) {
    case "bonus": {
      room.points[roller.id] = (room.points[roller.id] ?? 0) + 3;
      return RALLYE_EFFECTS.bonus;
    }
    case "ereignis": {
      for (const player of room.players) {
        if (player.id === roller.id) continue;
        const next = Math.min(room.positions[player.id] + 1, RALLYE_GOAL_INDEX - 1);
        room.positions[player.id] = capAtGoal(next);
      }
      return RALLYE_EFFECTS.ereignis;
    }
    case "tausch": {
      const others = room.players.filter((player) => player.id !== roller.id);
      if (others.length === 0) return "Niemand da zum Tauschen – du bleibst stehen.";
      const last = [...others].sort(
        (a, b) =>
          room.positions[a.id] - room.positions[b.id] || a.name.localeCompare(b.name, "de"),
      )[0];
      if (room.positions[last.id] >= room.positions[roller.id]) {
        return "Du bist schon am weitesten hinten – nichts zu tauschen.";
      }
      const mine = room.positions[roller.id];
      room.positions[roller.id] = room.positions[last.id];
      room.positions[last.id] = mine;
      return `${RALLYE_EFFECTS.tausch} (${last.name})`;
    }
    case "minispiel": {
      const id = pickMinigame(room.minigameIndex);
      const startAt = now + MINIGAME_ANNOUNCE_MS;
      room.minigame = beginMinigame(id, room.players, Math.random, startAt);
      room.minigameResult = null;
      room.minigameIndex += 1;
      room.phase = "minispiel_ankuendigung";
      room.phaseAt = now;
      room.nextAt = startAt;
      return `${RALLYE_EFFECTS.minispiel} ${minigameTitle(id)} – mach dich bereit.`;
    }
    case "aufgabe":
    case "start":
    case "ziel":
      return RALLYE_EFFECTS[tile.type];
    default:
      return "";
  }
}

function nextTurn(room: RallyeRoom, now: number): void {
  room.turnIndex += 1;
  if (room.turnIndex >= room.players.length) {
    room.turnIndex = 0;
    room.roundsPlayed += 1;
    if (room.roundsPlayed > room.totalRounds) {
      finish(room, now, `${room.totalRounds} Runden vorbei.`, leaderId(room));
      return;
    }
  }
  room.round = Math.min(room.roundsPlayed, room.totalRounds);
  room.updatedAt = now;
}

export function rollRallye(
  room: RallyeRoom,
  playerId: string,
  now: number,
  random: () => number = Math.random,
): RallyeRoom {
  if (room.game !== "rallye") throw new Error("Keine Hausrallye.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  const roller = room.players.find((player) => player.id === playerId);
  if (!roller) throw new Error("Nicht in dieser Runde.");
  if (currentPlayer(room)?.id !== playerId) throw new Error("Du bist nicht dran.");

  // Ein Wurf beendet ein offenes Minispiel. Am Handy ist der Würfelknopf in
  // dieser Zeit gesperrt; der Server bleibt so aber nie in einer Phase hängen.
  const base: RallyeRoom =
    room.phase === "brett"
      ? room
      : { ...room, phase: "brett", minigame: null, minigameResult: null, nextAt: null };

  const next = structuredClone(base);
  const die = rollDie(random);
  const from = next.positions[playerId] ?? 0;
  const to = capAtGoal(from + die);

  next.positions[playerId] = to;
  next.lastRoll = { playerId, die };
  next.lastMove = { playerId, from, to, steps: Math.max(0, to - from) };
  next.updatedAt = now;

  const tile = tileAt(to);
  let effect = "";
  if (tile) effect = applyTile(next, tile, roller, now);

  const passedGoal = to >= RALLYE_GOAL_INDEX;
  next.lastEvent =
    effect.length > 0
      ? `${roller.name} würfelt ${die} · ${tile ? tileFullName(tile) : ""}: ${effect}`.trim()
      : `${roller.name} würfelt ${die} · ${tile ? tileFullName(tile) : ""}`.trim();
  next.log = [...next.log.slice(-5), { at: now, text: next.lastEvent }];

  if (passedGoal) {
    const bonus = next.points[playerId] ?? 0;
    next.points[playerId] = bonus + 5;
    next.lastEvent = `${roller.name} erreicht das Ziel. +5 Punkte.`;
    next.log = [...next.log.slice(-5), { at: now, text: next.lastEvent }];
    finish(next, now, "Ziel erreicht.", leaderId(next));
    return next;
  }

  // Minispiel: erst spielen, dann weiterziehen.
  if (next.phase !== "brett") return next;

  nextTurn(next, now);
  return next;
}

export function rallyeRanking(room: RallyeRoom): {
  playerId: string;
  name: string;
  guest: boolean;
  position: number;
  points: number;
  value: number;
  label: string;
}[] {
  return [...room.players]
    .map((player) => {
      const position = room.positions[player.id] ?? 0;
      const points = room.points[player.id] ?? 0;
      return {
        playerId: player.id,
        name: player.name,
        guest: player.guest,
        position,
        points,
        value: position * 100 + points,
        label: `${position} von ${RALLYE_GOAL_INDEX} · ${points} P.`,
      };
    })
    .sort(
      (a, b) =>
        b.value - a.value ||
        b.position - a.position ||
        a.name.localeCompare(b.name, "de"),
    );
}

export const RALLYE_TILE_COUNT = RALLYE_TILES.length;

/** Zeitgesteuerte Übergänge der Minispiel-Phasen (Ankündigung → Spiel → Ergebnis). */
export function advanceRallye(room: RallyeRoom, now: number): RallyeRoom {
  if (room.nextAt === null || now < room.nextAt) return room;
  const next = structuredClone(room);

  if (next.phase === "minispiel_ankuendigung" && next.minigame) {
    next.phase = "minispiel";
    next.phaseAt = now;
    next.nextAt = next.minigame.endsAt;
    next.updatedAt = now;
    return next;
  }

  if (next.phase === "minispiel" && next.minigame) {
    const result = evaluateMinigame(next.minigame, now);
    const points = pointsForResult(result);
    for (const [playerId, value] of Object.entries(points)) {
      next.points[playerId] = (next.points[playerId] ?? 0) + value;
    }
    next.minigameResult = result;
    next.phase = "minispiel_ergebnis";
    next.phaseAt = now;
    next.nextAt = now + MINIGAME_RESULT_MS;
    next.lastEvent = `${result.title}: ${result.rows[0]?.name ?? "niemand"} gewinnt das Minispiel.`;
    next.log = [...next.log.slice(-5), { at: now, text: next.lastEvent }];
    next.updatedAt = now;
    return next;
  }

  if (next.phase === "minispiel_ergebnis") {
    next.phase = "brett";
    next.minigame = null;
    next.minigameResult = null;
    next.phaseAt = now;
    next.nextAt = null;
    next.updatedAt = now;
    nextTurn(next, now);
    return next;
  }

  return room;
}

/** Eingaben zum laufenden Minispiel. Zeitpunkt und Zählung bleiben am Server. */
export function rallyeMinigameInput(
  room: RallyeRoom,
  playerId: string,
  input: MinigameInput,
  now: number,
): RallyeRoom {
  if (room.phase !== "minispiel" || !room.minigame) {
    throw new Error("Gerade läuft kein Minispiel.");
  }
  if (!room.players.some((player) => player.id === playerId)) {
    throw new Error("Nicht in dieser Runde.");
  }
  const next = structuredClone(room);
  next.minigame = applyMinigameInput(next.minigame!, playerId, input, now);
  next.updatedAt = now;
  return next;
}

export { RALLYE_TILES, RALLYE_GOAL_INDEX, RALLYE_START_INDEX } from "./board";
