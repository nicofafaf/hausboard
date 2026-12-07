/**
 * FamilieParty – reine Regeln. Kein Netzwerk, keine Datenbank, keine Timer.
 * Der Server entscheidet über Würfel, Zug und Feld; diese Datei bleibt testbar.
 */
import type {
  FamiliePartyFieldResult,
  FamiliePartyKey,
  FamiliePartyKeys,
  FamiliePartyMode,
  FamiliePartyRoom,
  LogLine,
} from "../types";
import {
  CITY_FIELDS,
  CITY_FINAL_INDEX,
  CITY_START_INDEX,
  cityFieldByIndex,
  cityFieldIndex,
  fieldKindLabel,
  keyName,
  shortcutFromIndex,
} from "./board";

export const FAMILIE_PARTY_MIN_PLAYERS = 2;
export const FAMILIE_PARTY_MAX_PLAYERS = 4;
export const FAMILIE_PARTY_START_COINS = 10;
export const FAMILIE_PARTY_DEFAULT_DURATION = 20;
export const FAMILIE_PARTY_DEFAULT_ROUNDS = 7;

export const FAMILIE_PARTY_DURATIONS = [
  { minutes: 15, rounds: 5 },
  { minutes: 20, rounds: 7 },
  { minutes: 30, rounds: 10 },
  { minutes: 60, rounds: 15 },
  { minutes: 120, rounds: 20 },
] as const;

export interface FamiliePartyConfig {
  mode: FamiliePartyMode;
  durationMin: number;
  rounds: number;
  maxPlayers: number;
  lastRoundDouble: boolean;
  drinks: boolean;
}

export interface FamiliePartyCreateOptions {
  mode?: FamiliePartyMode;
  durationMin?: number;
  rounds?: number;
  maxPlayers?: number;
  lastRoundDouble?: boolean;
  drinks?: boolean;
}

export interface FamiliePartyRankingRow {
  playerId: string;
  name: string;
  guest: boolean;
  value: number;
  label: string;
}

type ScoreTuple = readonly [keys: number, position: number, coins: number];

function log(room: FamiliePartyRoom, at: number, text: string): void {
  room.log = [...room.log.slice(-5), { at, text } satisfies LogLine];
  room.updatedAt = at;
}

export function roundsForDuration(minutes: number): number {
  return FAMILIE_PARTY_DURATIONS.find((entry) => entry.minutes === minutes)?.rounds ?? FAMILIE_PARTY_DEFAULT_ROUNDS;
}

export function isFamiliePartyDuration(minutes: number): boolean {
  return FAMILIE_PARTY_DURATIONS.some((entry) => entry.minutes === minutes);
}

export function normalizeFamiliePartyConfig(
  options: FamiliePartyCreateOptions = {},
): FamiliePartyConfig {
  const durationMin = isFamiliePartyDuration(options.durationMin ?? NaN)
    ? (options.durationMin as number)
    : FAMILIE_PARTY_DEFAULT_DURATION;
  const maxPlayers = Number.isInteger(options.maxPlayers)
    ? Math.min(FAMILIE_PARTY_MAX_PLAYERS, Math.max(FAMILIE_PARTY_MIN_PLAYERS, options.maxPlayers as number))
    : FAMILIE_PARTY_MAX_PLAYERS;
  const mode =
    options.mode === "duel" || options.mode === "city" || options.mode === "guests"
      ? options.mode
      : "family";
  return {
    mode,
    durationMin,
    rounds: roundsForDuration(durationMin),
    maxPlayers,
    lastRoundDouble: Boolean(options.lastRoundDouble),
    drinks: Boolean(options.drinks),
  };
}

export function emptyFamiliePartyKeys(): FamiliePartyKeys {
  return { haus: 0, golden: 0, rostig: 0 };
}

export function totalKeys(keys: FamiliePartyKeys | undefined): number {
  return (keys?.haus ?? 0) + (keys?.golden ?? 0) + (keys?.rostig ?? 0);
}

export function familiePartyModeLabel(mode: FamiliePartyMode, drinks = false): string {
  if (mode === "duel") return "Duell";
  if (mode === "city") return "Stadtrunde";
  if (mode === "guests") return "Gästeabend";
  return drinks ? "FamilieParty mit Trinkspiel" : "FamilieParty ohne Trinkspiel";
}

export function familiePartyKeysLabel(keys: FamiliePartyKeys | undefined): string {
  const value = keys ?? emptyFamiliePartyKeys();
  return `${value.haus} Haus · ${value.golden} golden · ${value.rostig} rostig`;
}

/** Alle Spielwerte, die über die Laterne entscheiden: Schlüssel vor Position vor Taler. */
function scoreOf(room: FamiliePartyRoom, playerId: string): ScoreTuple {
  return [
    totalKeys(room.keys[playerId]),
    room.positions[playerId] ?? CITY_START_INDEX,
    room.coins[playerId] ?? FAMILIE_PARTY_START_COINS,
  ];
}

function compareScore(a: ScoreTuple, b: ScoreTuple): number {
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function idsWithScore(room: FamiliePartyRoom, best: boolean): string[] {
  if (room.players.length === 0) return [];
  const scores = room.players.map((player) => scoreOf(room, player.id));
  const target = scores.reduce((current, score) =>
    best ? (compareScore(score, current) > 0 ? score : current) : compareScore(score, current) < 0 ? score : current,
  );
  return room.players
    .filter((player) => compareScore(scoreOf(room, player.id), target) === 0)
    .map((player) => player.id);
}

/** Bei Gleichstand teilen sich alle Führenden die Laterne. */
export function familiePartyLeaderIds(room: FamiliePartyRoom): string[] {
  return idsWithScore(room, true);
}

/** Der letzte Platz ist nur eindeutig, wenn genau eine Person hinten liegt. */
export function familiePartyLastPlaceIds(room: FamiliePartyRoom): string[] {
  return idsWithScore(room, false);
}

export function isFamiliePartyLast(room: FamiliePartyRoom, playerId: string): boolean {
  const last = familiePartyLastPlaceIds(room);
  return last.length === 1 && last[0] === playerId;
}

export function refreshFamiliePartyLeaders(room: FamiliePartyRoom): void {
  room.leaderIds = familiePartyLeaderIds(room);
}

/** Neue Person im Raum: Startwerte nur einmal setzen, Reconnect behält alles. */
export function ensureFamiliePartyPlayer(room: FamiliePartyRoom, playerId: string): void {
  if (!(playerId in room.positions)) room.positions[playerId] = CITY_START_INDEX;
  if (!(playerId in room.keys)) room.keys[playerId] = emptyFamiliePartyKeys();
  if (!(playerId in room.coins)) room.coins[playerId] = FAMILIE_PARTY_START_COINS;
  if (!room.leaderIds.includes(playerId)) refreshFamiliePartyLeaders(room);
}

function zeroPlayerState(room: FamiliePartyRoom): void {
  room.positions = Object.fromEntries(room.players.map((player) => [player.id, CITY_START_INDEX]));
  room.keys = Object.fromEntries(room.players.map((player) => [player.id, emptyFamiliePartyKeys()]));
  room.coins = Object.fromEntries(
    room.players.map((player) => [player.id, FAMILIE_PARTY_START_COINS]),
  );
  room.freeRollUsed = [];
  room.winnerIds = [];
  room.leaderIds = room.players.map((player) => player.id);
}

/** Startet eine Runde. Nur die Gastgeber-Person, zwei bis vier Spieler. */
export function startFamilieParty(
  room: FamiliePartyRoom,
  actorId: string,
  now: number,
): FamiliePartyRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet FamilieParty.");
  if (room.phase !== "lobby") throw new Error("FamilieParty läuft bereits.");
  if (room.players.length < FAMILIE_PARTY_MIN_PLAYERS) {
    throw new Error(`FamilieParty braucht mindestens ${FAMILIE_PARTY_MIN_PLAYERS} Spieler.`);
  }
  if (room.players.length > room.maxPlayers) throw new Error("Der Raum ist voll.");

  const next = structuredClone(room);
  const config = normalizeFamiliePartyConfig({
    mode: next.mode,
    durationMin: next.durationMin,
    maxPlayers: next.maxPlayers,
    lastRoundDouble: next.lastRoundDouble,
    drinks: next.drinks,
  });
  next.mode = config.mode;
  next.durationMin = config.durationMin;
  next.totalRounds = config.rounds;
  next.round = 1;
  next.turnIndex = 0;
  next.phase = "wurf";
  next.finished = false;
  next.phaseAt = now;
  next.nextAt = null;
  next.lastRoll = null;
  next.lastMove = null;
  next.lastField = null;
  next.lastEvent = "Die Stadtkarte liegt bereit – die erste Person würfelt.";
  zeroPlayerState(next);
  log(
    next,
    now,
    `${familiePartyModeLabel(next.mode, next.drinks)}: ${next.totalRounds} Runden, ${next.players.length} Spieler.`,
  );
  return next;
}

function applyField(
  room: FamiliePartyRoom,
  playerId: string,
  now: number,
  shortcut: string | null,
): FamiliePartyFieldResult {
  const field = cityFieldByIndex(room.positions[playerId] ?? CITY_START_INDEX) ?? CITY_FIELDS[0];
  const doubled = room.lastRoundDouble && room.round >= room.totalRounds;
  let reward: string | null = null;

  if (field.kind === "key" && field.key) {
    const amount = doubled ? 2 : 1;
    const current = room.keys[playerId] ?? emptyFamiliePartyKeys();
    room.keys[playerId] = { ...current, [field.key]: current[field.key] + amount };
    reward = `${amount} ${keyName(field.key)}`;
  } else if (field.kind === "sluice") {
    reward = "Das Tor zur Schleuse ist erreicht.";
  }

  const result: FamiliePartyFieldResult = {
    fieldId: field.id,
    name: field.name,
    kind: field.kind,
    quarter: field.quarter,
    text: field.text,
    key: field.key ?? null,
    reward,
    doubled,
    shortcut,
  };
  room.lastField = result;
  refreshFamiliePartyLeaders(room);
  return result;
}

function performMove(
  room: FamiliePartyRoom,
  playerId: string,
  die: number,
  free: boolean,
  now: number,
): FamiliePartyRoom {
  const next = structuredClone(room);
  const player = next.players.find((entry) => entry.id === playerId);
  if (!player) throw new Error("Nicht in dieser Runde.");

  const from = next.positions[playerId] ?? CITY_START_INDEX;
  const leaders = familiePartyLeaderIds(next);
  const tailwind = !leaders.includes(playerId) && die <= 2;
  const steps = die + (tailwind ? 1 : 0);
  let cursor = from;
  const path: number[] = [];
  for (let step = 0; step < steps; step += 1) {
    if (cursor >= CITY_FINAL_INDEX) break;
    cursor += 1;
    path.push(cursor);
  }

  let shortcut: string | null = null;
  const shortcutAtLanding = shortcutFromIndex(cursor);
  if (shortcutAtLanding) {
    const target = cityFieldIndex(shortcutAtLanding.to);
    if (target > cursor) {
      cursor = target;
      path.push(target);
      shortcut = shortcutAtLanding.label;
    }
  }

  next.positions[playerId] = cursor;
  next.lastRoll = { playerId, die, steps, tailwind, free };
  next.lastMove = { playerId, from, to: cursor, steps, path, shortcut };
  const result = applyField(next, playerId, now, shortcut);
  next.phase = "feld";

  const tailwindText = tailwind ? " · Aufwind +1" : "";
  const shortcutText = shortcut ? ` · Abkürzung: ${shortcut}` : "";
  const rewardText = result.reward ? ` · ${result.reward}` : "";
  log(
    next,
    now,
    `${player.name} würfelt ${die}${tailwindText} und landet auf ${result.name}${shortcutText}${rewardText}.`,
  );
  return next;
}

function rollDie(random: () => number): number {
  return Math.min(6, Math.max(1, 1 + Math.floor(random() * 6)));
}

/** Normale Aktion am Handy: genau einmal würfeln, dann Feld auslösen. */
export function rollFamilieParty(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "wurf") throw new Error("Jetzt wird nicht gewürfelt.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  return performMove(room, playerId, rollDie(random), false, now);
}

/**
 * Der letzte Platz bekommt einmal pro Partie einen Gratiswurf. Der Wurf ist
 * eine zusätzliche Bewegung, kein zweiter Zug: danach bleibt die Person am Zug.
 */
export function freeRollFamilieParty(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "wurf") throw new Error("Der Gratiswurf geht nur vor dem eigenen Wurf.");
  if (room.finished) throw new Error("Die Runde ist vorbei.");
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");
  if (!isFamiliePartyLast(room, playerId)) {
    throw new Error("Der Gratiswurf gehört nur dem eindeutig letzten Platz.");
  }
  if (room.freeRollUsed.includes(playerId)) throw new Error("Gratiswurf schon verbraucht.");

  const next = performMove(room, playerId, rollDie(random), true, now);
  next.freeRollUsed = [...next.freeRollUsed, playerId];
  next.phase = "wurf";
  next.lastEvent = `Gratiswurf von ${current.name} – danach bleibt die Person am Zug.`;
  log(next, now, next.lastEvent);
  return next;
}

/** Die eine Feldaktion: bestätigen und den Zug weitergeben. */
export function resolveFamiliePartyField(
  room: FamiliePartyRoom,
  playerId: string,
  now: number = Date.now(),
): FamiliePartyRoom {
  if (room.game !== "familieparty") throw new Error("Keine FamilieParty.");
  if (room.phase !== "feld") throw new Error("Es liegt kein Feld zum Abschließen vor.");
  const current = room.players[room.turnIndex];
  if (!current || current.id !== playerId) throw new Error("Du bist nicht am Zug.");

  const next = structuredClone(room);
  if (next.round >= next.totalRounds && next.turnIndex >= next.players.length - 1) {
    return finishFamilieParty(next, now);
  }

  next.turnIndex += 1;
  if (next.turnIndex >= next.players.length) {
    next.turnIndex = 0;
    next.round += 1;
  }
  if (next.round > next.totalRounds) return finishFamilieParty(next, now);

  next.phase = "wurf";
  next.phaseAt = now;
  next.nextAt = null;
  next.lastEvent = `Weiter mit ${next.players[next.turnIndex]?.name ?? "der nächsten Person"}.`;
  log(next, now, next.lastEvent);
  return next;
}

function finishFamilieParty(room: FamiliePartyRoom, now: number): FamiliePartyRoom {
  const next = structuredClone(room);
  next.phase = "finale";
  next.finished = true;
  next.phaseAt = now;
  next.nextAt = null;
  next.leaderIds = familiePartyLeaderIds(next);
  next.winnerIds = [...next.leaderIds];
  const names = next.winnerIds
    .map((id) => next.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  next.lastEvent = `Finale an der Schleuse Horkheim: ${names.join(" & ") || "niemand"} vorn.`;
  log(next, now, next.lastEvent);
  return next;
}

export function familiePartyRanking(room: FamiliePartyRoom): FamiliePartyRankingRow[] {
  return [...room.players]
    .map((player) => {
      const value = totalKeys(room.keys[player.id]);
      const position = (room.positions[player.id] ?? CITY_START_INDEX) + 1;
      const coins = room.coins[player.id] ?? FAMILIE_PARTY_START_COINS;
      return {
        playerId: player.id,
        name: player.name,
        guest: player.guest,
        value,
        label: `${value} Schlüssel · Feld ${position} · ${coins} Taler`,
      };
    })
    .sort((a, b) => {
      const byScore = -compareScore(scoreOf(room, a.playerId), scoreOf(room, b.playerId));
      return byScore || a.name.localeCompare(b.name, "de");
    });
}

export function familiePartyWinnerNames(room: FamiliePartyRoom): string[] {
  return room.winnerIds
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
}

export function restartFamilieParty(
  room: FamiliePartyRoom,
  actorId: string,
  now: number,
): FamiliePartyRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet noch einmal.");
  const next = structuredClone(room);
  next.phase = "lobby";
  return startFamilieParty(next, actorId, now);
}
