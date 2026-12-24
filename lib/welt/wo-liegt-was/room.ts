import type { WoLiegtWasRoom } from "../../games/types";
import {
  ALL_PLACES,
  type LatLon,
  type Place,
  goldRadiusKm,
  haversineKm,
  pickPlaces,
} from "./logic";

export const PIN_QUESTION_MS = 25_000;
export const PIN_REVEAL_MS = 5_000;
export const PIN_PLACES = 2;
export const PIN_START_COINS = 0;

export interface PublicPinRow {
  playerId: string;
  name: string;
  pin: LatLon;
  distanceKm: number;
  points: number;
  gold: boolean;
  goldPaid: boolean;
}

export interface PublicPinAnswer {
  place: Place;
  rows: PublicPinRow[];
  goldNames: string[];
}

export interface PublicPinState {
  index: number;
  total: number;
  phase: "frage" | "aufloesung" | "ergebnis";
  endsAt: number | null;
  revealEndsAt: number | null;
  ownPin: LatLon | null;
  submitted: boolean;
  submittedCount: number;
  totalPlayers: number;
  ownScore: number | null;
  canAdvance: boolean;
  /** Nur am TV und erst nach der Auflösung gesetzt. */
  answer?: PublicPinAnswer | null;
  /** Nur am TV: Fragebild vor der Auflösung. */
  questionImage?: string;
  altText?: string;
  zoomStart?: number;
  zoomMax?: number;
}

export interface PinRoundResult {
  place: Place;
  rows: {
    playerId: string;
    name: string;
    pin: LatLon;
    distanceKm: number;
    points: number;
    gold: boolean;
    goldPaid: boolean;
  }[];
  goldNames: string[];
}

function pointsFor(rows: { distanceKm: number; points: number }[]): void {
  const sorted = [...rows].sort((a, b) => a.distanceKm - b.distanceKm);
  const slots = [8, 5, 3, 2];
  let index = 0;
  while (index < sorted.length) {
    let end = index;
    while (
      end + 1 < sorted.length &&
      Math.abs(sorted[end + 1].distanceKm - sorted[index].distanceKm) < 1e-9
    ) {
      end += 1;
    }
    const share = slots.slice(index, end + 1).reduce((sum, value) => sum + value, 0);
    const points = Math.round((share / (end - index + 1)) * 10) / 10;
    for (let cursor = index; cursor <= end; cursor += 1) sorted[cursor].points = points;
    index = end + 1;
  }
}

export function initialPinRoom(
  base: Pick<WoLiegtWasRoom, "code" | "hostId" | "players">,
  now: number,
  random: () => number = Math.random,
): WoLiegtWasRoom {
  const hasLocalPlayer = base.players.some((player) => !player.guest);
  return {
    code: base.code,
    game: "woliegtwas",
    hostId: base.hostId,
    players: base.players,
    phase: "lobby",
    round: 1,
    totalRounds: PIN_PLACES,
    createdAt: now,
    updatedAt: now,
    phaseAt: now,
    nextAt: null,
    finished: false,
    log: [{ at: now, text: "Wo liegt was? – Raum eröffnet." }],
    places: pickPlaces(ALL_PLACES, PIN_PLACES, { hasLocalPlayer, random }),
    index: 0,
    endsAt: 0,
    revealEndsAt: null,
    pins: {},
    submitted: {},
    scores: {},
    roundPoints: {},
    coins: {},
    goldPaid: {},
    lastResult: null,
  };
}

/** Startet die Partie; der Server setzt die erste Frist. */
export function startPinRoom(
  room: WoLiegtWasRoom,
  actorId: string,
  now: number,
  random: () => number = Math.random,
): WoLiegtWasRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet die Runde.");
  if (room.phase !== "lobby") throw new Error("Die Runde läuft bereits.");
  if (room.players.length < 2) throw new Error("Wo liegt was? braucht mindestens zwei Personen.");
  const next = structuredClone(room);
  next.phase = "frage";
  next.phaseAt = now;
  next.round = 1;
  next.totalRounds = PIN_PLACES;
  next.index = 0;
  next.endsAt = now + PIN_QUESTION_MS;
  next.nextAt = next.endsAt;
  next.revealEndsAt = null;
  next.pins = {};
  next.submitted = {};
  next.roundPoints = {};
  next.scores = Object.fromEntries(next.players.map((player) => [player.id, 0]));
  next.coins = Object.fromEntries(next.players.map((player) => [player.id, PIN_START_COINS]));
  next.goldPaid = Object.fromEntries(next.players.map((player) => [player.id, false]));
  next.lastResult = null;
  next.finished = false;
  next.log = [...next.log, { at: now, text: "Los: Die erste Fahne wartet." }].slice(-8);
  return next;
}

function placeAt(room: WoLiegtWasRoom): Place {
  return room.places[room.index];
}

/** Eine Person setzt genau eine Fahne; die Koordinate kommt vom Client. */
export function setPinRoom(
  room: WoLiegtWasRoom,
  playerId: string,
  pin: LatLon,
  now: number,
): WoLiegtWasRoom {
  if (room.phase !== "frage") throw new Error("Gerade läuft keine Frage.");
  if (!room.players.some((player) => player.id === playerId)) {
    throw new Error("Du bist nicht in dieser Runde.");
  }
  if (now >= room.endsAt) throw new Error("Die Zeit ist vorbei.");
  if (room.submitted[playerId]) throw new Error("Deine Fahne ist schon gesetzt.");
  if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lon)) throw new Error("Ungültige Fahne.");
  if (pin.lat < -90 || pin.lat > 90 || pin.lon < -180 || pin.lon > 180) {
    throw new Error("Ungültige Fahne.");
  }
  const next = structuredClone(room);
  next.pins[playerId] = { lat: pin.lat, lon: pin.lon };
  next.submitted[playerId] = true;
  next.updatedAt = now;
  return next;
}

/** Wertet die aktuelle Frage aus und startet die serverseitige 5-Sekunden-Auflösung. */
export function revealPinRound(room: WoLiegtWasRoom, now: number): WoLiegtWasRoom {
  if (room.phase !== "frage") return room;
  const place = placeAt(room);
  const rows = room.players
    .filter((player) => room.submitted[player.id])
    .map((player) => {
      const pin = room.pins[player.id];
      return {
        playerId: player.id,
        name: player.name,
        pin,
        distanceKm: haversineKm(pin, place),
        points: 0,
        gold: false,
        goldPaid: false,
      };
    });
  pointsFor(rows);
  const radius = goldRadiusKm(place.bucket);
  const next = structuredClone(room);
  const goldNames: string[] = [];
  next.roundPoints = {};
  for (const row of rows) {
    row.gold = row.distanceKm <= radius;
    if (row.gold && !next.goldPaid[row.playerId]) {
      next.goldPaid[row.playerId] = true;
      next.coins[row.playerId] = (next.coins[row.playerId] ?? 0) + 2;
      row.goldPaid = true;
      goldNames.push(row.name);
    }
    next.scores[row.playerId] = (next.scores[row.playerId] ?? 0) + row.points;
    next.roundPoints[row.playerId] = row.points;
  }
  next.phase = "aufloesung";
  next.phaseAt = now;
  next.revealEndsAt = now + PIN_REVEAL_MS;
  next.nextAt = next.revealEndsAt;
  next.lastResult = { place, rows, goldNames };
  next.updatedAt = now;
  next.log = [
    ...next.log,
    { at: now, text: `Ort aufgelöst.${goldNames.length ? ` Goldring: ${goldNames.join(", ")}.` : ""}` },
  ].slice(-8);
  return next;
}

/** Zeitübergang: nur der Server darf aus der Frage die Auflösung machen. */
export function advancePinRoom(room: WoLiegtWasRoom, now: number): WoLiegtWasRoom {
  if (room.phase === "frage" && now >= room.endsAt) return revealPinRound(room, now);
  if (room.phase === "aufloesung" && room.nextAt !== null && now >= room.nextAt) {
    const next = structuredClone(room);
    next.nextAt = null;
    next.updatedAt = now;
    return next;
  }
  return room;
}

/** Nur der Host; frühestens fünf Sekunden nach der Auflösung. */
export function nextPinPlace(
  room: WoLiegtWasRoom,
  actorId: string,
  now: number,
): WoLiegtWasRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person schaltet weiter.");
  if (room.phase !== "aufloesung") throw new Error("Die Auflösung läuft noch.");
  if (room.revealEndsAt !== null && now < room.revealEndsAt) {
    throw new Error("Die Auflösung ist noch nicht vorbei.");
  }
  const next = structuredClone(room);
  if (next.index + 1 >= next.places.length) {
    next.phase = "ergebnis";
    next.finished = true;
    next.nextAt = null;
    next.revealEndsAt = null;
    next.updatedAt = now;
    next.log = [...next.log, { at: now, text: "Durchgang vorbei." }].slice(-8);
    return next;
  }
  next.index += 1;
  next.round = next.index + 1;
  next.phase = "frage";
  next.phaseAt = now;
  next.endsAt = now + PIN_QUESTION_MS;
  next.nextAt = next.endsAt;
  next.revealEndsAt = null;
  next.pins = {};
  next.submitted = {};
  next.roundPoints = {};
  next.lastResult = null;
  next.updatedAt = now;
  next.log = [...next.log, { at: now, text: `Frage ${next.round} von ${next.totalRounds}.` }].slice(-8);
  return next;
}

export function restartPinRoom(room: WoLiegtWasRoom, actorId: string, now: number): WoLiegtWasRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet eine neue Runde.");
  if (room.phase !== "ergebnis") throw new Error("Die Runde läuft noch.");
  const next = startPinRoom(
    {
      ...room,
      phase: "lobby",
      finished: false,
    },
    actorId,
    now,
  );
  return next;
}

export function pinScoreRows(room: WoLiegtWasRoom): { playerId: string; name: string; points: number }[] {
  return [...room.players]
    .map((player) => ({
      playerId: player.id,
      name: player.name,
      points: room.scores[player.id] ?? 0,
    }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, "de"));
}
