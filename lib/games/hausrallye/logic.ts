/**
 * Reine Regeln der Hausrallye: keine Timer, keine Netzwerkzugriffe. Der
 * Server setzt die Zeitpunkte, diese Datei entscheidet nur, was daraus folgt.
 */
import type {
  HausrallyeAnswer,
  HausrallyeRoom,
  HausrallyeRoundResult,
  LogLine,
} from "../types";
import {
  HAUSRALLYE_DEFAULT_SECONDS,
  HAUSRALLYE_MAX_PLAYERS,
  HAUSRALLYE_MIN_PLAYERS,
  HAUSRALLYE_RESULT_MS,
  HAUSRALLYE_ROUNDS,
  HAUSRALLYE_STATIONS,
  answerLabel,
  isHausrallyeSeconds,
  stationById,
} from "./stations";

export interface HausrallyeStartOptions {
  seconds?: number;
  /** "family" lässt Gäste nicht mitspielen; "guests" ist der Standard. */
  mode?: "family" | "guests";
}

export interface HausrallyeRankingRow {
  playerId: string;
  name: string;
  guest: boolean;
  value: number;
  label: string;
}

function log(room: HausrallyeRoom, at: number, text: string): void {
  room.log = [...room.log.slice(-5), { at, text } satisfies LogLine];
  room.updatedAt = at;
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

function normalizeSeconds(value: number | undefined): number {
  if (value === undefined || !isHausrallyeSeconds(value)) return HAUSRALLYE_DEFAULT_SECONDS;
  return value;
}

function zeroPoints(room: HausrallyeRoom): Record<string, number> {
  return Object.fromEntries(room.players.map((player) => [player.id, 0]));
}

function startStation(room: HausrallyeRoom, now: number): void {
  const index = Math.min(room.stationIndex, room.stationIds.length - 1);
  const station = stationById(room.stationIds[index]);
  room.phase = "station";
  room.phaseAt = now;
  room.nextAt = now + room.durationMs;
  room.answers = [];
  room.lastResult = null;
  room.round = index + 1;
  room.finished = false;
  log(room, now, `Station ${index + 1} von ${HAUSRALLYE_ROUNDS}: ${station?.name ?? "?"}.`);
}

/** Startet die Rallye; nur die Gastgeber-Person, mindestens zwei Spieler. */
export function startHausrallye(
  room: HausrallyeRoom,
  actorId: string,
  now: number,
  options: HausrallyeStartOptions = {},
  random: () => number = Math.random,
): HausrallyeRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet die Rallye.");
  if (room.phase !== "lobby") throw new Error("Die Rallye läuft bereits.");

  const next = structuredClone(room);
  const mode = options.mode === "family" ? "family" : "guests";
  if (mode === "family") {
    next.players = next.players.filter((player) => !player.guest);
  }
  if (next.players.length < HAUSRALLYE_MIN_PLAYERS) {
    throw new Error(
      mode === "family"
        ? "Nur zuhause braucht mindestens zwei Familienpersonen."
        : "Die Hausrallye braucht mindestens zwei Spieler.",
    );
  }
  if (next.players.length > HAUSRALLYE_MAX_PLAYERS) {
    throw new Error(`Höchstens ${HAUSRALLYE_MAX_PLAYERS} Spieler.`);
  }

  next.guestMode = mode;
  next.durationMs = normalizeSeconds(options.seconds) * 1000;
  next.stationIds = shuffle(
    HAUSRALLYE_STATIONS.map((station) => station.id),
    random,
  );
  next.stationIndex = 0;
  next.points = zeroPoints(next);
  next.winnerIds = [];
  next.answers = [];
  next.lastResult = null;
  next.finished = false;
  next.totalRounds = HAUSRALLYE_ROUNDS;
  next.round = 1;
  startStation(next, now);
  return next;
}

/** Eine Antwort je Person und Station; doppelte Klicks ändern nichts. */
export function submitHausrallyeAnswer(
  room: HausrallyeRoom,
  playerId: string,
  rawValue: string,
  now: number = Date.now(),
): HausrallyeRoom {
  if (room.phase !== "station") throw new Error("Die Station ist vorbei.");
  if (room.nextAt === null || now > room.nextAt) throw new Error("Die Zeit ist abgelaufen.");
  if (!room.players.some((player) => player.id === playerId)) {
    throw new Error("Nicht in dieser Runde.");
  }
  if (room.answers.some((answer) => answer.playerId === playerId)) return room;

  const station = stationById(room.stationIds[room.stationIndex]);
  if (!station) throw new Error("Unbekannte Station.");

  let value = rawValue.trim();
  if (station.kind === "number") {
    if (!/^\d{1,3}$/.test(value)) throw new Error("Bitte eine Zahl von 0 bis 999 eingeben.");
    value = String(Number(value));
  } else if (station.kind === "choice") {
    if (!station.options?.some((option) => option.id === value)) {
      throw new Error("Bitte eine der Möglichkeiten wählen.");
    }
  } else {
    value = "done";
  }

  const next = structuredClone(room);
  next.answers = [...next.answers, { playerId, value, at: now } satisfies HausrallyeAnswer];
  next.updatedAt = now;
  // Wenn alle da sind, muss niemand die restliche Zeit absitzen.
  if (next.answers.length >= next.players.length) return finalizeStation(next, now);
  return next;
}

function finalizeStation(room: HausrallyeRoom, now: number): HausrallyeRoom {
  const station = stationById(room.stationIds[room.stationIndex]);
  if (!station) throw new Error("Unbekannte Station.");
  const next = structuredClone(room);
  const counts = new Map<string, number>();
  for (const answer of next.answers) {
    counts.set(answer.value, (counts.get(answer.value) ?? 0) + 1);
  }
  const max = Math.max(0, ...counts.values());
  const correctValues = max === 0 ? [] : [...counts.entries()]
    .filter(([, count]) => count === max)
    .map(([value]) => value)
    .sort();

  const awarded: Record<string, number> = {};
  for (const player of next.players) awarded[player.id] = 0;
  for (const answer of next.answers) {
    awarded[answer.playerId] = (awarded[answer.playerId] ?? 0) + 1;
    if (correctValues.includes(answer.value)) {
      awarded[answer.playerId] = (awarded[answer.playerId] ?? 0) + 2;
    }
  }

  const fastest = next.answers
    .filter((answer) => correctValues.includes(answer.value))
    .sort((a, b) => a.at - b.at)[0];
  if (fastest) {
    awarded[fastest.playerId] = (awarded[fastest.playerId] ?? 0) + 1;
  }

  for (const player of next.players) {
    next.points[player.id] = (next.points[player.id] ?? 0) + (awarded[player.id] ?? 0);
  }

  const result: HausrallyeRoundResult = {
    stationId: station.id,
    stationName: station.name,
    room: station.name,
    correctValues,
    correctLabels: correctValues.map((value) => answerLabel(station, value)),
    submitted: next.answers.length,
    points: awarded,
    fastestId: fastest?.playerId ?? null,
  };

  next.lastResult = result;
  next.phase = "aufloesung";
  next.phaseAt = now;
  next.nextAt = now + HAUSRALLYE_RESULT_MS;
  log(
    next,
    now,
    correctValues.length > 0
      ? `Hausmehrheit: ${result.correctLabels.join(" / ")}.`
      : "Keine Antwort – die Station bleibt ohne Mehrheit.",
  );
  return next;
}

/** Zeit- oder Gastgeber-Übergang; mehrfach aufgerufen bleibt er stabil. */
export function advanceHausrallye(room: HausrallyeRoom, now: number): HausrallyeRoom {
  if (room.nextAt === null || now < room.nextAt) return room;
  if (room.phase === "station") return finalizeStation(room, now);
  if (room.phase !== "aufloesung") return room;

  const next = structuredClone(room);
  if (next.stationIndex + 1 >= HAUSRALLYE_ROUNDS) {
    const best = Math.max(0, ...next.players.map((player) => next.points[player.id] ?? 0));
    next.winnerIds =
      best > 0
        ? next.players
            .filter((player) => (next.points[player.id] ?? 0) === best)
            .map((player) => player.id)
        : [];
    next.phase = "ergebnis";
    next.finished = true;
    next.nextAt = null;
    next.phaseAt = now;
    log(next, now, "Endstand – die Hausrallye ist vorbei.");
    return next;
  }

  next.stationIndex += 1;
  startStation(next, now);
  return next;
}

/** Nur für die Gastgeber-Person: die nächste Station beginnt ohne Wartezeit. */
export function skipHausrallye(room: HausrallyeRoom, actorId: string, now: number): HausrallyeRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person darf weiterschalten.");
  if (room.phase === "station") return finalizeStation(room, now);
  if (room.phase === "aufloesung") {
    const forced = structuredClone(room);
    forced.nextAt = now;
    return advanceHausrallye(forced, now);
  }
  return room;
}

export function hausrallyeRanking(room: HausrallyeRoom): HausrallyeRankingRow[] {
  return [...room.players]
    .map((player) => {
      const points = room.points[player.id] ?? 0;
      return {
        playerId: player.id,
        name: player.name,
        guest: player.guest,
        value: points,
        label: `${points} P.`,
      };
    })
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "de"));
}

export function hausrallyeWinnerNames(room: HausrallyeRoom): string[] {
  return room.winnerIds
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
}

export function restartHausrallye(
  room: HausrallyeRoom,
  actorId: string,
  now: number,
  random: () => number = Math.random,
): HausrallyeRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet noch einmal.");
  const next = structuredClone(room);
  next.phase = "lobby";
  next.finished = false;
  next.winnerIds = [];
  return startHausrallye(
    next,
    actorId,
    now,
    { seconds: Math.round(next.durationMs / 1000), mode: next.guestMode },
    random,
  );
}
