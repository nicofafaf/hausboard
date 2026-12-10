/**
 * Live-Duell am Feld: Best of 3 mit drei verschiedenen Spielen.
 *
 * Reine Regeln ohne Netzwerk und UI. Die drei Spiele sind bewusst klein und
 * für zwei Handys gebaut: Reaktion, Tippfolge und Takt. Nach drei Runden ohne
 * zwei Siege entscheidet die vierte Runde mit dem ersten Spiel und einem neuen
 * Start. Alle Zeiten kommen vom Server.
 */

export type LiveDuelGameId = "reaktion" | "folge" | "takt";
export type LiveDuelPhase = "bereit" | "countdown" | "spiel" | "ergebnis" | "entschieden";

export interface LiveDuelGame {
  id: LiveDuelGameId;
  name: string;
  instruction: string;
  durationMs: number;
}

export const LIVE_DUEL_GAMES: readonly LiveDuelGame[] = [
  {
    id: "reaktion",
    name: "Reaktion",
    instruction: "Tippe, sobald das Signal kommt.",
    durationMs: 6_000,
  },
  {
    id: "folge",
    name: "Tippfolge",
    instruction: "Tippe die drei Zeichen in der Reihenfolge.",
    durationMs: 9_000,
  },
  {
    id: "takt",
    name: "Takt",
    instruction: "Halte genau 2,0 Sekunden.",
    durationMs: 6_000,
  },
] as const;

export const DUEL_READY_MS = 15_000;
export const DUEL_COUNTDOWN_MS = 3_000;
export const DUEL_RESULT_MS = 2_800;
export const DUEL_END_MS = 3_000;
export const DUEL_FORFEIT_MS = 20_000;
export const DUEL_ROUNDS = 3;
export const DUEL_TARGET_MS = 2_000;
export const DUEL_SYMBOLS = ["kreis", "dreieck", "stern"] as const;

export interface LiveDuelInput {
  at: number;
  value?: string;
  startedAt?: number;
  endedAt?: number;
  completedAt?: number;
}

export interface LiveDuelRound {
  gameId: LiveDuelGameId;
  name: string;
  startsAt: number;
  endsAt: number;
  /** Reaktion: wann das Signal erscheint. */
  signalAt: number | null;
  /** Tippfolge: die drei Zeichen. */
  sequence: string[];
  /** Takt: Zielzeit in Millisekunden. */
  targetMs: number | null;
  inputs: Record<string, LiveDuelInput>;
  progress: Record<string, number>;
  scores: Record<string, number>;
  winnerId: string | null;
  draw: boolean;
}

export interface LiveDuel {
  id: string;
  challengerId: string;
  targetId: string;
  stake: number;
  fieldIndex: number;
  phase: LiveDuelPhase;
  startedAt: number;
  ready: Record<string, boolean>;
  readyEndsAt: number;
  countdownEndsAt: number;
  round: number;
  /** Drei verschiedene Spiele; Runde 4 wiederholt das erste. */
  games: LiveDuelGameId[];
  wins: Record<string, number>;
  draws: number;
  totals: Record<string, number>;
  current: LiveDuelRound | null;
  resultEndsAt: number | null;
  endEndsAt: number | null;
  winnerId: string | null;
  loserId: string | null;
  outcome: "sieger" | "aufgabe" | null;
  message: string;
  /** Letztes Lebenszeichen je Person; Grundlage für Aufgabe nach 20 s. */
  lastSeen: Record<string, number>;
  settled: boolean;
}

function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const next = [...values];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const ziel = Math.floor(random() * (index + 1));
    [next[index], next[ziel]] = [next[ziel], next[index]];
  }
  return next;
}

export function duelGame(id: LiveDuelGameId): LiveDuelGame {
  return LIVE_DUEL_GAMES.find((game) => game.id === id) ?? LIVE_DUEL_GAMES[0];
}

export function currentDuelGame(duel: LiveDuel): LiveDuelGameId {
  if (duel.round >= DUEL_ROUNDS + 1) return duel.games[0];
  return duel.games[duel.round - 1] ?? duel.games[0];
}

export function createLiveDuel(
  challengerId: string,
  targetId: string,
  stake: number,
  fieldIndex: number,
  now: number,
  random: () => number = Math.random,
): LiveDuel {
  return {
    id: `duell:${now}:${challengerId}:${targetId}`,
    challengerId,
    targetId,
    stake,
    fieldIndex,
    phase: "bereit",
    startedAt: now,
    ready: { [challengerId]: false, [targetId]: false },
    readyEndsAt: now + DUEL_READY_MS,
    countdownEndsAt: 0,
    round: 1,
    games: shuffle(LIVE_DUEL_GAMES.map((game) => game.id), random),
    wins: { [challengerId]: 0, [targetId]: 0 },
    draws: 0,
    totals: { [challengerId]: 0, [targetId]: 0 },
    current: null,
    resultEndsAt: null,
    endEndsAt: null,
    winnerId: null,
    loserId: null,
    outcome: null,
    message: "Das Duell beginnt.",
    lastSeen: { [challengerId]: now, [targetId]: now },
    settled: false,
  };
}

export function isDuelist(duel: LiveDuel, playerId: string | null): boolean {
  return playerId === duel.challengerId || playerId === duel.targetId;
}

export function opponentOf(duel: LiveDuel, playerId: string): string {
  return playerId === duel.challengerId ? duel.targetId : duel.challengerId;
}

/** Nächste Serverfrist; `null` heißt: kein Timer nötig. */
export function duelDeadline(duel: LiveDuel): number | null {
  if (duel.phase === "bereit") return duel.readyEndsAt;
  if (duel.phase === "countdown") return duel.countdownEndsAt;
  if (duel.phase === "spiel") return duel.current?.endsAt ?? null;
  if (duel.phase === "ergebnis") return duel.resultEndsAt;
  return duel.endEndsAt;
}

function beginCountdown(duel: LiveDuel, now: number): void {
  duel.phase = "countdown";
  duel.countdownEndsAt = now + DUEL_COUNTDOWN_MS;
}

function decideDuel(
  duel: LiveDuel,
  winnerId: string,
  outcome: "sieger" | "aufgabe",
  now: number,
): void {
  duel.phase = "entschieden";
  duel.winnerId = winnerId;
  duel.loserId = opponentOf(duel, winnerId);
  duel.outcome = outcome;
  duel.endEndsAt = now + DUEL_END_MS;
}

function startRound(duel: LiveDuel, now: number, random: () => number): void {
  const gameId = currentDuelGame(duel);
  const game = duelGame(gameId);
  duel.phase = "spiel";
  duel.countdownEndsAt = 0;
  duel.current = {
    gameId,
    name: game.name,
    startsAt: now,
    endsAt: now + game.durationMs,
    signalAt: gameId === "reaktion" ? now + 1_200 + Math.floor(random() * 1_600) : null,
    sequence: gameId === "folge" ? shuffle(DUEL_SYMBOLS, random) : [],
    targetMs: gameId === "takt" ? DUEL_TARGET_MS : null,
    inputs: {},
    progress: { [duel.challengerId]: 0, [duel.targetId]: 0 },
    scores: { [duel.challengerId]: 0, [duel.targetId]: 0 },
    winnerId: null,
    draw: false,
  };
}

function roundScore(duel: LiveDuel, round: LiveDuelRound, playerId: string): number {
  const input = round.inputs[playerId];
  if (round.gameId === "reaktion") {
    if (!input) return -20_000;
    if (round.signalAt === null || input.at < round.signalAt) return -10_000;
    return 10_000 - (input.at - round.signalAt);
  }
  if (round.gameId === "folge") {
    return input?.completedAt ? 10_000 - (input.completedAt - round.startsAt) : 0;
  }
  if (!input?.endedAt || input.startedAt === undefined) return -20_000;
  return -Math.abs(input.endedAt - input.startedAt - (round.targetMs ?? DUEL_TARGET_MS));
}

function finishRound(duel: LiveDuel, now: number): void {
  const round = duel.current;
  if (!round) return;
  const challengerScore = roundScore(duel, round, duel.challengerId);
  const targetScore = roundScore(duel, round, duel.targetId);
  round.scores = {
    [duel.challengerId]: challengerScore,
    [duel.targetId]: targetScore,
  };
  round.draw = challengerScore === targetScore;
  round.winnerId = round.draw
    ? null
    : challengerScore > targetScore
      ? duel.challengerId
      : duel.targetId;
  if (round.draw) {
    duel.draws += 1;
  } else {
    duel.wins[round.winnerId!] = (duel.wins[round.winnerId!] ?? 0) + 1;
  }
  duel.totals[duel.challengerId] += challengerScore;
  duel.totals[duel.targetId] += targetScore;
  duel.phase = "ergebnis";
  duel.resultEndsAt = now + DUEL_RESULT_MS;
  duel.message = round.draw
    ? `Runde ${duel.round}: Gleichstand.`
    : `Runde ${duel.round}: ${round.winnerId === duel.challengerId ? "Herausforderer" : "Herausgeforderte Person"} gewinnt.`;
}

function inputDone(round: LiveDuelRound, playerId: string): boolean {
  const input = round.inputs[playerId];
  if (!input) return false;
  if (round.gameId === "reaktion") return true;
  if (round.gameId === "folge") return Boolean(input.completedAt);
  return input.endedAt !== undefined;
}

function finishAfterResult(duel: LiveDuel, now: number, random: () => number): void {
  const challengerWins = duel.wins[duel.challengerId] ?? 0;
  const targetWins = duel.wins[duel.targetId] ?? 0;
  if (challengerWins >= 2 || targetWins >= 2) {
    decideDuel(duel, challengerWins >= 2 ? duel.challengerId : duel.targetId, "sieger", now);
    return;
  }
  if (duel.round >= DUEL_ROUNDS + 1) {
    // Auch die vierte Runde kann unentschieden sein. Dann entscheidet die
    // Summe der Rundenpunkte; bei exaktem Gleichstand der Serverwurf.
    const challengerTotal = duel.totals[duel.challengerId] ?? 0;
    const targetTotal = duel.totals[duel.targetId] ?? 0;
    const winner =
      challengerTotal === targetTotal
        ? random() < 0.5
          ? duel.challengerId
          : duel.targetId
        : challengerTotal > targetTotal
          ? duel.challengerId
          : duel.targetId;
    decideDuel(duel, winner, "sieger", now);
    duel.message = `${winner === duel.challengerId ? "Herausforderer" : "Herausgeforderte Person"} gewinnt nach Punkten.`;
    return;
  }
  duel.round += 1;
  beginCountdown(duel, now);
}

/**
 * Ein Schritt der Serveruhr. Gibt `finished: true`, wenn die Anzeige vorbei ist
 * und der Raum das Duell aufräumen soll.
 */
export function advanceLiveDuel(
  roomDuel: LiveDuel,
  now: number,
  random: () => number = Math.random,
): { duel: LiveDuel; finished: boolean } {
  const duel = structuredClone(roomDuel);

  if (duel.phase !== "entschieden") {
    const challengerWeg = now - (duel.lastSeen[duel.challengerId] ?? now) > DUEL_FORFEIT_MS;
    const targetWeg = now - (duel.lastSeen[duel.targetId] ?? now) > DUEL_FORFEIT_MS;
    if (challengerWeg || targetWeg) {
      const winner = challengerWeg ? duel.targetId : duel.challengerId;
      decideDuel(duel, winner, "aufgabe", now);
      duel.message = `${winner === duel.challengerId ? "Herausforderer" : "Herausgeforderte Person"} gewinnt, weil die andere Person weg ist.`;
      return { duel, finished: false };
    }
  }

  if (duel.phase === "bereit" && now >= duel.readyEndsAt) {
    duel.ready[duel.challengerId] = true;
    duel.ready[duel.targetId] = true;
    beginCountdown(duel, now);
  }
  if (duel.phase === "countdown" && now >= duel.countdownEndsAt) {
    startRound(duel, now, random);
  }
  if (duel.phase === "spiel" && duel.current && now >= duel.current.endsAt) {
    finishRound(duel, now);
  }
  if (duel.phase === "ergebnis" && duel.resultEndsAt !== null && now >= duel.resultEndsAt) {
    finishAfterResult(duel, now, random);
  }
  if (duel.phase === "entschieden" && duel.endEndsAt !== null && now >= duel.endEndsAt) {
    return { duel, finished: true };
  }
  return { duel, finished: false };
}

export function markDuelReady(
  roomDuel: LiveDuel,
  playerId: string,
  now: number,
): LiveDuel {
  if (!isDuelist(roomDuel, playerId)) throw new Error("Du bist nicht Teil dieses Duells.");
  if (roomDuel.phase !== "bereit") throw new Error("Jetzt wird nicht bereit gemacht.");
  const duel = structuredClone(roomDuel);
  duel.ready[playerId] = true;
  duel.lastSeen[playerId] = now;
  if (duel.ready[duel.challengerId] && duel.ready[duel.targetId]) beginCountdown(duel, now);
  return duel;
}

export function markDuelSeen(roomDuel: LiveDuel, playerId: string, now: number): LiveDuel {
  if (!isDuelist(roomDuel, playerId)) return roomDuel;
  const duel = structuredClone(roomDuel);
  duel.lastSeen[playerId] = now;
  return duel;
}

export interface LiveDuelInputCommand {
  kind: "tap" | "choice" | "hold" | "release";
  value?: string;
}

/** Eine Eingabe im laufenden Spiel; Zuschauer und Fremde werden abgewiesen. */
export function playDuelInput(
  roomDuel: LiveDuel,
  playerId: string,
  command: LiveDuelInputCommand,
  now: number,
): LiveDuel {
  if (roomDuel.phase !== "spiel" || !roomDuel.current) {
    throw new Error("Gerade läuft kein Duellspiel.");
  }
  if (!isDuelist(roomDuel, playerId)) throw new Error("Du bist nicht Teil dieses Duells.");
  const duel = structuredClone(roomDuel);
  const round = duel.current!;
  if (now >= round.endsAt) throw new Error("Die Runde ist vorbei.");
  const alt = round.inputs[playerId];
  duel.lastSeen[playerId] = now;

  if (round.gameId === "reaktion") {
    if (command.kind !== "tap") throw new Error("Hier zählt nur ein Tipp.");
    if (alt) throw new Error("Du hast schon getippt.");
    round.inputs[playerId] = { at: now };
  } else if (round.gameId === "folge") {
    if (command.kind !== "choice") throw new Error("Wähle ein Zeichen.");
    if (alt?.completedAt) throw new Error("Deine Folge ist schon fertig.");
    if (!DUEL_SYMBOLS.includes(command.value as (typeof DUEL_SYMBOLS)[number])) {
      throw new Error("Dieses Zeichen gibt es nicht.");
    }
    const progress = round.progress[playerId] ?? 0;
    const treffer = round.sequence[progress] === command.value;
    const naechste = treffer ? progress + 1 : 0;
    round.progress[playerId] = naechste;
    round.inputs[playerId] = {
      at: now,
      value: command.value,
      ...(naechste >= round.sequence.length ? { completedAt: now } : {}),
    };
  } else {
    if (command.kind === "hold") {
      if (alt) throw new Error("Dein Takt läuft schon.");
      round.inputs[playerId] = { at: now, startedAt: now };
    } else if (command.kind === "release") {
      if (!alt?.startedAt || alt.endedAt !== undefined) throw new Error("Erst halten, dann loslassen.");
      round.inputs[playerId] = { ...alt, at: now, endedAt: now };
    } else {
      throw new Error("Halten oder loslassen.");
    }
  }

  if (
    inputDone(round, duel.challengerId) &&
    inputDone(round, duel.targetId)
  ) {
    finishRound(duel, now);
  }
  return duel;
}

/** Nur für Tests und die Anzeige: Punktestand einer Runde. */
export function duelRoundScore(duel: LiveDuel, playerId: string): number {
  return duel.current ? roundScore(duel, duel.current, playerId) : 0;
}
