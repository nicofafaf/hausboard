/**
 * Blitzduell + Serie – reine Spiellogik der Spielewelt (Etappe E2).
 *
 * Getrennt von `lib/games/engine.ts`: eigener Bereich, eigene Regeln, keine
 * Berührung von Haushalt, Rallye oder Spielabend.
 *
 * Fairness: Jede Zeit kommt vom Server. Der Client darf seine gemessene Dauer
 * mitschicken, sie wird aber nur als Diagnose gespeichert.
 *
 * Serie: Eine „Runde“ ist ein Blitzduell über fünf Reize. Punkte laufen über
 * die Serie weiter; „Letzte Runde“ zeigt, was die Person zuletzt geholt hat.
 */

export const WELT_ROUNDS = 5;
export const WELT_COUNTDOWN_MS = 3_000;
export const WELT_REIZ_MS = 8_000;
/** Kurz nach dem sichtbaren Ende dürfen Tipps noch ankommen (Funkloch, Rennen). */
export const WELT_REIZ_GRACE_MS = 750;
export const WELT_RESULT_MS = 2_500;
/** Gleichstand: beide bekommen den Punkt. */
export const WELT_TIE_MS = 5;
export const WELT_MIN_PLAYERS = 2;
export const WELT_MAX_PLAYERS = 8;
export const WELT_SEATS = 8;
export const WELT_TTL_MS = 2 * 60 * 60_000;
/** Ab dieser Stille gilt eine Person als weg – der letzte Stand bleibt gültig. */
export const WELT_OFFLINE_MS = 12_000;
/** Ab 90 s wird der Platz als „weg“ markiert, aber nie gelöscht. */
export const WELT_AWAY_MS = 90_000;
/** Ab dieser Pause gilt ein Wiederkommen als „X ist zurück“. */
export const WELT_RETURN_GAP_MS = 5_000;
/** So lange bleibt „X ist zurück“ am TV stehen. */
export const WELT_NOTICE_MS = 6_000;

/** Farben in Messing und Warmtönen, kein Neon und kein Blau. */
export const WELT_COLORS = [
  { id: "messing", name: "Messing", hex: "#c9a227" },
  { id: "warm", name: "Warmlicht", hex: "#f2efe9" },
  { id: "nebel", name: "Nebel", hex: "#9aa3ad" },
  { id: "sand", name: "Sand", hex: "#d8c9a3" },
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
  /** Punkte über die ganze Serie. */
  score: number;
  /** Punkte in der laufenden Runde. */
  matchPoints: number;
  /** Punkte in der zuletzt beendeten Runde. */
  lastPoints: number | null;
  matchesPlayed: number;
  avatarSeed: string | null;
  /** Für die Wiederaufnahme nach Reload/Sperre; wird nie öffentlich gezeigt. */
  resumeToken: string | null;
  joinedAt: number;
  lastSeenAt: number;
  /** Letzter Aufbau der Handy-Seite – trennt „offen“ von „neu geladen“. */
  lastPageAt: number;
}

export interface WeltAnswer {
  playerId: string;
  optionId: string;
  at: number;
  /** Ab Reiz-Auslieferung, autoritativ vom Server. */
  serverMs: number;
  /** Selbsteinschätzung des Clients – nur Diagnose. */
  clientMs: number;
}

export interface WeltRoundResult {
  round: number;
  correctOptionId: string;
  winnerIds: string[];
  winnerNames: string[];
  ms: number | null;
  correct: WeltTarget;
}

export type WeltPhase = "lobby" | "countdown" | "reiz" | "aufloesung" | "ergebnis" | "siegerehrung";

export interface WeltRoom {
  code: string;
  hostId: string;
  players: WeltPlayer[];
  phase: WeltPhase;
  /** Runde der Serie, 1-basiert; 0 heißt: noch keine Runde gespielt. */
  match: number;
  round: number;
  totalRounds: number;
  createdAt: number;
  updatedAt: number;
  phaseAt: number;
  nextAt: number | null;
  /** true nur am Ende der Serie (Siegerehrung). */
  finished: boolean;
  reiz: WeltReiz | null;
  answers: WeltAnswer[];
  results: WeltRoundResult[];
  lastReturn: { playerId: string; name: string; at: number } | null;
  log: { at: number; text: string }[];
}

export interface NewWeltPlayer {
  id: string;
  name: string;
  guest: boolean;
  avatarSeed?: string | null;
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

/** 2 Felder in Reiz 1, danach 3 oder 4 – nie mehr als vier. */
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
  // Kennungen gelten nur für diesen einen Reiz. Ein Tipp, der erst nach dem
  // Rundenwechsel ankommt, fällt damit auf statt als falscher Tipp der
  // nächsten Runde zu zählen (die Felder sehen sonst jede Runde gleich aus).
  const stamp = `r${round}-${now}`;
  const options: WeltOption[] = [{ ...target, id: `${stamp}-0` }];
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
    options.push({ ...candidate, id: `${stamp}-${options.length}` });
  }
  for (let index = options.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [options[index], options[swap]] = [options[swap]!, options[index]!];
  }
  const correct = options.find((option) => sameTarget(option, target))!;
  return { round, shownAt: now, target, options, correctOptionId: correct.id };
}

function newPlayer(
  player: NewWeltPlayer,
  now: number,
  token: string | null,
  guest: boolean,
): WeltPlayer {
  return {
    id: player.id,
    name: clampName(player.name),
    guest,
    ready: false,
    score: 0,
    matchPoints: 0,
    lastPoints: null,
    matchesPlayed: 0,
    avatarSeed: player.avatarSeed ?? null,
    resumeToken: token,
    joinedAt: now,
    lastSeenAt: now,
    lastPageAt: now,
  };
}

export function createWeltRoom(
  host: NewWeltPlayer,
  code: string,
  now: number = Date.now(),
  token: string | null = null,
): WeltRoom {
  if (host.guest) throw new Error("Gäste eröffnen keine Spielewelt.");
  return {
    code,
    hostId: host.id,
    players: [newPlayer(host, now, token, false)],
    phase: "lobby",
    match: 0,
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
    lastReturn: null,
    log: [{ at: now, text: "Bühne geöffnet." }],
  };
}

export function weltPlayer(room: WeltRoom, playerId: string): WeltPlayer | undefined {
  return room.players.find((player) => player.id === playerId);
}

export function weltPlayerByToken(room: WeltRoom, token: string | null): WeltPlayer | undefined {
  if (!token) return undefined;
  return room.players.find((player) => player.resumeToken === token);
}

/**
 * Beitritt oder Rückkehr. Dieselbe Kennung (oder derselbe Resume-Token) landet
 * auf demselben Platz, mit denselben Punkten – nie als zweiter Eintrag.
 */
export function joinWelt(
  room: WeltRoom,
  player: NewWeltPlayer,
  now: number = Date.now(),
  token: string | null = null,
): WeltRoom {
  const byId = weltPlayer(room, player.id);
  const byToken = byId ? undefined : weltPlayerByToken(room, token);
  // Ein fremder Token darf keinen laufenden Platz übernehmen: Er zählt nur
  // als Rückkehr, wenn die Person wirklich eine Weile weg war. Sonst würde
  // ein zweites Gerät (oder ein geteilter Browser) den Platz kapern.
  const existing =
    byId ?? (byToken && now - byToken.lastSeenAt >= WELT_RETURN_GAP_MS ? byToken : undefined);
  if (existing) {
    const returned = now - existing.lastPageAt >= WELT_RETURN_GAP_MS;
    return {
      ...room,
      updatedAt: now,
      lastReturn: returned ? { playerId: existing.id, name: existing.name, at: now } : room.lastReturn,
      players: room.players.map((entry) =>
        entry.id === existing.id
          ? {
              ...entry,
              name: clampName(player.name),
              avatarSeed: player.avatarSeed ?? entry.avatarSeed,
              resumeToken: entry.resumeToken ?? token,
              lastSeenAt: now,
              lastPageAt: now,
            }
          : entry,
      ),
    };
  }
  if (room.phase !== "lobby") throw new Error("Die Runde läuft bereits.");
  if (room.players.length >= WELT_MAX_PLAYERS) throw new Error("Die Bühne ist voll.");
  return {
    ...room,
    updatedAt: now,
    players: [...room.players, newPlayer(player, now, token, player.guest)],
  };
}

/** Rückkehr über den Resume-Token, auch wenn die Sitzung neu ist. */
export function reattachWelt(
  room: WeltRoom,
  token: string | null,
  now: number = Date.now(),
): { room: WeltRoom; playerId: string } | null {
  const player = weltPlayerByToken(room, token);
  if (!player) return null;
  const returned = now - player.lastPageAt >= WELT_RETURN_GAP_MS;
  const next: WeltRoom = {
    ...room,
    updatedAt: now,
    lastReturn: returned ? { playerId: player.id, name: player.name, at: now } : room.lastReturn,
    players: room.players.map((entry) =>
      entry.id === player.id
        ? { ...entry, lastSeenAt: now, lastPageAt: now }
        : entry,
    ),
  };
  return { room: next, playerId: player.id };
}

/** Lebenszeichen des offenen Handys (Polling) – hält nur „da“. */
export function touchWelt(room: WeltRoom, playerId: string, now: number): WeltRoom {
  if (!weltPlayer(room, playerId)) return room;
  return {
    ...room,
    players: room.players.map((entry) =>
      entry.id === playerId ? { ...entry, lastSeenAt: now } : entry,
    ),
  };
}

/**
 * Aufbau der Handy-Seite. War die Person länger als die Pause nicht da, meldet
 * die Bühne „X ist zurück“. Ein Polling-Lebenszeichen zählt dafür nicht.
 */
export function visitWelt(room: WeltRoom, playerId: string, now: number): WeltRoom {
  const player = weltPlayer(room, playerId);
  if (!player) return room;
  const returned = now - player.lastPageAt >= WELT_RETURN_GAP_MS;
  return {
    ...room,
    updatedAt: now,
    lastReturn: returned
      ? { playerId: player.id, name: player.name, at: now }
      : room.lastReturn,
    players: room.players.map((entry) =>
      entry.id === playerId
        ? { ...entry, lastSeenAt: now, lastPageAt: now }
        : entry,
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

export function allReadyWelt(room: WeltRoom): boolean {
  return room.players.length >= WELT_MIN_PLAYERS && room.players.every((player) => player.ready);
}

export function canStartWelt(room: WeltRoom): boolean {
  return room.phase === "lobby" && allReadyWelt(room);
}

/** Startet die erste oder nächste Runde. `force` erlaubt Start ohne alle Bereiten. */
export function startWelt(
  room: WeltRoom,
  actorId: string,
  now: number = Date.now(),
  options: { force?: boolean } = {},
): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet.");
  if (room.phase !== "lobby") throw new Error("Es läuft bereits eine Runde.");
  if (room.players.length < WELT_MIN_PLAYERS) throw new Error("Es fehlen Mitspielende.");
  if (!allReadyWelt(room) && !options.force) throw new Error("Es fehlen Bereite.");
  const next: WeltRoom = {
    ...room,
    players: room.players.map((player) => ({
      ...player,
      matchPoints: 0,
      ready: true,
      lastSeenAt: now,
    })),
    phase: "countdown",
    match: room.match + 1,
    round: 1,
    phaseAt: now,
    nextAt: now + WELT_COUNTDOWN_MS,
    finished: false,
    reiz: null,
    answers: [],
    results: [],
    lastReturn: null,
    updatedAt: now,
  };
  log(next, now, `Runde ${next.match} gestartet${options.force ? " (trotzdem)" : ""}.`);
  return next;
}

/** Nächste Runde der laufenden Serie, Punkte bleiben. */
export function nextMatchWelt(room: WeltRoom, actorId: string, now: number = Date.now()): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet.");
  if (room.phase !== "ergebnis" && room.phase !== "siegerehrung") {
    throw new Error("Gerade läuft eine Runde.");
  }
  const next: WeltRoom = {
    ...room,
    players: room.players.map((player) => ({ ...player, matchPoints: 0, lastSeenAt: now })),
    phase: "countdown",
    match: room.match + 1,
    round: 1,
    phaseAt: now,
    nextAt: now + WELT_COUNTDOWN_MS,
    finished: false,
    reiz: null,
    answers: [],
    results: [],
    lastReturn: null,
    updatedAt: now,
  };
  log(next, now, `Runde ${next.match} gestartet (Serie bleibt).`);
  return next;
}

/** Beendet die Serie: Siegerehrung, Punkte bleiben stehen. */
export function endSeriesWelt(room: WeltRoom, actorId: string, now: number = Date.now()): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person beendet die Serie.");
  if (room.phase !== "ergebnis") throw new Error("Die Runde ist noch nicht vorbei.");
  const next: WeltRoom = {
    ...room,
    phase: "siegerehrung",
    finished: true,
    phaseAt: now,
    nextAt: null,
    updatedAt: now,
  };
  log(next, now, "Siegerehrung.");
  return next;
}

/** Neue Serie: Punkte auf null, zurück in die Lobby. */
export function resetSeriesWelt(room: WeltRoom, actorId: string, now: number = Date.now()): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet neu.");
  if (room.phase !== "ergebnis" && room.phase !== "siegerehrung") {
    throw new Error("Die Runde läuft noch.");
  }
  const next: WeltRoom = {
    ...room,
    players: room.players.map((player) => ({
      ...player,
      score: 0,
      matchPoints: 0,
      lastPoints: null,
      matchesPlayed: 0,
      ready: false,
    })),
    phase: "lobby",
    match: 0,
    round: 0,
    phaseAt: now,
    nextAt: null,
    finished: false,
    reiz: null,
    answers: [],
    results: [],
    lastReturn: null,
    updatedAt: now,
  };
  log(next, now, "Neue Serie.");
  return next;
}

/** Kompatibilität mit E1: „nochmal“ setzt die Serie zurück. */
export function restartWelt(room: WeltRoom, actorId: string, now: number = Date.now()): WeltRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet eine neue Runde.");
  if (room.phase === "ergebnis" || room.phase === "siegerehrung") {
    return resetSeriesWelt(room, actorId, now);
  }
  throw new Error("Die Runde läuft noch.");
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
  round?: number,
): WeltRoom {
  if (room.phase !== "reiz" || !room.reiz) throw new Error("Kein offener Reiz.");
  if (!weltPlayer(room, playerId)) throw new Error("Nicht im Raum.");
  // Das Handy schickt die Runde mit, die es angezeigt hat. Sonst könnte ein
  // Tipp aus der vorigen Runde als Antwort auf den neuen Reiz durchgehen.
  if (round !== undefined && round !== room.reiz.round) {
    throw new Error("Runde schon vorbei.");
  }
  if (room.answers.some((answer) => answer.playerId === playerId)) {
    return room;
  }
  if (!room.reiz.options.some((option) => option.id === optionId)) {
    throw new Error("Unbekanntes Feld.");
  }
  const serverMs = Math.max(0, Math.round(now - room.reiz.shownAt));
  const claimed = Number.isFinite(clientMs) ? Math.max(0, Math.round(clientMs)) : serverMs;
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
  if (answeredRoom.answers.length >= answeredRoom.players.length) {
    return settleWelt(answeredRoom, now);
  }
  return answeredRoom;
}

/**
 * Wertet einen Reiz aus. Die schnellste gültige Antwort gewinnt; liegt eine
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
  const winnerNames = winnerIds.map((id) => weltPlayer(room, id)?.name ?? "Jemand");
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
      winnerIds.includes(player.id)
        ? { ...player, score: player.score + 1, matchPoints: player.matchPoints + 1 }
        : player,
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
      ? `Reiz ${room.round}: niemand richtig.`
      : `Reiz ${room.round}: ${winnerNames.join(" und ")} (${ms} ms).`,
  );
  return next;
}

function finishMatch(room: WeltRoom, now: number): WeltRoom {
  return {
    ...room,
    players: room.players.map((player) => ({
      ...player,
      lastPoints: player.matchPoints,
      matchesPlayed: player.matchesPlayed + 1,
    })),
    phase: "ergebnis",
    phaseAt: now,
    nextAt: null,
    updatedAt: now,
  };
}

/** Zeitgesteuerte Übergänge; wird von Runtime und Tests gleich benutzt. */
export function advanceWelt(
  room: WeltRoom,
  now: number = Date.now(),
  random: () => number = Math.random,
): WeltRoom {
  if (room.nextAt === null || now < room.nextAt) return room;

  if (room.phase === "countdown") return beginReiz(room, now, random);
  if (room.phase === "reiz") {
    // Nicht in derselben Millisekunde auswerten, in der der Reiz sichtbar
    // endet: Ein Tipp, der gerade noch unterwegs war, zählt mit.
    const graceEnd = (room.reiz?.shownAt ?? now) + WELT_REIZ_MS + WELT_REIZ_GRACE_MS;
    if (now < graceEnd) {
      return { ...room, nextAt: graceEnd, updatedAt: now };
    }
    return settleWelt(room, now);
  }
  if (room.phase === "aufloesung") {
    if (room.round >= room.totalRounds) return finishMatch(room, now);
    const round = room.round + 1;
    return {
      ...room,
      round,
      phase: "countdown",
      phaseAt: now,
      nextAt: now + WELT_COUNTDOWN_MS,
      reiz: null,
      answers: [],
      updatedAt: now,
    };
  }
  return room;
}

export function isWeltExpired(room: WeltRoom, now: number = Date.now()): boolean {
  return now - room.updatedAt > WELT_TTL_MS;
}

export type WeltPresence = "da" | "kurz-weg" | "weg";

export interface PublicWeltPlayer {
  id: string;
  name: string;
  guest: boolean;
  ready: boolean;
  score: number;
  lastPoints: number | null;
  avatarSeed: string | null;
  online: boolean;
  away: boolean;
  presence: WeltPresence;
}

export interface PublicWeltState {
  code: string;
  phase: WeltPhase;
  match: number;
  round: number;
  totalRounds: number;
  now: number;
  hostId: string;
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  canStart: boolean;
  allReady: boolean;
  seats: number;
  players: PublicWeltPlayer[];
  ranking: {
    playerId: string;
    name: string;
    score: number;
    lastPoints: number | null;
    place: number;
  }[];
  series: {
    rows: {
      playerId: string;
      name: string;
      score: number;
      lastPoints: number | null;
      place: number;
    }[];
    matchWinners: string[];
    matchTied: boolean;
    leading: string[];
    leadingTied: boolean;
  };
  /**
   * `target` steht nur am TV und erst in der Auflösung am Handy – sonst wäre
   * die Lösung schon vor dem Tipp im Handy-State (und im HTML) lesbar.
   */
  reiz: { round: number; shownAt: number; target: WeltTarget | null; options: WeltOption[] } | null;
  reveal: {
    correctOptionId: string;
    winnerIds: string[];
    winnerNames: string[];
    ms: number | null;
    correct: WeltTarget;
  } | null;
  results: { round: number; winnerNames: string[]; ms: number | null }[];
  answeredIds: string[];
  notice: { name: string; at: number } | null;
  me: {
    id: string;
    score: number;
    lastPoints: number | null;
    ready: boolean;
    answeredOptionId: string | null;
  } | null;
}

export function publicWelt(
  room: WeltRoom,
  audience: "tv" | "play",
  now: number = Date.now(),
  meId: string | null = null,
): PublicWeltState {
  const sorted = [...room.players].sort(
    (a, b) => b.score - a.score || a.name.localeCompare(b.name, "de"),
  );
  const ranking = sorted.map((player) => {
    const place = sorted.findIndex((entry) => entry.score === player.score) + 1;
    return {
      playerId: player.id,
      name: player.name,
      score: player.score,
      lastPoints: player.lastPoints,
      place,
    };
  });
  const lastResult = room.results[room.results.length - 1] ?? null;
  const revealed = room.phase === "aufloesung" || room.phase === "ergebnis" || room.phase === "siegerehrung";
  const me = meId ? weltPlayer(room, meId) : undefined;
  const topScore = Math.max(0, ...room.players.map((player) => player.score));
  const seriesLeaders =
    topScore > 0 ? room.players.filter((player) => player.score === topScore) : [];
  // Ein Gleichstand bekommt keinen Sieger: sonst stünde bei 0:0 oder 2:2
  // „Nico gewinnt“ und beide Zeilen wären als Erster ausgezeichnet.
  const leading =
    room.match > 0 && seriesLeaders.length === 1 ? [seriesLeaders[0]!.name] : [];
  const leadingTied = room.match > 0 && (seriesLeaders.length > 1 || topScore === 0);
  const matchTop = Math.max(0, ...room.players.map((player) => player.matchPoints));
  const matchLeaders = room.players.filter((player) => player.matchPoints === matchTop);
  const matchWinners =
    room.phase === "ergebnis" && matchTop > 0 && matchLeaders.length === 1
      ? [matchLeaders[0]!.name]
      : [];
  const matchTied =
    room.phase === "ergebnis" && (matchTop === 0 || matchLeaders.length > 1);

  return {
    code: room.code,
    phase: room.phase,
    match: room.match,
    round: room.round,
    totalRounds: room.totalRounds,
    now,
    hostId: room.hostId,
    phaseAt: room.phaseAt,
    nextAt: room.nextAt,
    finished: room.finished,
    canStart: canStartWelt(room),
    allReady: allReadyWelt(room),
    seats: WELT_SEATS,
    players: room.players.map((player) => {
      const silence = now - player.lastSeenAt;
      const away = silence >= WELT_AWAY_MS;
      const online = silence <= WELT_OFFLINE_MS;
      return {
        id: player.id,
        name: player.name,
        guest: player.guest,
        ready: player.ready,
        score: player.score,
        lastPoints: player.lastPoints,
        avatarSeed: player.avatarSeed,
        online,
        away,
        presence: away ? "weg" : online ? "da" : "kurz-weg",
      };
    }),
    ranking,
    series: { rows: ranking, matchWinners, matchTied, leading, leadingTied },
    reiz: room.reiz
      ? {
          round: room.reiz.round,
          shownAt: room.reiz.shownAt,
          target: audience === "tv" || revealed ? room.reiz.target : null,
          options: room.reiz.options.map((option) => ({ ...option })),
        }
      : null,
    reveal:
      revealed && lastResult
        ? {
            correctOptionId: lastResult.correctOptionId,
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
    notice:
      room.lastReturn && now - room.lastReturn.at <= WELT_NOTICE_MS
        ? { name: room.lastReturn.name, at: room.lastReturn.at }
        : null,
    me: me
      ? {
          id: me.id,
          score: me.score,
          lastPoints: me.lastPoints,
          ready: me.ready,
          answeredOptionId:
            audience === "play"
              ? (room.answers.find((answer) => answer.playerId === me.id)?.optionId ?? null)
              : null,
        }
      : null,
  };
}
