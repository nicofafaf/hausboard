/**
 * Blitzduell – reine Spiellogik für Etappe E1 der Spielewelt.
 *
 * Bewusst getrennt von `lib/games/engine.ts`: die Spielewelt ist ein eigener
 * Bereich mit eigener Bildsprache und eigenen Regeln. Nichts hier greift in
 * Haushalt, Rallye oder Spielabend ein.
 *
 * Fairness-Grundsatz: Jede Zeit kommt vom Server. Der Client darf seine
 * gemessene Dauer mitschicken, sie wird aber nur als Diagnose gespeichert und
 * kann das Ergebnis nicht verbessern.
 */

export const WELT_ROUNDS = 5;
export const WELT_COUNTDOWN_MS = 3_000;
export const WELT_REIZ_MS = 8_000;
export const WELT_RESULT_MS = 2_500;
/** Gleichstand: beide bekommen den Punkt. */
export const WELT_TIE_MS = 5;
export const WELT_MIN_PLAYERS = 2;
export const WELT_MAX_PLAYERS = 8;
export const WELT_TTL_MS = 2 * 60 * 60_000;
/** Ab dieser Stille gilt eine Person als weg – der letzte Stand bleibt gültig. */
export const WELT_OFFLINE_MS = 12_000;

export const WELT_COLORS = [
  { id: "cyan", name: "Cyan", hex: "#26E0F0" },
  { id: "magenta", name: "Magenta", hex: "#FF3D9A" },
  { id: "limette", name: "Limette", hex: "#C6F24E" },
  { id: "warm", name: "Warmlicht", hex: "#FFB347" },
] as const;

export const WELT_SHAPES = [
  { id: "kreis", name: "Kreis" },
  { id: "raute", name: "Raute" },
  { id: "stern", name: "Stern" },
  { id: "dreieck", name: "Dreieck" },
] as const;

export const WELT_WORDS = [
  "Haus",
  "Schleuse",
  "Stern",
  "Keks",
  "Garten",
  "Neckar",
  "Schlüssel",
  "Teller",
] as const;

export type WeltColorId = (typeof WELT_COLORS)[number]["id"];
export type WeltShapeId = (typeof WELT_SHAPES)[number]["id"];

export interface WeltTarget {
  shape: WeltShapeId;
  color: WeltColorId;
  word: string;
}

export interface WeltOption extends WeltTarget {
  id: string;
}

export interface WeltReiz {
  round: number;
  /** Serverzeit, zu der der Reiz ausgeliefert wurde. */
  shownAt: number;
  target: WeltTarget;
  options: WeltOption[];
  correctOptionId: string;
}

export interface WeltPlayer {
  id: string;
  name: string;
  guest: boolean;
  ready: boolean;
  score: number;
  joinedAt: number;
  lastSeenAt: number;
}

export interface WeltAnswer {
  playerId: string;
  optionId: string;
  /** Server-Ankunft. */
  at: number;
  /** Ab Reiz-Auslieferung, autoritativ vom Server. */
  serverMs: number;
  /** Selbsteinschätzung des Clients – nur Diagnose. */
  clientMs: number;
}

export interface WeltRoundResult {
  round: number;
  correctOptionId: number | string;
  winnerIds: string[];
  winnerNames: string[];
  /** Schnellste gültige Antwort in ms, sonst null. */
  ms: number | null;
  /** Menschenlesbare Auflösung für TV und Handy. */
  correct: WeltTarget;
}

export type WeltPhase = "lobby" | "countdown" | "reiz" | "aufloesung" | "ergebnis";

export interface WeltRoom {
  code: string;
  hostId: string;
  players: WeltPlayer[];
  phase: WeltPhase;
  round: number;
  totalRounds: number;
  createdAt: number;
  updatedAt: number;
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  reiz: WeltReiz | null;
  answers: WeltAnswer[];
  results: WeltRoundResult[];
  log: { at: number; text: string }[];
}

export interface NewWeltPlayer {
  id: string;
  name: string;
  guest: boolean;
}

function clampName(name: string): string {
  const trimmed = name.trim().replace(/\s+/g, " ");
  return (trimmed || "Gast").slice(0, 20);
}

function log(room: WeltRoom, at: number, text: string): void {
  room.log = [...room.log, { at, text }].slice(-8);
}

function pick<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))]!;
}

function sameTarget(a: WeltTarget, b: WeltTarget): boolean {
  return a.shape === b.shape && a.color === b.color && a.word === b.word;
}

/** 2 Felder in Runde 1, danach 3 oder 4 – nie mehr als vier. */
export function optionCountFor(round: number): number {
  if (round <= 1) return 2;
  if (round === 2) return 3;
  return 4;
}

export function buildReiz(round: number, now: number, random: () => number = Math.random): WeltReiz {
  const target: WeltTarget = {
    shape: pick(WELT_SHAPES, random).id,
    color: pick(WELT_COLORS, random).id,
    word: pick(WELT_WORDS, random),
  };
  const count = optionCountFor(round);
  const options: WeltOption[] = [{ ...target, id: "o0" }];
  let guard = 0;
  while (options.length < count && guard < 200) {
    guard += 1;
    const candidate: WeltTarget = {
      shape: pick(WELT_SHAPES, random).id,
      color: pick(WELT_COLORS, random).id,
      word: pick(WELT_WORDS, random),
    };
    if (sameTarget(candidate, target)) continue;
    if (options.some((option) => sameTarget(option, candidate))) continue;
    // Mindestens ein Merkmal muss sich unterscheiden, sonst wäre die Lösung
    // nicht eindeutig – das ist durch sameTarget bereits garantiert.
    options.push({ ...candidate, id: `o${options.length}` });
  }
  // Mischen, damit die richtige Antwort nicht immer an erster Stelle steht.
  for (let index = options.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [options[index], options[swap]] = [options[swap]!, options[index]!];
  }
  const correct = options.find((option) => sameTarget(option, target))!;
  return { round, shownAt: now, target, options, correctOptionId: correct.id };
}

export function createWeltRoom(
  host: NewWeltPlayer,
  code: string,
  now: number = Date.now(),
): WeltRoom {
  if (host.guest) throw new Error("Gäste eröffnen keine Spielewelt.");
  return {
    code,
    hostId: host.id,
    players: [
      {
        id: host.id,
        name: clampName(host.name),
        guest: false,
        ready: false,
        score: 0,
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
    phase: "lobby",
    round: 0,
    totalRounds: WELT_ROUNDS,
    createdAt: now,
    updatedAt: now,
    phaseAt: now,
    nextAt: null,
    finished: false,
    reiz: null,
    answers: [],
    results: [],
    log: [{ at: now, text: "Bühne geöffnet." }],
  };
}

export function weltPlayer(room: WeltRoom, playerId: string): WeltPlayer | undefined {
  return room.players.find((player) => player.id === playerId);
}

export function joinWelt(
  room: WeltRoom,
  player: NewWeltPlayer,
  now: number = Date.now(),
): WeltRoom {
  const existing = weltPlayer(room, player.id);
  if (existing) {
    return {
      ...room,
      updatedAt: now,
      players: room.players.map((entry) =>
        entry.id === player.id
          ? { ...entry, name: clampName(player.name), lastSeenAt: now }
          : entry,
      ),
    };
  }
  if (room.phase !== "lobby") throw new Error("Die Runde läuft bereits.");
  if (room.players.length >= WELT_MAX_PLAYERS) throw new Error("Die Bühne ist voll.");
  return {
    ...room,
    updatedAt: now,
    players: [
      ...room.players,
      {
        id: player.id,
        name: clampName(player.name),
        guest: player.guest,
        ready: false,
        score: 0,
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
  };
}

/** Lebenszeichen: hält den letzten gültigen Zustand am Leben. */
export function touchWelt(room: WeltRoom, playerId: string, now: number): WeltRoom {
  if (!weltPlayer(room, playerId)) return room;
  return {
    ...room,
    players: room.players.map((entry) =>
      entry.id === playerId ? { ...entry, lastSeenAt: now } : entry,
    ),
  };
}

export function setWeltReady(
  room: WeltRoom,
  playerId: string,
  ready: boolean,
  now: number = Date.now(),
): WeltRoom {
  if (!weltPlayer(room, playerId)) return room;
  if (room.phase !== "lobby") return room;
  return {
    ...room,
    updatedAt: now,
    players: room.players.map((entry) =>
      entry.id === playerId ? { ...entry, ready, lastSeenAt: now } : entry,
    ),
  };
}

export function canStartWelt(room: WeltRoom): boolean {
  return (
    room.phase === "lobby" &&
    room.players.length >= WELT_MIN_PLAYERS &&
    room.players.every((player) => player.ready)
  );
}

export function startWelt(
  room: WeltRoom,
  actorId: string,
  now: number = Date.now(),
): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet.");
  if (!canStartWelt(room)) throw new Error("Es fehlen Bereite.");
  const next: WeltRoom = {
    ...room,
    players: room.players.map((player) => ({ ...player, score: 0, lastSeenAt: now })),
    phase: "countdown",
    round: 1,
    phaseAt: now,
    nextAt: now + WELT_COUNTDOWN_MS,
    finished: false,
    reiz: null,
    answers: [],
    results: [],
    updatedAt: now,
  };
  log(next, now, "Blitzduell gestartet.");
  return next;
}

function beginReiz(room: WeltRoom, now: number, random: () => number): WeltRoom {
  const reiz = buildReiz(room.round, now, random);
  return {
    ...room,
    phase: "reiz",
    phaseAt: now,
    nextAt: now + WELT_REIZ_MS,
    reiz,
    answers: [],
    updatedAt: now,
  };
}

export function answerWelt(
  room: WeltRoom,
  playerId: string,
  optionId: string,
  clientMs: number,
  now: number = Date.now(),
): WeltRoom {
  if (room.phase !== "reiz" || !room.reiz) throw new Error("Kein offener Reiz.");
  if (!weltPlayer(room, playerId)) throw new Error("Nicht im Raum.");
  if (room.answers.some((answer) => answer.playerId === playerId)) {
    return room;
  }
  if (!room.reiz.options.some((option) => option.id === optionId)) {
    throw new Error("Unbekanntes Feld.");
  }
  const serverMs = Math.max(0, Math.round(now - room.reiz.shownAt));
  const claimed = Number.isFinite(clientMs) ? Math.max(0, Math.round(clientMs)) : serverMs;
  // Der Client kann behaupten, was er will – autoritativ bleibt der Server.
  const answer: WeltAnswer = {
    playerId,
    optionId,
    at: now,
    serverMs,
    clientMs: Math.min(claimed, serverMs),
  };
  const answeredRoom: WeltRoom = {
    ...room,
    answers: [...room.answers, answer],
    players: room.players.map((entry) =>
      entry.id === playerId ? { ...entry, lastSeenAt: now } : entry,
    ),
    updatedAt: now,
  };
  // Alle haben geantwortet: sofort auflösen, damit niemand auf die Uhr wartet.
  if (answeredRoom.answers.length >= answeredRoom.players.length) {
    return settleWelt(answeredRoom, now);
  }
  return answeredRoom;
}

/**
 * Wertet eine Runde aus. Die schnellste gültige Antwort gewinnt; liegt eine
 * zweite innerhalb von 5 ms, bekommen beide den Punkt.
 */
export function settleWelt(room: WeltRoom, now: number = Date.now()): WeltRoom {
  if (!room.reiz) return room;
  const correct = room.answers
    .filter((answer) => answer.optionId === room.reiz!.correctOptionId)
    .sort((a, b) => a.at - b.at);
  const winnerIds: string[] = [];
  let ms: number | null = null;
  if (correct.length > 0) {
    winnerIds.push(correct[0]!.playerId);
    ms = correct[0]!.serverMs;
    for (const answer of correct.slice(1)) {
      if (answer.serverMs - ms <= WELT_TIE_MS) winnerIds.push(answer.playerId);
      else break;
    }
  }
  const winnerNames = winnerIds.map(
    (id) => weltPlayer(room, id)?.name ?? "Jemand",
  );
  const result: WeltRoundResult = {
    round: room.round,
    correctOptionId: room.reiz.correctOptionId,
    winnerIds,
    winnerNames,
    ms,
    correct: room.reiz.target,
  };
  const next: WeltRoom = {
    ...room,
    players: room.players.map((player) =>
      winnerIds.includes(player.id) ? { ...player, score: player.score + 1 } : player,
    ),
    phase: "aufloesung",
    phaseAt: now,
    nextAt: now + WELT_RESULT_MS,
    results: [...room.results, result],
    updatedAt: now,
  };
  log(
    next,
    now,
    winnerIds.length === 0
      ? `Runde ${room.round}: niemand richtig.`
      : `Runde ${room.round}: ${winnerNames.join(" und ")} (${ms} ms).`,
  );
  return next;
}

/** Zeitgesteuerte Übergänge; wird von Runtime und Tests gleich benutzt. */
export function advanceWelt(
  room: WeltRoom,
  now: number = Date.now(),
  random: () => number = Math.random,
): WeltRoom {
  if (room.nextAt === null || now < room.nextAt) return room;

  if (room.phase === "countdown") return beginReiz(room, now, random);
  if (room.phase === "reiz") return settleWelt(room, now);
  if (room.phase === "aufloesung") {
    if (room.round >= room.totalRounds) {
      return {
        ...room,
        phase: "ergebnis",
        finished: true,
        nextAt: null,
        phaseAt: now,
        updatedAt: now,
      };
    }
    const round = room.round + 1;
    const next: WeltRoom = {
      ...room,
      round,
      phase: "countdown",
      phaseAt: now,
      nextAt: now + WELT_COUNTDOWN_MS,
      reiz: null,
      answers: [],
      updatedAt: now,
    };
    return next;
  }
  return room;
}

export function restartWelt(room: WeltRoom, actorId: string, now: number = Date.now()): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet noch einmal.");
  return {
    ...room,
    players: room.players.map((player) => ({ ...player, score: 0, ready: false })),
    phase: "lobby",
    round: 0,
    phaseAt: now,
    nextAt: null,
    finished: false,
    reiz: null,
    answers: [],
    results: [],
    updatedAt: now,
  };
}

export function isWeltExpired(room: WeltRoom, now: number = Date.now()): boolean {
  return now - room.updatedAt > WELT_TTL_MS;
}

export interface PublicWeltPlayer {
  id: string;
  name: string;
  guest: boolean;
  ready: boolean;
  score: number;
  online: boolean;
}

export interface PublicWeltState {
  code: string;
  phase: WeltPhase;
  round: number;
  totalRounds: number;
  now: number;
  hostId: string;
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  canStart: boolean;
  players: PublicWeltPlayer[];
  ranking: { playerId: string; name: string; score: number; place: number }[];
  reiz: { round: number; shownAt: number; target: WeltTarget; options: WeltOption[] } | null;
  /** Erst nach der Auflösung sichtbar. */
  reveal: {
    correctOptionId: string;
    winnerIds: string[];
    winnerNames: string[];
    ms: number | null;
    correct: WeltTarget;
  } | null;
  results: { round: number; winnerNames: string[]; ms: number | null }[];
  answeredIds: string[];
  /** Nur für die eigene Person – nie für andere. */
  me: { id: string; score: number; ready: boolean; answeredOptionId: string | null } | null;
}

export function publicWelt(
  room: WeltRoom,
  audience: "tv" | "play",
  now: number = Date.now(),
  meId: string | null = null,
): PublicWeltState {
  const ranking = [...room.players]
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"))
    .map((player, index, list) => ({
      playerId: player.id,
      name: player.name,
      score: player.score,
      place: list.findIndex((entry) => entry.score === player.score) + 1 || index + 1,
    }));
  const lastResult = room.results[room.results.length - 1] ?? null;
  const revealed = room.phase === "aufloesung" || room.phase === "ergebnis";
  const me = meId ? weltPlayer(room, meId) : undefined;

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    totalRounds: room.totalRounds,
    now,
    hostId: room.hostId,
    phaseAt: room.phaseAt,
    nextAt: room.nextAt,
    finished: room.finished,
    canStart: canStartWelt(room),
    players: room.players.map((player) => ({
      id: player.id,
      name: player.name,
      guest: player.guest,
      ready: player.ready,
      score: player.score,
      online: now - player.lastSeenAt <= WELT_OFFLINE_MS,
    })),
    ranking,
    reiz: room.reiz
      ? {
          round: room.reiz.round,
          shownAt: room.reiz.shownAt,
          target: room.reiz.target,
          options: room.reiz.options.map((option) => ({ ...option })),
        }
      : null,
    reveal:
      revealed && lastResult
        ? {
            correctOptionId: lastResult.correctOptionId as string,
            winnerIds: lastResult.winnerIds,
            winnerNames: lastResult.winnerNames,
            ms: lastResult.ms,
            correct: lastResult.correct,
          }
        : null,
    results: room.results.map((result) => ({
      round: result.round,
      winnerNames: result.winnerNames,
      ms: result.ms,
    })),
    answeredIds: room.answers.map((answer) => answer.playerId),
    me: me
      ? {
          id: me.id,
          score: me.score,
          ready: me.ready,
          answeredOptionId:
            audience === "play"
              ? (room.answers.find((answer) => answer.playerId === me.id)?.optionId ?? null)
              : null,
        }
      : null,
  };
}
