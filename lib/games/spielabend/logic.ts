/**
 * Spielabend: eine feste Folge aus fünf Minispielen und der Hausrallye.
 *
 * Jede Disziplin bringt 2 Punkte für Platz 1 und 1 Punkt für Platz 2; bei
 * Gleichstand teilen sich alle den Platz. Nach jeder Disziplin folgt ein
 * Zwischenstand, am Ende das Podest. Punkte entstehen ausschließlich hier aus
 * den Ergebnissen des Servers – Clients schicken nur Eingaben.
 */
import type {
  SpielabendDiscipline,
  SpielabendDisziplinErgebnis,
  SpielabendPodestRow,
  SpielabendRoom,
  RallyeRoom,
} from "../types";
import {
  MINIGAME_ANNOUNCE_MS,
  MINIGAME_RESULT_MS,
  applyMinigameInput,
  beginMinigame,
  evaluateMinigame,
  minigameTitle,
  pointsForResult,
  pointsForValues,
  type MinigameInput,
} from "../rallye/minigames/framework";
import {
  RALLYE_MAX_PLAYERS,
  advanceRallye,
  rallyeMinigameInput,
  rallyeRanking,
  rollRallye,
  startRallye,
} from "../rallye/logic";

export const SPIELABEND_DISCIPLINES: readonly SpielabendDiscipline[] = [
  "zeiger",
  "schaetzung",
  "farbfolge",
  "schnelltippen",
  "wippe",
  "rallye",
];

export const SPIELABEND_MIN_PLAYERS = 2;
export const SPIELABEND_MAX_PLAYERS = RALLYE_MAX_PLAYERS;
export const SPIELABEND_RALLYE_ROUNDS = 4;
export const SPIELABEND_ZWISCHENSTAND_MS = 6_000;

export function spielabendDisziplinTitel(id: SpielabendDiscipline): string {
  if (id === "rallye") return "Hausrallye";
  return minigameTitle(id);
}

export function spielabendDisziplin(room: SpielabendRoom): SpielabendDiscipline {
  return SPIELABEND_DISCIPLINES[Math.min(room.index, SPIELABEND_DISCIPLINES.length - 1)];
}

/** Die Hausrallye als eingebettete Runde: gleiche Regeln, feste Rundenzahl. */
function rallyeFuerAbend(room: SpielabendRoom, now: number): RallyeRoom {
  const base: RallyeRoom = {
    code: room.code,
    game: "rallye",
    hostId: room.hostId,
    players: room.players.map((player) => ({ ...player })),
    phase: "lobby",
    round: 1,
    totalRounds: SPIELABEND_RALLYE_ROUNDS,
    createdAt: now,
    updatedAt: now,
    phaseAt: now,
    nextAt: null,
    finished: false,
    log: [{ at: now, text: "Hausrallye als letzte Disziplin." }],
    positions: {},
    points: {},
    turnIndex: 0,
    roundsPlayed: 1,
    lastRoll: null,
    lastMove: null,
    lastEvent: "Los geht's – die erste Person würfelt.",
    winnerId: null,
    minigame: null,
    minigameResult: null,
    minigameIndex: 0,
  };
  return startRallye(base, room.hostId, now, SPIELABEND_RALLYE_ROUNDS);
}

function beginDiscipline(room: SpielabendRoom, now: number): void {
  const id = spielabendDisziplin(room);
  room.round = room.index + 1;
  room.minigame = null;
  room.minigameResult = null;

  if (id === "rallye") {
    room.rallye = rallyeFuerAbend(room, now);
    room.phase = room.rallye.phase;
    room.phaseAt = now;
    room.nextAt = room.rallye.nextAt;
    room.updatedAt = now;
    room.log = [...room.log.slice(-5), { at: now, text: "Letzte Disziplin: Hausrallye." }];
    return;
  }

  const startAt = now + MINIGAME_ANNOUNCE_MS;
  room.minigame = beginMinigame(id, room.players, Math.random, startAt);
  room.phase = "minispiel_ankuendigung";
  room.phaseAt = now;
  room.nextAt = startAt;
  room.updatedAt = now;
  room.log = [
    ...room.log.slice(-5),
    { at: now, text: `Disziplin ${room.index + 1}: ${minigameTitle(id)}.` },
  ];
}

export function startSpielabend(
  room: SpielabendRoom,
  actorId: string,
  now: number,
): SpielabendRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet den Spielabend.");
  if (room.phase !== "lobby") throw new Error("Der Spielabend läuft bereits.");
  if (room.players.length < SPIELABEND_MIN_PLAYERS) {
    throw new Error("Für den Spielabend braucht es mindestens zwei Spieler.");
  }
  if (room.players.length > SPIELABEND_MAX_PLAYERS) {
    throw new Error("Der Spielabend spielt mit höchstens vier Personen.");
  }

  const next = structuredClone(room);
  next.scores = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.index = 0;
  next.podium = null;
  next.lastResult = null;
  next.rallye = null;
  next.finished = false;
  next.round = 1;
  next.log = [...next.log.slice(-5), { at: now, text: "Spielabend gestartet: sechs Disziplinen." }];
  beginDiscipline(next, now);
  return next;
}

export function restartSpielabend(
  room: SpielabendRoom,
  actorId: string,
  now: number,
): SpielabendRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet noch einmal.");
  const next = structuredClone(room);
  next.scores = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.index = 0;
  next.podium = null;
  next.lastResult = null;
  next.rallye = null;
  next.finished = false;
  next.round = 1;
  next.log = [...next.log.slice(-5), { at: now, text: "Neuer Spielabend." }];
  beginDiscipline(next, now);
  return next;
}

function addPoints(room: SpielabendRoom, punkte: Record<string, number>): void {
  for (const [playerId, value] of Object.entries(punkte)) {
    room.scores[playerId] = (room.scores[playerId] ?? 0) + value;
  }
}

function ergebnisAus(
  id: SpielabendDiscipline,
  title: string,
  rows: { playerId: string; name: string; label: string }[],
  punkte: Record<string, number>,
): SpielabendDisziplinErgebnis {
  return { id, title, rows, punkte };
}

/** Punkte und Zwischenstand nach der Hausrallye. */
function schliesseRallyeAb(room: SpielabendRoom, now: number): void {
  const ranked = rallyeRanking(room.rallye!);
  const punkte = pointsForValues(
    ranked.map((row) => ({ playerId: row.playerId, value: row.value })),
  );
  room.lastResult = ergebnisAus(
    "rallye",
    "Hausrallye",
    ranked.map((row) => ({ playerId: row.playerId, name: row.name, label: row.label })),
    punkte,
  );
  addPoints(room, punkte);
  room.rallye = null;
  room.minigame = null;
  room.minigameResult = null;
  room.phase = "zwischenstand";
  room.phaseAt = now;
  room.nextAt = now + SPIELABEND_ZWISCHENSTAND_MS;
  room.updatedAt = now;
  room.log = [...room.log.slice(-5), { at: now, text: "Hausrallye gewertet." }];
}

function syncRallye(room: SpielabendRoom, now: number): void {
  const rallye = room.rallye;
  if (!rallye) return;
  if (rallye.finished) {
    schliesseRallyeAb(room, now);
    return;
  }
  room.phase = rallye.phase;
  room.phaseAt = now;
  room.nextAt = rallye.nextAt;
  room.updatedAt = now;
}

export function advanceSpielabend(room: SpielabendRoom, now: number): SpielabendRoom {
  if (room.finished) return room;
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
    const punkte = pointsForResult(result);
    addPoints(next, punkte);
    next.minigameResult = result;
    next.lastResult = ergebnisAus(
      result.id,
      result.title,
      result.rows.map((row) => ({ playerId: row.playerId, name: row.name, label: row.label })),
      punkte,
    );
    next.phase = "minispiel_ergebnis";
    next.phaseAt = now;
    next.nextAt = now + MINIGAME_RESULT_MS;
    next.updatedAt = now;
    next.log = [
      ...next.log.slice(-5),
      { at: now, text: `${result.title}: ${result.rows[0]?.name ?? "niemand"} gewinnt.` },
    ];
    return next;
  }

  if (next.phase === "minispiel_ergebnis") {
    next.phase = "zwischenstand";
    next.phaseAt = now;
    next.nextAt = now + SPIELABEND_ZWISCHENSTAND_MS;
    next.updatedAt = now;
    return next;
  }

  if (next.phase === "zwischenstand") {
    if (next.index + 1 >= SPIELABEND_DISCIPLINES.length) {
      next.podium = spielabendPodium(next);
      next.phase = "ergebnis";
      next.finished = true;
      next.nextAt = null;
      next.phaseAt = now;
      next.updatedAt = now;
      next.log = [
        ...next.log.slice(-5),
        {
          at: now,
          text: `Podest: ${next.podium[0]?.name ?? "niemand"} gewinnt den Spielabend.`,
        },
      ];
      return next;
    }
    next.index += 1;
    beginDiscipline(next, now);
    return next;
  }

  if (next.rallye) {
    const advanced = advanceRallye(next.rallye, now);
    if (advanced !== next.rallye) next.rallye = advanced;
    syncRallye(next, now);
    return next;
  }

  return room;
}

/** Eingaben zu laufenden Minispielen (auch innerhalb der Hausrallye). */
export function spielabendEingabe(
  room: SpielabendRoom,
  playerId: string,
  input: MinigameInput,
  now: number,
): SpielabendRoom {
  if (room.finished) throw new Error("Der Spielabend ist vorbei.");
  if (!room.players.some((player) => player.id === playerId)) {
    throw new Error("Nicht in dieser Runde.");
  }

  const next = structuredClone(room);
  if (next.rallye && next.rallye.phase === "minispiel") {
    next.rallye = rallyeMinigameInput(next.rallye, playerId, input, now);
    next.phase = next.rallye.phase;
    next.nextAt = next.rallye.nextAt;
    next.updatedAt = now;
    return next;
  }
  if (next.phase === "minispiel" && next.minigame) {
    next.minigame = applyMinigameInput(next.minigame, playerId, input, now);
    next.updatedAt = now;
    return next;
  }
  throw new Error("Gerade läuft kein Minispiel.");
}

/** Würfeln in der Hausrallye-Disziplin. */
export function spielabendRollen(
  room: SpielabendRoom,
  playerId: string,
  now: number,
  random: () => number = Math.random,
): SpielabendRoom {
  if (room.finished) throw new Error("Der Spielabend ist vorbei.");
  if (spielabendDisziplin(room) !== "rallye" || !room.rallye) {
    throw new Error("Gerade wird nicht gewürfelt.");
  }
  const next = structuredClone(room);
  next.rallye = rollRallye(next.rallye!, playerId, now, random);
  syncRallye(next, now);
  return next;
}

/** Platzierung mit Gleichstand: 1., 1., 3. … */
export function spielabendPodium(room: SpielabendRoom): SpielabendPodestRow[] {
  const sorted = room.players
    .map((player) => ({
      playerId: player.id,
      name: player.name,
      points: room.scores[player.id] ?? 0,
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "de"));

  const rows: SpielabendPodestRow[] = [];
  let place = 0;
  let lastPoints: number | null = null;
  sorted.forEach((row, index) => {
    if (lastPoints === null || row.points !== lastPoints) {
      place = index + 1;
      lastPoints = row.points;
    }
    rows.push({ ...row, place });
  });
  return rows;
}

export function spielabendRanking(room: SpielabendRoom): {
  playerId: string;
  name: string;
  guest: boolean;
  value: number;
  label: string;
}[] {
  return spielabendPodium(room)
    .map((row) => {
      const player = room.players.find((entry) => entry.id === row.playerId);
      return {
        playerId: row.playerId,
        name: row.name,
        guest: player?.guest ?? false,
        value: row.points,
        label: `${row.points} P.`,
      };
    })
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name, "de"));
}
