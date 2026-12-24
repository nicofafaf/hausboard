/**
 * Spielewelt-Räume im Speicher – wie die bestehenden Spielräume: kein
 * Datenbankzugriff, zwei Stunden Leben, ein Ereignisbus für SSE.
 */
import { randomBytes } from "node:crypto";
import {
  advanceWelt,
  answerWelt,
  createWeltRoom,
  endSeriesWelt,
  isWeltExpired,
  joinWelt,
  nextMatchWelt,
  publicWelt,
  reattachWelt,
  resetSeriesWelt,
  setWeltReady,
  startWelt,
  touchWelt,
  visitWelt,
  WELT_RETURN_GAP_MS,
} from "./engine";
import type { NewWeltPlayer, PublicWeltState, WeltRoom } from "./engine";

const globalForWelt = globalThis as unknown as {
  hbWeltRooms?: Map<string, WeltRoom>;
  hbWeltListeners?: Map<string, Set<() => void>>;
  hbWeltTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

const rooms = (globalForWelt.hbWeltRooms ??= new Map<string, WeltRoom>());
const listeners = (globalForWelt.hbWeltListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForWelt.hbWeltTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

/** Kurz, zufällig, nur im Speicher – ein Bearer für genau einen Platz. */
export function newResumeToken(): string {
  return randomBytes(18).toString("base64url");
}

function publish(code: string): void {
  const set = listeners.get(code);
  if (!set) return;
  for (const listener of set) {
    try {
      listener();
    } catch {
      // Ein toter Stream darf die anderen nicht blockieren.
    }
  }
}

function clearTimer(code: string): void {
  const timer = timers.get(code);
  if (timer) clearTimeout(timer);
  timers.delete(code);
}

function schedule(room: WeltRoom): void {
  clearTimer(room.code);
  if (room.nextAt === null) return;
  const delay = Math.max(0, room.nextAt - Date.now());
  const timer = setTimeout(() => {
    const current = rooms.get(room.code);
    if (!current) return;
    const next = advanceWelt(current, Date.now());
    if (next !== current) {
      rooms.set(next.code, next);
      publish(next.code);
      schedule(next);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

function store(room: WeltRoom): WeltRoom {
  rooms.set(room.code, room);
  schedule(room);
  publish(room.code);
  return room;
}

export function getWeltRoom(code: string): WeltRoom | null {
  const room = rooms.get(code);
  if (!room) return null;
  if (isWeltExpired(room, Date.now())) {
    rooms.delete(code);
    clearTimer(code);
    return null;
  }
  const advanced = advanceWelt(room, Date.now());
  if (advanced !== room) {
    rooms.set(advanced.code, advanced);
    schedule(advanced);
  }
  return rooms.get(code) ?? null;
}

export function viewWelt(
  code: string,
  audience: "tv" | "play",
  meId: string | null = null,
): PublicWeltState | null {
  const room = getWeltRoom(code);
  return room ? publicWelt(room, audience, Date.now(), meId) : null;
}

export function newWeltCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < 4; index += 1) code += Math.floor(random() * 10);
  return code;
}

export function openWeltRoom(host: NewWeltPlayer): { room: WeltRoom; token: string } {
  let code = newWeltCode();
  let guard = 0;
  while (rooms.has(code) && guard < 100) {
    code = newWeltCode();
    guard += 1;
  }
  const token = newResumeToken();
  return { room: store(createWeltRoom(host, code, Date.now(), token)), token };
}

export function addWeltPlayer(
  code: string,
  player: NewWeltPlayer,
  token: string | null = null,
): { room: WeltRoom | null; token: string | null } {
  const room = getWeltRoom(code);
  if (!room) return { room: null, token: null };
  const now = Date.now();
  const existing = room.players.find((entry) => entry.id === player.id);
  const tokenOwner = room.players.find(
    (entry) => token !== null && entry.resumeToken === token && entry.id !== player.id,
  );
  const resumable =
    existing ??
    (tokenOwner && now - tokenOwner.lastSeenAt >= WELT_RETURN_GAP_MS ? tokenOwner : undefined);
  const resume =
    resumable?.resumeToken ?? (tokenOwner ? newResumeToken() : (token ?? newResumeToken()));
  return { room: store(joinWelt(room, player, now, resume)), token: resume };
}

/** Rückkehr über den Resume-Token; gibt den Platz zurück, ohne Doppel-Eintrag. */
export function reattachWeltPlayer(
  code: string,
  token: string | null,
): { room: WeltRoom; playerId: string } | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  const result = reattachWelt(room, token, Date.now());
  if (!result) return null;
  return { room: store(result.room), playerId: result.playerId };
}

/**
 * Wer sitzt hinter dieser Anfrage? Erst die Sitzung, dann der Resume-Token.
 * So kommt ein gesperrtes Handy an denselben Platz zurück.
 */
export function resolveWeltPlayer(
  code: string,
  sessionPlayerId: string,
  token: string | null,
): string | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  if (room.players.some((player) => player.id === sessionPlayerId)) return sessionPlayerId;
  const viaToken = room.players.find((player) => token !== null && player.resumeToken === token);
  return viaToken?.id ?? null;
}

export function readyWelt(code: string, playerId: string, ready: boolean): WeltRoom | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  return store(setWeltReady(room, playerId, ready, Date.now()));
}

export function touchWeltPlayer(code: string, playerId: string): void {
  const room = rooms.get(code);
  if (!room) return;
  const next = touchWelt(room, playerId, Date.now());
  if (next !== room) rooms.set(code, next);
}

/** Aufbau der Handy-Seite: meldet nach einer Pause „X ist zurück“. */
export function visitWeltPlayer(code: string, playerId: string): void {
  const room = rooms.get(code);
  if (!room) return;
  const next = visitWelt(room, playerId, Date.now());
  if (next !== room) {
    rooms.set(code, next);
    publish(code);
  }
}

export function startWeltRoom(
  code: string,
  actorId: string,
  force = false,
): WeltRoom | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  return store(startWelt(room, actorId, Date.now(), { force }));
}

export function nextWeltMatch(code: string, actorId: string): WeltRoom | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  return store(nextMatchWelt(room, actorId, Date.now()));
}

export function endWeltSeries(code: string, actorId: string): WeltRoom | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  return store(endSeriesWelt(room, actorId, Date.now()));
}

export function resetWeltSeries(code: string, actorId: string): WeltRoom | null {
  const room = getWeltRoom(code);
  if (!room) return null;
  return store(resetSeriesWelt(room, actorId, Date.now()));
}

export function answerWeltRoom(
  code: string,
  playerId: string,
  optionId: string,
  clientMs: number,
  round?: number,
): { room: WeltRoom | null; error: string | null } {
  const room = getWeltRoom(code);
  if (!room) return { room: null, error: "Der Raum fehlt. Starte eine neue Runde." };
  try {
    return {
      room: store(answerWelt(room, playerId, optionId, clientMs, Date.now(), round)),
      error: null,
    };
  } catch (error) {
    return { room, error: error instanceof Error ? error.message : "Antwort nicht möglich" };
  }
}

export function subscribeWelt(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}

export function weltRoomExists(code: string): boolean {
  return getWeltRoom(code) !== null;
}
