/**
 * Sofortspiel: ein einzelner Minispiel-Durchgang ohne Partie.
 *
 * Der Raum lebt nur im Speicher. Es gibt keine Taler, keine Kisten, kein
 * Brett und keinen Verlaufseintrag. Der Server hält die Zeit und wertet aus;
 * das Handy bekommt nur seine eigene Aufgabe.
 */
import {
  FAMILY_MINIGAME_ACTIVE_IDS,
  FAMILY_MINIGAME_BETTING_MS,
  applyFamilyMinigameInput,
  evaluateFamilyMinigame,
  familyMinigamePhone,
  familyMinigameTitle,
  familyMinigameTv,
  startFamilyMinigameRun,
} from "./minigames/framework";
import type { FamilyMinigameId, FamilyMinigameInput } from "./minigames/types";
import type { SofortPlayer, SofortPublic, SofortRoom, SofortStatus } from "./sofort-types";

const MAX_PLAYERS = 8;
const SOFORT_TTL_MS = 60 * 60_000;
const globalForSofort = globalThis as unknown as {
  hbSofortRooms?: Map<string, SofortRoom>;
};

const rooms = (globalForSofort.hbSofortRooms ??= new Map<string, SofortRoom>());

function code(random: () => number): string {
  let value = "";
  for (let index = 0; index < 6; index += 1) value += String(Math.floor(random() * 10));
  return value;
}

function statusOf(room: SofortRoom, now: number): SofortStatus {
  if (!room.run) return "lobby";
  if (now < room.run.countdownEndsAt) return "countdown";
  if (now < room.run.endsAt) return "task";
  return "result";
}

function expired(room: SofortRoom, now: number): boolean {
  return now - room.updatedAt > SOFORT_TTL_MS;
}

function get(codeValue: string, now: number): SofortRoom | null {
  const room = rooms.get(codeValue);
  if (!room) return null;
  if (expired(room, now)) {
    rooms.delete(codeValue);
    return null;
  }
  return room;
}

export function sofIsGame(id: string): id is FamilyMinigameId {
  return FAMILY_MINIGAME_ACTIVE_IDS.includes(id as FamilyMinigameId);
}

export function openSofort(
  gameId: FamilyMinigameId,
  now: number = Date.now(),
  random: () => number = Math.random,
): { room: SofortRoom; token: string } {
  if (!sofIsGame(gameId)) throw new Error("Dieses Spiel gibt es nicht.");
  let roomCode = code(random);
  let guard = 0;
  while (rooms.has(roomCode) && guard < 50) {
    roomCode = code(random);
    guard += 1;
  }
  const token = `${Math.floor(random() * 1e12).toString(36)}${Math.floor(now).toString(36)}`;
  const room: SofortRoom = {
    code: roomCode,
    token,
    gameId,
    players: [],
    run: null,
    evaluation: null,
    createdAt: now,
    updatedAt: now,
  };
  rooms.set(roomCode, room);
  return { room, token };
}

export function joinSofort(
  codeValue: string,
  player: SofortPlayer,
  now: number = Date.now(),
): SofortRoom {
  const room = get(codeValue, now);
  if (!room) throw new Error("Diesen Raum gibt es nicht mehr.");
  if (room.players.some((entry) => entry.id === player.id)) return room;
  if (room.run) throw new Error("Der Durchgang läuft schon.");
  if (room.players.length >= MAX_PLAYERS) throw new Error("Der Raum ist voll.");
  room.players = [...room.players, player];
  room.updatedAt = now;
  return room;
}

export function startSofort(
  codeValue: string,
  token: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): SofortRoom {
  const room = get(codeValue, now);
  if (!room) throw new Error("Diesen Raum gibt es nicht mehr.");
  if (token !== room.token) throw new Error("Nur der TV startet den Durchgang.");
  if (room.run) throw new Error("Der Durchgang läuft schon.");
  if (room.players.length < 2) throw new Error("Es braucht mindestens zwei Personen.");

  const started = startFamilyMinigameRun(
    room.gameId,
    room.players.map((player) => ({ id: player.id, name: player.name })),
    now - FAMILY_MINIGAME_BETTING_MS,
    random,
    1,
    { mode: "ffa" },
  );
  room.run = started.run;
  room.evaluation = null;
  room.updatedAt = now;
  return room;
}

export function inputSofort(
  codeValue: string,
  playerId: string,
  input: FamilyMinigameInput,
  now: number = Date.now(),
): SofortRoom {
  const room = get(codeValue, now);
  if (!room) throw new Error("Diesen Raum gibt es nicht mehr.");
  if (!room.run) throw new Error("Der Durchgang läuft noch nicht.");
  if (statusOf(room, now) !== "task") throw new Error("Die Aufgabe ist gerade nicht offen.");
  room.run = applyFamilyMinigameInput(room.run, playerId, input, now);
  room.updatedAt = now;
  return room;
}

export function closeSofort(codeValue: string, token: string): void {
  const room = rooms.get(codeValue);
  if (!room || room.token !== token) return;
  rooms.delete(codeValue);
}

export function getSofort(codeValue: string, now: number = Date.now()): SofortRoom | null {
  return get(codeValue, now);
}

export function publicSofort(
  room: SofortRoom,
  audience: "tv" | "play",
  viewerId: string | null,
  now: number = Date.now(),
): SofortPublic {
  const status = statusOf(room, now);
  const evaluation =
    room.run && status === "result"
      ? (room.evaluation ??= evaluateFamilyMinigame(room.run, room.run.endsAt))
      : null;
  const nameOf = (id: string) =>
    room.players.find((player) => player.id === id)?.name ?? "Jemand";
  const rowById = new Map(evaluation?.rows.map((row) => [row.playerId, row]) ?? []);
  const result = evaluation
    ? {
        rows: evaluation.ranking
          .map((playerId) => rowById.get(playerId))
          .filter((row): row is NonNullable<typeof row> => Boolean(row))
          .map((row) => ({
            playerId: row.playerId,
            name: row.name,
            label: row.label,
            score: row.score,
          })),
        winnerNames: evaluation.winnerIds.map(nameOf),
        tiedTop: evaluation.tiedTop,
        solution: audience === "tv" ? evaluation.solution : null,
      }
    : null;
  const tv =
    audience === "tv" && room.run
      ? familyMinigameTv(room.run, now, evaluation)
      : null;
  const phone =
    audience === "play" && room.run && viewerId && status !== "result"
      ? familyMinigamePhone(room.run, viewerId, now, evaluation)
      : null;

  return {
    code: room.code,
    gameId: room.gameId,
    title: familyMinigameTitle(room.gameId),
    status,
    players: room.players,
    countdownEndsAt: room.run?.countdownEndsAt ?? null,
    endsAt: room.run?.endsAt ?? null,
    tv,
    phone,
    result,
  };
}
