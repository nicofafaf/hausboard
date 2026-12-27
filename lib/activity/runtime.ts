/**
 * Activity-Räume im Speicher – wie die bestehenden Spielräume: kein
 * Datenbankzugriff, zwei Stunden Leben, ein Ereignisbus für SSE und ein
 * Server-Timer für Zuguhr und Pausenwechsel.
 */
import {
  activityDueAt,
  addActivityTeam,
  advanceActivity,
  answerActivity,
  claimActivityPresenter,
  createActivityRoom,
  isActivityExpired,
  joinActivity,
  nextActivityTurn,
  publicActivity,
  renameActivityTeam,
  resetActivity,
  setActivityRounds,
  setActivityTeam,
  startActivity,
  touchActivity,
} from "./engine";
import type {
  ActivityRoom,
  NewActivityPlayer,
  PublicActivityState,
} from "./engine";

const globalForActivity = globalThis as unknown as {
  hbActivityRooms?: Map<string, ActivityRoom>;
  hbActivityListeners?: Map<string, Set<() => void>>;
  hbActivityTimers?: Map<string, ReturnType<typeof setTimeout>>;
};

const rooms = (globalForActivity.hbActivityRooms ??= new Map<string, ActivityRoom>());
const listeners = (globalForActivity.hbActivityListeners ??= new Map<string, Set<() => void>>());
const timers = (globalForActivity.hbActivityTimers ??= new Map<string, ReturnType<typeof setTimeout>>());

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

function schedule(room: ActivityRoom): void {
  clearTimer(room.code);
  const due = activityDueAt(room);
  if (due === null) return;
  const delay = Math.max(0, due - Date.now());
  const timer = setTimeout(() => {
    const current = rooms.get(room.code);
    if (!current) return;
    const next = advanceActivity(current, Date.now());
    if (next !== current) {
      store(next);
    } else {
      // Uhr noch nicht fällig (Rundungsdifferenz): neu planen.
      schedule(current);
    }
  }, delay);
  timer.unref?.();
  timers.set(room.code, timer);
}

function store(room: ActivityRoom): ActivityRoom {
  rooms.set(room.code, room);
  schedule(room);
  publish(room.code);
  return room;
}

function advanceAndStore(room: ActivityRoom, now: number): ActivityRoom {
  const next = advanceActivity(room, now);
  if (next === room) return room;
  rooms.set(next.code, next);
  schedule(next);
  publish(next.code);
  return next;
}

export function getActivityRoom(code: string): ActivityRoom | null {
  const room = rooms.get(code);
  if (!room) return null;
  if (isActivityExpired(room, Date.now())) {
    rooms.delete(code);
    clearTimer(code);
    return null;
  }
  return advanceAndStore(room, Date.now());
}

export function viewActivity(
  code: string,
  audience: "tv" | "play",
  meId: string | null = null,
): PublicActivityState | null {
  const room = getActivityRoom(code);
  return room ? publicActivity(room, audience, Date.now(), meId) : null;
}

function newActivityCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < 4; index += 1) code += Math.floor(random() * 10);
  return code;
}

export function openActivityRoom(host: NewActivityPlayer): ActivityRoom {
  let code = newActivityCode();
  let guard = 0;
  while (rooms.has(code) && guard < 100) {
    code = newActivityCode();
    guard += 1;
  }
  return store(createActivityRoom(host, code, Date.now()));
}

/**
 * Der Fernseher eröffnet die Runde selbst: leere Lobby ohne Handy, der Code
 * steht sofort am TV. Die ersten Handys füllen die Teams und starten die
 * Partie nach kurzem Countdown von selbst.
 */
export function openTvActivityRoom(tvId: string): ActivityRoom {
  let code = newActivityCode();
  let guard = 0;
  while (rooms.has(code) && guard < 100) {
    code = newActivityCode();
    guard += 1;
  }
  const now = Date.now();
  // Eine neue Runde beendet die alte: deren Code verfällt, der neue gilt.
  for (const [key, previous] of [...rooms.entries()]) {
    if (previous.phase === "ergebnis") continue;
    clearTimer(key);
    const ended: ActivityRoom = {
      ...previous,
      phase: "ergebnis",
      finished: true,
      nextAt: null,
      turnEndsAt: null,
      updatedAt: now,
    };
    rooms.set(key, ended);
    publish(key);
  }
  const room = createActivityRoom({ id: `tv:${tvId}`, name: "TV", guest: false }, code, now);
  return store({ ...room, players: [], hostId: `tv:${tvId}`, updatedAt: now });
}

/** So lange bleibt ein beendetes Ergebnis noch als Siegesbild am TV stehen. */
export const ACTIVITY_RESULT_VISIBLE_MS = 10 * 60_000;

/** Jüngster noch lebender Raum – der TV zeigt ihn, sobald das Handy ihn eröffnet hat. */
export function latestActivityRoom(): ActivityRoom | null {
  const now = Date.now();
  let best: ActivityRoom | null = null;
  for (const [code, room] of [...rooms.entries()]) {
    if (isActivityExpired(room, now)) {
      rooms.delete(code);
      clearTimer(code);
      continue;
    }
    const current = advanceAndStore(room, now);
    if (current.phase === "ergebnis" && now - current.updatedAt > ACTIVITY_RESULT_VISIBLE_MS) {
      continue;
    }
    if (!best || current.createdAt >= best.createdAt) best = current;
  }
  return best;
}

/** Jüngster lebender Raum, in dem diese Person schon mitspielt (für „Weiter zur Runde“). */
export function activityRoomForPlayer(playerId: string): ActivityRoom | null {
  const now = Date.now();
  let best: ActivityRoom | null = null;
  for (const [code, room] of [...rooms.entries()]) {
    if (isActivityExpired(room, now)) {
      rooms.delete(code);
      clearTimer(code);
      continue;
    }
    if (!room.players.some((player) => player.id === playerId)) continue;
    const current = advanceAndStore(room, now);
    if (!best || current.updatedAt >= best.updatedAt) best = current;
  }
  return best;
}

export function addActivityPlayer(
  code: string,
  player: NewActivityPlayer,
): { room: ActivityRoom | null; error: string | null } {
  const room = getActivityRoom(code);
  if (!room) return { room: null, error: "Den Raum gibt es nicht mehr." };
  try {
    return { room: store(joinActivity(room, player, Date.now())), error: null };
  } catch (error) {
    return { room, error: error instanceof Error ? error.message : "Beitritt nicht möglich." };
  }
}

export function touchActivityPlayer(code: string, playerId: string): void {
  const room = rooms.get(code);
  if (!room) return;
  const next = touchActivity(room, playerId, Date.now());
  if (next !== room) rooms.set(code, next);
}

/** Führt eine Änderung aus und gibt den Fehlertext zurück, statt zu werfen. */
function apply(
  code: string,
  change: (room: ActivityRoom, now: number) => ActivityRoom,
): { room: ActivityRoom | null; error: string | null } {
  const room = getActivityRoom(code);
  if (!room) return { room: null, error: "Den Raum gibt es nicht mehr." };
  try {
    const now = Date.now();
    const next = change(room, now);
    if (next === room) return { room, error: null };
    return { room: store(next), error: null };
  } catch (error) {
    return { room, error: error instanceof Error ? error.message : "Das hat nicht geklappt." };
  }
}

export function setActivityTeamInRoom(
  code: string,
  playerId: string,
  teamId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityTeam(room, playerId, teamId, now));
}

export function renameActivityTeamInRoom(
  code: string,
  actorId: string,
  teamId: string,
  name: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => renameActivityTeam(room, actorId, teamId, name, now));
}

export function addActivityTeamInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => addActivityTeam(room, actorId, now));
}

export function setActivityRoundsInRoom(
  code: string,
  actorId: string,
  rounds: number,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => setActivityRounds(room, actorId, rounds, now));
}

export function startActivityRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => startActivity(room, actorId, now));
}

export function claimActivityPresenterInRoom(
  code: string,
  playerId: string,
  force = false,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => claimActivityPresenter(room, playerId, now, force));
}

export function answerActivityRoom(
  code: string,
  playerId: string,
  outcome: "richtig" | "weiter",
  termId?: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => answerActivity(room, playerId, outcome, now, termId));
}

export function nextActivityTurnInRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => nextActivityTurn(room, actorId, now));
}

export function resetActivityRoom(
  code: string,
  actorId: string,
): { room: ActivityRoom | null; error: string | null } {
  return apply(code, (room, now) => resetActivity(room, actorId, now));
}

export function subscribeActivity(code: string, listener: () => void): () => void {
  const set = listeners.get(code) ?? new Set<() => void>();
  set.add(listener);
  listeners.set(code, set);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(code);
  };
}
