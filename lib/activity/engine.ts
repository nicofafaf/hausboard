/**
 * Activity – reine Spiellogik, getrennt von `lib/games/engine.ts` und
 * `lib/spielewelt/engine.ts`.
 *
 * Regeln:
 * - Zwei bis vier Teams (Standard: Team Messing, Team Licht).
 * - Ein Zug gehört einem Team und dauert 60 Sekunden. Der Server hält die Zeit.
 * - Zu Beginn des Zuges zieht der Server einen Begriff aus dem gemischten Deck
 *   (jeder Begriff höchstens einmal pro Partie). Die Kategorie steht am TV, der
 *   Begriff nur auf dem Handy der darstellenden Person.
 * - Richtig gibt dem Team einen Punkt und bringt den nächsten Begriff. Weiter
 *   bringt den nächsten Begriff ohne Punkt. Die Zeit läuft weiter.
 * - Nach Ablauf der Zeit endet der Zug: Zwischenergebnis am TV, danach ist das
 *   nächste Team dran. Nach der letzten Runde gewinnt das Team mit mehr Punkten.
 * - Der TV bekommt niemals den Begriff. Auch fremde Handys bekommen ihn nicht.
 */
import {
  ACTIVITY_TERMS,
  activityDeck,
  type ActivityCategory,
  type ActivityTerm,
} from "./pool";

export type ActivityPhase = "lobby" | "spiel" | "zug_ende" | "ergebnis";

export const ACTIVITY_TURN_MS = 60_000;
export const ACTIVITY_BREAK_MS = 12_000;
/** Kurzer Countdown, sobald genug Personen und Teams verbunden sind. */
export const ACTIVITY_AUTOSTART_MS = 3_000;
export const ACTIVITY_TTL_MS = 2 * 60 * 60_000;
export const ACTIVITY_OFFLINE_MS = 12_000;
export const ACTIVITY_MIN_PLAYERS = 2;
export const ACTIVITY_MAX_PLAYERS = 16;
export const ACTIVITY_MAX_TEAMS = 4;
export const ACTIVITY_ROUND_OPTIONS = [1, 2, 3] as const;
export const ACTIVITY_DEFAULT_ROUNDS = 2;
/** Wählbare Zugzeit am TV in Sekunden. */
export const ACTIVITY_TURN_OPTIONS = [30, 60, 90] as const;

export const ACTIVITY_DEFAULT_TEAMS = ["Team Messing", "Team Licht"] as const;
export const ACTIVITY_EXTRA_TEAMS = ["Team Feder", "Team Tinte"] as const;

export interface ActivityTeam {
  id: string;
  name: string;
  score: number;
}

export interface ActivityPlayer {
  id: string;
  name: string;
  guest: boolean;
  teamId: string | null;
  joinedAt: number;
  lastSeenAt: number;
}

export interface ActivityTurnResult {
  round: number;
  turnIndex: number;
  teamId: string;
  teamName: string;
  category: ActivityCategory | null;
  points: number;
  terms: number;
}

export interface ActivityCurrentTurn {
  points: number;
  terms: number;
}

export interface ActivityRoom {
  code: string;
  hostId: string;
  teams: ActivityTeam[];
  players: ActivityPlayer[];
  phase: ActivityPhase;
  /** 1-basierte Runde (jede Runde = ein Zug je Team). */
  round: number;
  totalRounds: number;
  /** 0-basierter Zug innerhalb der ganzen Partie. */
  turnIndex: number;
  totalTurns: number;
  teamId: string | null;
  /** Geheimer Begriff – nur für die darstellende Person, nie für TV oder fremde Handys. */
  term: ActivityTerm | null;
  presenterId: string | null;
  deck: ActivityTerm[];
  deckIndex: number;
  turnStartedAt: number | null;
  turnEndsAt: number | null;
  termShownAt: number | null;
  currentTurn: ActivityCurrentTurn | null;
  lastTurn: ActivityTurnResult | null;
  results: ActivityTurnResult[];
  winnerIds: string[];
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  /** Vom TV geschlossen: kein Beitritt mehr, Code verfällt. */
  closed: boolean;
  /** Zugzeit in Millisekunden (Standard 60 s, am TV wählbar). */
  turnMs: number;
  createdAt: number;
  updatedAt: number;
}

export interface NewActivityPlayer {
  id: string;
  name: string;
  guest: boolean;
}

function clampPlayerName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  return (clean || "Gast").slice(0, 20);
}

function clampTeamName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 24);
}

function makeTeam(index: number, name: string): ActivityTeam {
  return { id: `t${index + 1}`, name, score: 0 };
}

/** Kleinstes Team (bei Gleichstand das erste) – dorthin tritt ein Handy automatisch bei. */
function smallestTeamId(room: ActivityRoom): string | null {
  let best: ActivityTeam | null = null;
  let bestCount = Number.POSITIVE_INFINITY;
  for (const team of room.teams) {
    const count = room.players.filter((player) => player.teamId === team.id).length;
    if (count < bestCount) {
      best = team;
      bestCount = count;
    }
  }
  return best?.id ?? null;
}

export function activityCanStart(room: ActivityRoom): boolean {
  if (room.phase !== "lobby") return false;
  if (room.players.length < ACTIVITY_MIN_PLAYERS) return false;
  if (room.teams.length < 2) return false;
  if (!room.players.every((player) => player.teamId && room.teams.some((t) => t.id === player.teamId))) {
    return false;
  }
  return room.teams.every((team) => room.players.some((player) => player.teamId === team.id));
}

export function createActivityRoom(
  host: NewActivityPlayer,
  code: string,
  now: number = Date.now(),
): ActivityRoom {
  const teams = ACTIVITY_DEFAULT_TEAMS.map((name, index) => makeTeam(index, name));
  return {
    code,
    hostId: host.id,
    teams,
    players: [
      {
        id: host.id,
        name: clampPlayerName(host.name),
        guest: host.guest,
        teamId: teams[0]!.id,
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
    phase: "lobby",
    round: 0,
    totalRounds: ACTIVITY_DEFAULT_ROUNDS,
    turnIndex: 0,
    totalTurns: teams.length * ACTIVITY_DEFAULT_ROUNDS,
    teamId: null,
    term: null,
    presenterId: null,
    deck: [],
    deckIndex: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    results: [],
    winnerIds: [],
    phaseAt: now,
    nextAt: null,
    finished: false,
    closed: false,
    turnMs: ACTIVITY_TURN_MS,
    createdAt: now,
    updatedAt: now,
  };
}

export function activityPlayer(room: ActivityRoom, playerId: string): ActivityPlayer | undefined {
  return room.players.find((player) => player.id === playerId);
}

/**
 * Beitritt ohne Formular: Wer schon drin ist, bleibt drin (auch nach Neuladen).
 * Neue Handys kommen auch in einer laufenden Runde dazu und landen automatisch
 * im kleinsten Team. Sind genug Personen und beide Teams besetzt, beginnt der
 * kurze Countdown für den selbsttätigen Start.
 */
export function joinActivity(
  room: ActivityRoom,
  player: NewActivityPlayer,
  now: number = Date.now(),
): ActivityRoom {
  const existing = activityPlayer(room, player.id);
  if (existing) {
    return touchActivity(room, player.id, now);
  }
  if (room.closed) throw new Error("Die Lobby ist geschlossen.");
  if (room.phase === "ergebnis" || room.finished) throw new Error("Die Partie ist beendet.");
  if (room.players.length >= ACTIVITY_MAX_PLAYERS) throw new Error("Die Runde ist voll.");
  const joined: ActivityRoom = {
    ...room,
    players: [
      ...room.players,
      {
        id: player.id,
        name: clampPlayerName(player.name),
        guest: player.guest,
        teamId: smallestTeamId(room),
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
    updatedAt: now,
  };
  if (joined.phase === "lobby" && activityCanStart(joined) && joined.nextAt === null) {
    return { ...joined, nextAt: now + ACTIVITY_AUTOSTART_MS };
  }
  return joined;
}

export function touchActivity(room: ActivityRoom, playerId: string, now: number): ActivityRoom {
  if (!activityPlayer(room, playerId)) return room;
  return {
    ...room,
    players: room.players.map((player) =>
      player.id === playerId ? { ...player, lastSeenAt: now } : player,
    ),
  };
}

export function setActivityTeam(
  room: ActivityRoom,
  playerId: string,
  teamId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (room.phase !== "lobby") throw new Error("Das Team lässt sich nur in der Lobby wechseln.");
  if (!activityPlayer(room, playerId)) throw new Error("Du bist nicht in dieser Runde.");
  if (!room.teams.some((team) => team.id === teamId)) throw new Error("Das Team gibt es nicht.");
  return {
    ...room,
    players: room.players.map((player) =>
      player.id === playerId ? { ...player, teamId, lastSeenAt: now } : player,
    ),
    updatedAt: now,
  };
}

export function renameActivityTeam(
  room: ActivityRoom,
  actorId: string,
  teamId: string,
  name: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person ändert die Teams.");
  if (room.phase !== "lobby") throw new Error("Teamnamen lassen sich nur in der Lobby ändern.");
  const clean = clampTeamName(name);
  if (!clean) throw new Error("Der Teamname fehlt.");
  if (!room.teams.some((team) => team.id === teamId)) throw new Error("Das Team gibt es nicht.");
  return {
    ...room,
    teams: room.teams.map((team) => (team.id === teamId ? { ...team, name: clean } : team)),
    updatedAt: now,
  };
}

export function addActivityTeam(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person fügt Teams hinzu.");
  if (room.phase !== "lobby") throw new Error("Teams lassen sich nur in der Lobby hinzufügen.");
  if (room.teams.length >= ACTIVITY_MAX_TEAMS) throw new Error("Mehr als vier Teams gehen nicht.");
  const index = room.teams.length;
  const name = ACTIVITY_EXTRA_TEAMS[index] ?? `Team ${index + 1}`;
  const teams = [...room.teams, makeTeam(index, name)];
  return {
    ...room,
    teams,
    totalTurns: teams.length * room.totalRounds,
    updatedAt: now,
  };
}

/** Zugzeit am TV wählen – nur die Gastgeber-Person, nur in der Lobby. */
export function setActivityTurnMs(
  room: ActivityRoom,
  actorId: string,
  seconds: number,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person wählt die Zugzeit.");
  if (room.phase !== "lobby") throw new Error("Die Zugzeit lässt sich nur in der Lobby wählen.");
  if (!(ACTIVITY_TURN_OPTIONS as readonly number[]).includes(seconds)) {
    throw new Error("30, 60 oder 90 Sekunden sind möglich.");
  }
  return { ...room, turnMs: seconds * 1000, updatedAt: now };
}

/**
 * Ein Gerät trennen: die Person verlässt die Runde, ihr Platz wird frei.
 * Zeigte sie gerade, übernimmt niemand – das nächste Handy des Teams zieht.
 */
export function removeActivityPlayer(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (!activityPlayer(room, playerId)) return room;
  const players = room.players.filter((player) => player.id !== playerId);
  const next: ActivityRoom = {
    ...room,
    players,
    presenterId: room.presenterId === playerId ? null : room.presenterId,
    updatedAt: now,
  };
  if (next.phase === "lobby" && next.nextAt !== null && !activityCanStart(next)) {
    return { ...next, nextAt: null };
  }
  return next;
}

/** Der TV beendet die Partie vorzeitig: Endstand statt Weiterlaufen. */
export function endActivityGame(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person beendet die Partie.");
  if (room.phase === "ergebnis" || room.closed) return room;
  const top = Math.max(0, ...room.teams.map((entry) => entry.score));
  const winnerIds = top > 0 ? room.teams.filter((entry) => entry.score === top).map((entry) => entry.id) : [];
  return {
    ...room,
    phase: "ergebnis",
    finished: true,
    term: null,
    presenterId: null,
    currentTurn: null,
    turnEndsAt: null,
    turnStartedAt: null,
    termShownAt: null,
    nextAt: null,
    winnerIds,
    phaseAt: now,
    updatedAt: now,
  };
}

export function setActivityRounds(
  room: ActivityRoom,
  actorId: string,
  rounds: number,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person wählt die Runden.");
  if (room.phase !== "lobby") throw new Error("Runden lassen sich nur in der Lobby wählen.");
  if (!(ACTIVITY_ROUND_OPTIONS as readonly number[]).includes(rounds)) {
    throw new Error("Ein bis drei Runden sind möglich.");
  }
  return {
    ...room,
    totalRounds: rounds,
    totalTurns: room.teams.length * rounds,
    updatedAt: now,
  };
}

/** Nächsten Begriff aufdecken – intern; jeder Begriff kommt nur einmal vor. */
function startTurn(room: ActivityRoom, now: number): ActivityRoom {
  const teamId = room.teamId;
  const term = room.deck[room.deckIndex] ?? null;
  if (!term) {
    // Deck leer (praktisch unmöglich): Zug sofort beenden, statt zu hängen.
    return endTurn({ ...room, phase: "spiel", term: null }, now);
  }
  return {
    ...room,
    phase: "spiel",
    teamId,
    term,
    deckIndex: room.deckIndex + 1,
    presenterId: null,
    phaseAt: now,
    nextAt: null,
    turnStartedAt: now,
    termShownAt: now,
    turnEndsAt: now + room.turnMs,
    currentTurn: { points: 0, terms: 0 },
    updatedAt: now,
  };
}

/** Startet die Partie: Deck mischen, Punkte auf null, Team 1 beginnt. */
function beginActivity(
  room: ActivityRoom,
  now: number,
  random: () => number,
  terms: readonly ActivityTerm[],
): ActivityRoom {
  const totalTurns = room.teams.length * room.totalRounds;
  const firstTeam = room.teams[0]!;
  const prepared: ActivityRoom = {
    ...room,
    teams: room.teams.map((team) => ({ ...team, score: 0 })),
    phase: "spiel",
    round: 1,
    turnIndex: 0,
    totalTurns,
    teamId: firstTeam.id,
    term: null,
    presenterId: null,
    deck: activityDeck(terms, random),
    deckIndex: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    results: [],
    winnerIds: [],
    finished: false,
    closed: false,
    nextAt: null,
  };
  return startTurn(prepared, now);
}

export function startActivity(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet die Partie.");
  if (room.phase !== "lobby") throw new Error("Die Partie läuft schon.");
  if (!activityCanStart(room)) {
    throw new Error("Beide Teams brauchen mindestens eine Person.");
  }
  return beginActivity(room, now, random, terms);
}

/** Startet von selbst, sobald Countdown und Bedingungen stimmen – ohne Tippen. */
export function autoStartActivity(
  room: ActivityRoom,
  now: number = Date.now(),
  random: () => number = Math.random,
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityRoom {
  if (room.phase !== "lobby" || !activityCanStart(room)) return room;
  return beginActivity(room, now, random, terms);
}

function endTurn(room: ActivityRoom, now: number): ActivityRoom {
  if (room.phase !== "spiel") return room;
  const team = room.teams.find((entry) => entry.id === room.teamId);
  const result: ActivityTurnResult = {
    round: room.round,
    turnIndex: room.turnIndex,
    teamId: room.teamId ?? "",
    teamName: team?.name ?? "Team",
    category: room.term?.category ?? room.lastTurn?.category ?? null,
    points: room.currentTurn?.points ?? 0,
    terms: room.currentTurn?.terms ?? 0,
  };
  const results = [...room.results, result];
  const cleared: ActivityRoom = {
    ...room,
    term: null,
    presenterId: null,
    currentTurn: null,
    turnEndsAt: null,
    turnStartedAt: null,
    termShownAt: null,
    lastTurn: result,
    results,
    phaseAt: now,
    updatedAt: now,
  };
  if (room.turnIndex + 1 >= room.totalTurns) {
    const top = Math.max(0, ...room.teams.map((entry) => entry.score));
    const winnerIds = top > 0 ? room.teams.filter((entry) => entry.score === top).map((entry) => entry.id) : [];
    return {
      ...cleared,
      phase: "ergebnis",
      finished: true,
      winnerIds,
      nextAt: null,
    };
  }
  return {
    ...cleared,
    phase: "zug_ende",
    nextAt: now + ACTIVITY_BREAK_MS,
  };
}

function beginNextTurn(room: ActivityRoom, now: number): ActivityRoom {
  const teamCount = room.teams.length;
  const turnIndex = room.turnIndex + 1;
  if (turnIndex >= room.totalTurns) return endTurn(room, now);
  const round = Math.floor(turnIndex / teamCount) + 1;
  const teamId = room.teams[turnIndex % teamCount]!.id;
  return startTurn(
    {
      ...room,
      phase: "spiel",
      turnIndex,
      round,
      teamId,
      term: null,
      presenterId: null,
      currentTurn: null,
      nextAt: null,
    },
    now,
  );
}

/** Zeitgesteuerte Übergänge: Countdown in der Lobby, Zuguhr, Zwischenstand. */
export function advanceActivity(room: ActivityRoom, now: number = Date.now()): ActivityRoom {
  if (room.phase === "lobby") {
    if (!activityCanStart(room)) {
      return room.nextAt === null ? room : { ...room, nextAt: null, updatedAt: now };
    }
    if (room.nextAt === null) {
      return { ...room, nextAt: now + ACTIVITY_AUTOSTART_MS, updatedAt: now };
    }
    if (now >= room.nextAt) return autoStartActivity(room, now);
    return room;
  }
  if (room.phase === "spiel" && room.turnEndsAt !== null && now >= room.turnEndsAt) {
    return endTurn(room, now);
  }
  if (room.phase === "zug_ende" && room.nextAt !== null && now >= room.nextAt) {
    return beginNextTurn(room, now);
  }
  return room;
}

/** Gastgeber überspringt die Pause im Zwischenstand. */
export function nextActivityTurn(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person geht weiter.");
  if (room.phase !== "zug_ende") throw new Error("Gerade läuft ein Zug.");
  return beginNextTurn(room, now);
}

/**
 * Die darstellende Person fordert den Begriff an. Ist noch niemand aus dem
 * aktiven Team dran, wird sie es. Ein anderes Mitglied desselben Teams kann
 * mit `force` übernehmen; fremde Teams nie.
 */
export function claimActivityPresenter(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
  force = false,
): ActivityRoom {
  if (room.phase !== "spiel" || !room.term) throw new Error("Gerade läuft kein Zug.");
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  if (player.teamId !== room.teamId) throw new Error("Ein anderes Team ist dran.");
  if (room.presenterId && room.presenterId !== playerId && !force) {
    throw new Error("Jemand aus deinem Team zeigt schon.");
  }
  return touchActivity(
    {
      ...room,
      presenterId: playerId,
      updatedAt: now,
    },
    playerId,
    now,
  );
}

/**
 * Richtig oder Weiter – nur die darstellende Person, nur in ihrem Zug, nur vor
 * Ablauf der Zeit. Danach liegt sofort der nächste Begriff bereit.
 */
export function answerActivity(
  room: ActivityRoom,
  playerId: string,
  outcome: "richtig" | "weiter",
  now: number = Date.now(),
  termId?: string,
): ActivityRoom {
  if (room.phase !== "spiel" || !room.term || !room.teamId) throw new Error("Gerade läuft kein Zug.");
  if (room.presenterId !== playerId) throw new Error("Nur die darstellende Person tippt.");
  if (termId !== undefined && termId !== room.term.id) throw new Error("Der Begriff hat gewechselt.");
  if (room.turnEndsAt !== null && now >= room.turnEndsAt) throw new Error("Die Zeit ist vorbei.");
  const turn = room.currentTurn ?? { points: 0, terms: 0 };
  const points = turn.points + (outcome === "richtig" ? 1 : 0);
  const currentTurn: ActivityCurrentTurn = { points, terms: turn.terms + 1 };
  const withScore: ActivityRoom = {
    ...room,
    teams:
      outcome === "richtig"
        ? room.teams.map((team) =>
            team.id === room.teamId ? { ...team, score: team.score + 1 } : team,
          )
        : room.teams,
    currentTurn,
    updatedAt: now,
  };
  const nextTerm = room.deck[room.deckIndex] ?? null;
  if (!nextTerm) return endTurn({ ...withScore, phase: "spiel" }, now);
  return {
    ...withScore,
    term: nextTerm,
    deckIndex: room.deckIndex + 1,
    termShownAt: now,
  };
}

/** Neue Partie nach dem Ergebnis: dieselben Teams und Personen, Punkte auf null. */
export function resetActivity(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet eine neue Partie.");
  if (room.phase !== "ergebnis") throw new Error("Die Partie läuft noch.");
  return {
    ...room,
    teams: room.teams.map((team) => ({ ...team, score: 0 })),
    phase: "lobby",
    round: 0,
    turnIndex: 0,
    totalTurns: room.teams.length * room.totalRounds,
    teamId: null,
    term: null,
    presenterId: null,
    deck: [],
    deckIndex: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    results: [],
    winnerIds: [],
    finished: false,
    closed: false,
    phaseAt: now,
    nextAt: null,
    updatedAt: now,
  };
}

export function isActivityExpired(room: ActivityRoom, now: number = Date.now()): boolean {
  return now - room.updatedAt > ACTIVITY_TTL_MS;
}

/** Nächster Zeitpunkt, zu dem der Server von selbst weiterschalten muss. */
export function activityDueAt(room: ActivityRoom): number | null {
  if (room.closed || room.finished) return null;
  if (room.phase === "lobby") return activityCanStart(room) ? room.nextAt : null;
  if (room.phase === "spiel") return room.turnEndsAt;
  if (room.phase === "zug_ende") return room.nextAt;
  return null;
}

export interface PublicActivityTeam {
  id: string;
  name: string;
  score: number;
}

export interface PublicActivityPlayer {
  id: string;
  name: string;
  teamId: string | null;
  online: boolean;
}

export interface PublicActivityState {
  code: string;
  phase: ActivityPhase;
  round: number;
  totalRounds: number;
  turnIndex: number;
  totalTurns: number;
  now: number;
  hostId: string;
  /** Aktives Team im Zug; im Zwischenstand das Team, das gerade dran war. */
  teamId: string | null;
  /** Team, das im Zwischenstand als Nächstes dran ist. */
  nextTeamId: string | null;
  teams: PublicActivityTeam[];
  players: PublicActivityPlayer[];
  /** Kategorie des laufenden Begriffs – nie der Begriff selbst. */
  category: ActivityCategory | null;
  presenter: { id: string; name: string } | null;
  /** Nur für das Handy der darstellenden Person; am TV und für alle anderen null. */
  term: ActivityTerm | null;
  termShownAt: number | null;
  endsAt: number | null;
  nextAt: number | null;
  currentTurn: { points: number; terms: number } | null;
  lastTurn: ActivityTurnResult | null;
  results: ActivityTurnResult[];
  winnerIds: string[];
  winnerTeamIds: string[];
  tied: boolean;
  canStart: boolean;
  deckRemaining: number;
  turnMs: number;
  closed: boolean;
  me: {
    id: string;
    name: string;
    teamId: string | null;
    isPresenter: boolean;
    inCurrentTeam: boolean;
  } | null;
}

export function publicActivity(
  room: ActivityRoom,
  audience: "tv" | "play",
  now: number = Date.now(),
  meId: string | null = null,
): PublicActivityState {
  const me = audience === "play" && meId ? activityPlayer(room, meId) : undefined;
  const presenterPlayer = room.presenterId ? activityPlayer(room, room.presenterId) : undefined;
  const revealTerm =
    audience === "play" && me !== undefined && room.phase === "spiel" && room.presenterId === me.id;
  const nextTeamId =
    room.phase === "zug_ende" && room.results.length < room.totalTurns
      ? (room.teams[(room.turnIndex + 1) % room.teams.length]?.id ?? null)
      : null;
  const category: ActivityCategory | null =
    room.phase === "spiel" ? (room.term?.category ?? null) : (room.lastTurn?.category ?? null);
  const topScore = Math.max(0, ...room.teams.map((team) => team.score));
  const winnerTeams =
    room.phase === "ergebnis" && topScore > 0
      ? room.teams.filter((team) => team.score === topScore)
      : [];
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    totalRounds: room.totalRounds,
    turnIndex: room.turnIndex,
    totalTurns: room.totalTurns,
    now,
    hostId: room.hostId,
    teamId: room.teamId,
    nextTeamId,
    teams: room.teams.map((team) => ({ id: team.id, name: team.name, score: team.score })),
    players: room.players.map((player) => ({
      id: player.id,
      name: player.name,
      teamId: player.teamId,
      online: now - player.lastSeenAt <= ACTIVITY_OFFLINE_MS,
    })),
    category,
    presenter: presenterPlayer ? { id: presenterPlayer.id, name: presenterPlayer.name } : null,
    term: revealTerm ? (room.term ? { ...room.term } : null) : null,
    termShownAt: revealTerm ? room.termShownAt : null,
    endsAt: room.phase === "spiel" ? room.turnEndsAt : null,
    nextAt: room.nextAt,
    currentTurn: room.currentTurn ? { ...room.currentTurn } : null,
    lastTurn: room.lastTurn ? { ...room.lastTurn } : null,
    results: room.results.map((result) => ({ ...result })),
    winnerIds: room.winnerIds,
    winnerTeamIds: winnerTeams.map((team) => team.id),
    tied: room.phase === "ergebnis" && winnerTeams.length !== 1,
    canStart: activityCanStart(room),
    deckRemaining: Math.max(0, room.deck.length - room.deckIndex),
    turnMs: room.turnMs,
    closed: room.closed,
    me: me
      ? {
          id: me.id,
          name: me.name,
          teamId: me.teamId,
          isPresenter: room.presenterId === me.id && room.phase === "spiel",
          inCurrentTeam: room.phase === "spiel" && me.teamId === room.teamId,
        }
      : null,
  };
}
