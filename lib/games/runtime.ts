/**
 * Raumverwaltung im Speicher: Codes, Timer für zeitgesteuerte Übergänge und
 * ein kleiner Ereignisbus für SSE. Kein Datenbankzugriff – eine Runde
 * verschwindet mit dem Prozess oder nach zwei Stunden ohne Aktivität.
 */
import {
  MAX_PLAYERS,
  advance,
  createRoom,
  isRoomExpired,
  joinRoom,
  publicRoom,
  restartRoom,
  roomCode,
  startRoom,
} from "./engine";
import type { Audience, CreateRoomOptions, GameId, NewPlayer, Room } from "./engine";
import type { PublicRoom } from "./engine";
import type { FamiliePartyRoom } from "./types";

const globalForGames = globalThis as unknown as {
  hbRooms?: Map<string, Room>;
  hbRoomListeners?: Map<string, Set<() => void>>;
  hbRoomTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

const rooms = (globalForGames.hbRooms ??= new Map<string, Room>());
const listeners = (globalForGames.hbRoomListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForGames.hbRoomTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

/** Kurzer Countdown, sobald genug Personen verbunden sind. */
export const GAME_AUTOSTART_MS = 3_000;

function lobbyPractice(room: Room): boolean {
  return room.game === "familieparty" && Boolean((room as { familieparty?: { minigame?: unknown } }).familieparty?.minigame);
}

/** Lobby mit genug Personen bekommt einen Countdown; sonst bleibt sie ruhig. */
function withLobbyCountdown(room: Room, now: number): Room {
  if (room.phase !== "lobby" || room.finished || lobbyPractice(room)) return room;
  if (room.players.length >= 2) {
    if (room.nextAt !== null) return room;
    return { ...room, nextAt: now + GAME_AUTOSTART_MS, updatedAt: now };
  }
  return room.nextAt === null ? room : { ...room, nextAt: null, updatedAt: now };
}

/** Ein Serverschritt: Countdown prüfen, selbst starten oder zeitgesteuert weiter. */
function tickRoom(room: Room, now: number): Room {
  const current = withLobbyCountdown(room, now);
  if (
    current.phase === "lobby" &&
    !current.finished &&
    !lobbyPractice(current) &&
    current.players.length >= 2 &&
    current.nextAt !== null &&
    now >= current.nextAt
  ) {
    try {
      return startRoom(current, current.hostId, now);
    } catch {
      return { ...current, nextAt: null, updatedAt: now };
    }
  }
  return advance(current, now);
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

/**
 * Der Minispiel-Ausgleich entsteht in der reinen Logik. Der Beleg wird hier
 * geschrieben, weil der Übergang oft vom Server-Timer kommt, nicht von einer
 * Formular-Action. Fehler dürfen die Partie nie blockieren.
 */
function auditMinigameGummiband(before: Room, after: Room): void {
  if (process.env.NODE_ENV === "test") return;
  if (before.game !== "familieparty" || after.game !== "familieparty") return;
  const entries = after.minigame?.gummibandAudit;
  if (!entries?.length) return;
  const room = after as FamiliePartyRoom;
  void import("../familieparty/gummiband-audit")
    .then(({ recordGummibandAudit }) =>
      Promise.all(
        entries.map((entry) =>
          recordGummibandAudit({
            room,
            playerId: entry.playerId,
            source: "minispiel",
            gummiband: {
              behind: entry.behind,
              deficit: entry.deficit,
              rank: entry.rank,
              bonus: entry.bonus,
            },
            coinsBefore: entry.coinsBefore,
            coinsAfter: entry.coinsAfter,
          }),
        ),
      ),
    )
    .catch(() => undefined);
}

function schedule(room: Room): void {
  clearTimer(room.code);
  if (room.nextAt === null) return;
  const delay = Math.max(0, room.nextAt - Date.now());
  const timer = setTimeout(() => {
    const current = rooms.get(room.code);
    if (!current) return;
    const next = tickRoom(current, Date.now());
    if (next !== current) {
      auditMinigameGummiband(current, next);
      rooms.set(next.code, next);
      publish(next.code);
      schedule(next);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

function store(room: Room): Room {
  const next = withLobbyCountdown(room, Date.now());
  rooms.set(next.code, next);
  schedule(next);
  publish(next.code);
  return next;
}

export function getRoom(code: string): Room | null {
  const room = rooms.get(code);
  if (!room) return null;
  if (isRoomExpired(room, Date.now())) {
    rooms.delete(code);
    clearTimer(code);
    return null;
  }
  const advanced = tickRoom(room, Date.now());
  if (advanced !== room) {
    auditMinigameGummiband(room, advanced);
    rooms.set(advanced.code, advanced);
    schedule(advanced);
  }
  return rooms.get(code) ?? null;
}

export function viewRoom(
  code: string,
  audience: Audience,
  viewerId: string | null = null,
): PublicRoom | null {
  const room = getRoom(code);
  return room ? publicRoom(room, audience, Date.now(), viewerId) : null;
}

export function openRoom(
  game: GameId,
  host: NewPlayer,
  options: CreateRoomOptions = {},
): Room {
  let code = roomCode();
  let guard = 0;
  while (rooms.has(code) && guard < 50) {
    code = roomCode();
    guard += 1;
  }
  return store(createRoom(game, host, code, Date.now(), options));
}

export function addPlayer(code: string, player: NewPlayer): Room | null {
  const room = getRoom(code);
  if (!room) return null;
  const existing = room.players.some((entry) => entry.id === player.id);
  // Ohne Zwischenformular: In einer laufenden einfachen Runde steigt ein
  // späteres Handy still mit ein. FamilieParty bleibt außen vor (eigene Sitzplätze).
  if (
    !existing &&
    room.phase !== "lobby" &&
    !room.finished &&
    room.phase !== "ergebnis" &&
    room.game !== "familieparty" &&
    room.players.length < MAX_PLAYERS
  ) {
    const now = Date.now();
    const next = structuredClone(room) as Room;
    next.players = [
      ...next.players,
      {
        id: player.id,
        name: player.name,
        guest: player.guest,
        avatarSeed: player.avatarSeed ?? null,
        avatarStyles: player.avatarStyles ?? null,
        figurJson: player.figurJson ?? null,
      },
    ];
    if (next.game === "quiz") next.scores = { ...next.scores, [player.id]: 0 };
    if (next.game === "reaktion") next.wins = { ...next.wins, [player.id]: 0 };
    if (next.game === "woliegtwas") {
      next.scores = { ...next.scores, [player.id]: 0 };
      next.coins = { ...next.coins, [player.id]: 0 };
    }
    next.updatedAt = now;
    next.log = [...next.log.slice(-5), { at: now, text: `${player.name} ist dabei.` }];
    return store(next);
  }
  const joined = joinRoom(room, player);
  return store(joined);
}

export function startGame(
  code: string,
  actorId: string,
  options: { rounds?: number; seconds?: number; mode?: "family" | "guests" } = {},
): Room | null {
  const room = getRoom(code);
  if (!room) return null;
  return store(startRoom(room, actorId, Date.now(), options));
}

export function restartGame(
  code: string,
  actorId: string,
  options: { rounds?: number } = {},
): Room | null {
  const room = getRoom(code);
  if (!room) return null;
  return store(restartRoom(room, actorId, Date.now(), options));
}

/** Eine Mutation ausführen, speichern, alle Bildschirme wecken. */
export function mutateRoom(code: string, mutate: (room: Room) => Room): Room | null {
  const room = getRoom(code);
  if (!room) return null;
  const next = mutate(room);
  return store(next);
}

export function subscribeRoom(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}

export function roomExists(code: string): boolean {
  return getRoom(code) !== null;
}

export interface RunningRoom {
  code: string;
  game: GameId;
  round: number;
  totalRounds: number;
}

/** Alle laufenden Partien für die Spiele-Bühne; Lobby und Ergebnis zählen nicht. */
export function runningRooms(
  now: number = Date.now(),
  game: GameId | null = null,
): RunningRoom[] {
  const running: RunningRoom[] = [];
  for (const room of rooms.values()) {
    if (game && room.game !== game) continue;
    if (isRoomExpired(room, now)) continue;
    if (room.phase === "lobby" || room.finished) continue;
    running.push({
      code: room.code,
      game: room.game,
      round: room.round,
      totalRounds: room.totalRounds,
    });
  }
  return running.sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * Jüngster offener Raum– auch eine Lobby zählt, solange sie nicht beendet
 * ist. Für den Runden-Code am TV: die nächste Runde bekommt einen neuen Code.
 */
export function latestOpenRoom(
  now: number = Date.now(),
  game: GameId | null = null,
): Room | null {
  let best: Room | null = null;
  for (const room of rooms.values()) {
    if (game && room.game !== game) continue;
    if (isRoomExpired(room, now)) continue;
    if (room.finished || room.phase === "ergebnis") continue;
    if (!best || room.createdAt >= best.createdAt) best = room;
  }
  return best;
}

/** Läuft gerade eine Runde? Lobby und beendete Runden zählen nicht. */
export function hasRunningGame(now: number = Date.now()): boolean {
  for (const room of rooms.values()) {
    if (isRoomExpired(room, now)) continue;
    if (room.phase !== "lobby" && !room.finished) return true;
  }
  return false;
}

export function roomGame(code: string): GameId | null {
  return getRoom(code)?.game ?? null;
}

/**
 * Nur die Räume eines Spiels entfernen – für den ADMIN-Reset. Andere Spiele
 * laufen weiter; die betroffenen Geräte verlieren ihren Code.
 */
export function clearGameRooms(game: GameId): number {
  let count = 0;
  for (const [code, room] of [...rooms.entries()]) {
    if (room.game !== game) continue;
    clearTimer(code);
    listeners.delete(code);
    rooms.delete(code);
    count += 1;
  }
  return count;
}
