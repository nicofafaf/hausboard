/**
 * Activity – reine Spiellogik, getrennt von `lib/games/engine.ts` und
 * `lib/spielewelt/engine.ts`.
 *
 * Regeln:
 * - Beliebig viele Teams (Standard: Team Messing, Team Licht).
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
import {
  activityFarbeForIndex,
  activityFigurForIndex,
  isActivityFarbe,
  isActivityFigur,
  type ActivityFarbe,
  type ActivityFigurKey,
} from "./figuren";
import {
  ACTIVITY_FIELD_HOLD_MS,
  ACTIVITY_MOVE_STEP_MS,
  type ActivityMove,
} from "./brett-bewegung";
import {
  ACTIVITY_BRETT_ZIEL_INDEX,
  activityFeldTyp,
  type ActivityFeldTyp,
} from "./brett";

export type { ActivityMove } from "./brett-bewegung";

export type ActivityPhase = "lobby" | "spiel" | "zug_ende" | "ergebnis";
/**
 * Schritt im Brettspiel: würfeln, laufen, Feld zeigen, Begriffskarte,
 * Wertung am TV (Richtig?) oder kurze Ansage eines Sonderfelds.
 */
export type ActivityStep = "wurf" | "laufen" | "feld" | "karte" | "wertung" | "ereignis";

/** Kurze Ansage eines Sonderfelds am TV, bevor der Zug weitergeht. */
export const ACTIVITY_EVENT_HOLD_MS = 2_200;

export interface ActivityBoardEvent {
  art: ActivityFeldTyp;
  text: string;
  action: "nochmal" | "weiter";
}

export const ACTIVITY_TURN_MS = 60_000;
export const ACTIVITY_BREAK_MS = 12_000;
/** Kurzer Countdown, sobald genug Personen und Teams verbunden sind. */
export const ACTIVITY_AUTOSTART_MS = 3_000;
export const ACTIVITY_TTL_MS = 2 * 60 * 60_000;
export const ACTIVITY_OFFLINE_MS = 12_000;
export const ACTIVITY_MIN_PLAYERS = 2;
export const ACTIVITY_MAX_PLAYERS = 16;
export const ACTIVITY_TEAM_COLOR_KEYS = ["messing", "licht", "grau"] as const;
export type ActivityTeamColor = (typeof ACTIVITY_TEAM_COLOR_KEYS)[number];
/** Teamfarben bleiben in der HausBoard-Palette: Messing, warmes Licht, Sekundärgrau. */
export const ACTIVITY_TEAM_COLOR: Record<ActivityTeamColor, string> = {
  messing: "#c9a227",
  licht: "#f2efe9",
  grau: "#9aa3ad",
};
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
  color: ActivityTeamColor;
}

export interface ActivityPlayer {
  id: string;
  name: string;
  guest: boolean;
  teamId: string | null;
  /** Gewählte Spielfigur (fester Avatar-Seed) und Farbe auf dem Brett. */
  figur: ActivityFigurKey;
  farbe: ActivityFarbe;
  /** 0-basierter Stand auf dem Rundweg (0 = Start, 31 = Ziel). */
  feld: number;
  /** Punkte dieser Figur in der Brettrunde. */
  punkte: number;
  /** Fertig gewählt: Figur und Farbe stehen, der Start darf kommen. */
  bereit: boolean;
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
  /** Brettrunde: wer zuerst im Ziel steht; im Legacy-Spiel null. */
  winnerPlayerId: string | null;
  phaseAt: number;
  nextAt: number | null;
  finished: boolean;
  /** Vom TV geschlossen: kein Beitritt mehr, Code verfällt. */
  closed: boolean;
  /** Zugzeit in Millisekunden (Standard 60 s, am TV wählbar). */
  turnMs: number;
  /** Der TV verwaltet gerade die Teams: kein selbsttätiger Start, der TV drückt Start. */
  hold: boolean;
  /** Brettrunde: Schritt, letzter Wurf, laufende Bewegung, wer dran ist. */
  step: ActivityStep | null;
  die: number | null;
  move: ActivityMove | null;
  turnPlayerId: string | null;
  /** Punkte, die der laufende Begriff bei „Richtig“ bringt (1, bei Doppel 2). */
  termPunkte: number;
  /** Sonderfeld-Ansage am TV (Ereignis, Pech, Bonus). */
  event: ActivityBoardEvent | null;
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
  return {
    id: `t${index + 1}`,
    name,
    score: 0,
    color: ACTIVITY_TEAM_COLOR_KEYS[index % ACTIVITY_TEAM_COLOR_KEYS.length]!,
  };
}

/** Nächste freie Teamfarbe nach der Zahl der vorhandenen Teams. */
function nextTeamColor(room: ActivityRoom): ActivityTeamColor {
  return ACTIVITY_TEAM_COLOR_KEYS[room.teams.length % ACTIVITY_TEAM_COLOR_KEYS.length]!;
}

/** Nächste freie laufende Nummer für eine Team-Kennung (t1, t2, …). */
function nextTeamNumber(room: ActivityRoom): number {
  let max = 0;
  for (const team of room.teams) {
    const match = /^t(\d+)$/.exec(team.id);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return max + 1;
}

/** „Team 3“, „Team 4“, … – die erste Zahl, die noch kein Team trägt. */
function nextTeamName(room: ActivityRoom): string {
  const names = new Set(room.teams.map((team) => team.name));
  let number = room.teams.length + 1;
  while (names.has(`Team ${number}`)) number += 1;
  return `Team ${number}`;
}

/** Start-Countdown an die Lage anpassen: zwei besetzte Teams starten, sonst warten. */
function syncLobbyCountdown(room: ActivityRoom, now: number): ActivityRoom {
  if (room.phase !== "lobby") return room;
  const can = activityCanStart(room) && !room.hold;
  if (can && room.nextAt === null) {
    return { ...room, nextAt: now + ACTIVITY_AUTOSTART_MS, updatedAt: now };
  }
  if (!can && room.nextAt !== null) {
    return { ...room, nextAt: null, updatedAt: now };
  }
  return room;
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
  // Fertig gewählt heißt: Figur und Farbe stehen. Erst zwei fertige Personen
  // in zwei besetzten Teams schalten den Start frei.
  const ready = room.players.filter((player) => player.bereit === true);
  if (ready.length < ACTIVITY_MIN_PLAYERS) return false;
  const occupied = room.teams.filter((team) =>
    ready.some((player) => player.teamId === team.id),
  );
  return occupied.length >= 2;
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
        figur: activityFigurForIndex(0),
        farbe: activityFarbeForIndex(0),
        feld: 0,
        punkte: 0,
        bereit: false,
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
    winnerPlayerId: null,
    phaseAt: now,
    nextAt: null,
    finished: false,
    closed: false,
    turnMs: ACTIVITY_TURN_MS,
    hold: false,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    termPunkte: 0,
    event: null,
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
        figur: activityFigurForIndex(room.players.length),
        farbe: activityFarbeForIndex(room.players.length),
        feld: 0,
        punkte: 0,
        // Wer während der Partie dazukommt, spielt sofort mit seiner Figur mit;
        // in der Lobby wählt die Person Figur und Farbe noch selbst.
        bereit: room.phase !== "lobby",
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
    updatedAt: now,
  };
  return syncLobbyCountdown(joined, now);
}

/** Der TV ändert den Namen eines Handys; die Person bleibt im selben Team. */
export function renameActivityPlayer(
  room: ActivityRoom,
  playerId: string,
  name: string,
  now: number = Date.now(),
): ActivityRoom {
  if (!activityPlayer(room, playerId)) return room;
  const clean = clampPlayerName(name);
  if (!clean) throw new Error("Der Name fehlt.");
  return {
    ...room,
    players: room.players.map((player) => (player.id === playerId ? { ...player, name: clean } : player)),
    updatedAt: now,
  };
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

/** Figur und Farbe wählen – nur in der Lobby, nur für die eigene Person. */
export function setActivityFigur(
  room: ActivityRoom,
  playerId: string,
  figur: ActivityFigurKey,
  farbe: ActivityFarbe,
  now: number = Date.now(),
): ActivityRoom {
  if (room.phase !== "lobby") throw new Error("Figur und Farbe lassen sich nur in der Lobby wählen.");
  if (!activityPlayer(room, playerId)) throw new Error("Du bist nicht in dieser Runde.");
  if (!isActivityFigur(figur)) throw new Error("Diese Figur gibt es nicht.");
  if (!isActivityFarbe(farbe)) throw new Error("Diese Farbe gibt es nicht.");
  return syncLobbyCountdown(
    {
      ...room,
      players: room.players.map((player) =>
        player.id === playerId
          ? { ...player, figur, farbe, bereit: true, lastSeenAt: now }
          : player,
      ),
      updatedAt: now,
    },
    now,
  );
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
  return syncLobbyCountdown(
    {
      ...room,
      players: room.players.map((player) =>
        player.id === playerId ? { ...player, teamId, lastSeenAt: now } : player,
      ),
      updatedAt: now,
    },
    now,
  );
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
    hold: true,
    nextAt: null,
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
  const number = nextTeamNumber(room);
  const team: ActivityTeam = {
    id: `t${number}`,
    name: nextTeamName(room),
    score: 0,
    color: nextTeamColor(room),
  };
  const teams = [...room.teams, team];
  return {
    ...room,
    teams,
    totalTurns: teams.length * room.totalRounds,
    hold: true,
    nextAt: null,
    updatedAt: now,
  };
}

/**
 * Team löschen: niemand wird getrennt. Die Personen aus dem Team landen im
 * kleinsten verbleibenden Team. Mindestens zwei Teams bleiben.
 */
export function deleteActivityTeam(
  room: ActivityRoom,
  actorId: string,
  teamId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person löscht Teams.");
  if (room.phase !== "lobby") throw new Error("Teams lassen sich nur in der Lobby löschen.");
  if (!room.teams.some((team) => team.id === teamId)) throw new Error("Das Team gibt es nicht.");
  if (room.teams.length <= 2) throw new Error("Mindestens zwei Teams bleiben.");
  const remaining = room.teams.filter((team) => team.id !== teamId);
  const counts = new Map(
    remaining.map((team) => [
      team.id,
      room.players.filter((player) => player.teamId === team.id).length,
    ]),
  );
  const players = room.players.map((player) => {
    if (player.teamId !== teamId) return player;
    let best = remaining[0]!;
    for (const team of remaining) {
      if ((counts.get(team.id) ?? 0) < (counts.get(best.id) ?? 0)) best = team;
    }
    counts.set(best.id, (counts.get(best.id) ?? 0) + 1);
    return { ...player, teamId: best.id, lastSeenAt: now };
  });
  return {
    ...room,
    teams: remaining,
    players,
    totalTurns: remaining.length * room.totalRounds,
    hold: true,
    nextAt: null,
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
    winnerPlayerId: null,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    termPunkte: 0,
    event: null,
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
  // Leere Teams verschwinden beim Start von selbst; mindestens zwei Teams bleiben.
  const occupied = room.teams.filter((team) =>
    room.players.some((player) => player.teamId === team.id),
  );
  const activeTeams = occupied.length >= 2 ? occupied : room.teams.slice(0, 2);
  const totalTurns = activeTeams.length * room.totalRounds;
  const firstTeam = activeTeams[0]!;
  const prepared: ActivityRoom = {
    ...room,
    teams: activeTeams.map((team) => ({ ...team, score: 0 })),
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
    hold: false,
    nextAt: null,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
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

/**
 * Startet die Brettrunde (Baustein 4): Figuren stehen auf Start, die erste
 * Person in Lobby-Reihenfolge ist dran und würfelt am Handy. Es gibt noch
 * keine Begriffskarte; die Feldart wird nach dem Lauf gezeigt.
 */
export function startBoardActivity(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet die Partie.");
  if (room.phase !== "lobby") throw new Error("Die Partie läuft schon.");
  if (!activityCanStart(room)) throw new Error("Beide Teams brauchen mindestens eine Person.");
  const order = room.players;
  const first = order[0];
  if (!first) throw new Error("Es ist niemand in der Runde.");
  const occupied = room.teams.filter((team) =>
    room.players.some((player) => player.teamId === team.id),
  );
  const activeTeams = occupied.length >= 2 ? occupied : room.teams.slice(0, 2);
  return {
    ...room,
    teams: activeTeams.map((team) => ({ ...team, score: 0 })),
    players: order.map((player) => ({ ...player, feld: 0, punkte: 0, bereit: true })),
    phase: "spiel",
    step: "wurf",
    die: null,
    move: null,
    turnPlayerId: first.id,
    teamId: first.teamId,
    deck: activityDeck(terms, random),
    deckIndex: 0,
    term: null,
    termPunkte: 0,
    event: null,
    presenterId: null,
    // Activity spielt ohne Rundenlimit: die Runden-Einstellung gilt nur noch
    // für andere Spiele und wird hier nicht mehr ausgewertet.
    round: 1,
    turnIndex: 0,
    totalRounds: 0,
    totalTurns: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    results: [],
    winnerIds: [],
    winnerPlayerId: null,
    finished: false,
    closed: false,
    hold: false,
    nextAt: null,
    phaseAt: now,
    updatedAt: now,
  };
}

/**
 * Der Server würfelt für die Person, die dran ist. Nur ihr Handy darf das;
 * die Augenzahl kommt nie aus dem Browser. `random` ist nur für Tests da.
 */
export function rollBoardActivity(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): ActivityRoom {
  if (room.phase !== "spiel" || room.step === null) {
    throw new Error("Gerade läuft kein Brettzug.");
  }
  if (room.step !== "wurf") throw new Error("Es wird schon gewürfelt oder gelaufen.");
  if (!room.turnPlayerId || room.turnPlayerId !== playerId) {
    throw new Error("Du bist nicht dran.");
  }
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  const roh = Math.floor(random() * 6) + 1;
  const die = Math.min(6, Math.max(1, Number.isFinite(roh) ? roh : 1));
  const from = Math.max(0, Math.min(ACTIVITY_BRETT_ZIEL_INDEX, Math.trunc(player.feld ?? 0)));
  // Kein Umlauf: Wer das Ziel erreicht oder überschreitet, bleibt auf dem Ziel
  // stehen und gewinnt sofort. Der Überschuss wird nicht zurückgezählt.
  const to = Math.min(ACTIVITY_BRETT_ZIEL_INDEX, from + die);
  const schritte = Math.max(0, to - from);
  const move: ActivityMove = {
    playerId,
    from,
    to,
    die,
    startedAt: now,
    endsAt: now + schritte * ACTIVITY_MOVE_STEP_MS,
  };
  return {
    ...room,
    step: "laufen",
    die,
    move,
    nextAt: null,
    turnStartedAt: now,
    phaseAt: now,
    updatedAt: now,
  };
}

/** Zieht den ersten passenden Begriff ab `deckIndex`; jeder Begriff kommt nur einmal. */
function drawBoardTerm(
  room: ActivityRoom,
  category: ActivityCategory | null,
): { term: ActivityTerm; deck: ActivityTerm[]; deckIndex: number } | null {
  for (let index = room.deckIndex; index < room.deck.length; index += 1) {
    const entry = room.deck[index];
    if (!entry) continue;
    if (category !== null && entry.category !== category) continue;
    const deck = [...room.deck];
    const first = deck[room.deckIndex];
    if (first) {
      deck[room.deckIndex] = entry;
      deck[index] = first;
    }
    return { term: entry, deck, deckIndex: room.deckIndex + 1 };
  }
  return null;
}

/** Öffnet die Begriffskarte für das Feld, auf dem die Figur stehen geblieben ist. */
function startBoardCard(room: ActivityRoom, now: number): ActivityRoom {
  const move = room.move;
  const typ = move ? activityFeldTyp(move.to) : null;
  if (
    !move ||
    (typ !== "zeichnen" && typ !== "pantomime" && typ !== "beschreiben" && typ !== "doppel")
  ) {
    return finishBoardTurn(room, now);
  }
  const category = typ === "doppel" ? null : typ;
  const drawn = drawBoardTerm(room, category);
  if (!drawn) return finishBoardTurn(room, now);
  const termPunkte = typ === "doppel" ? 2 : 1;
  return {
    ...room,
    step: "karte",
    term: drawn.term,
    deck: drawn.deck,
    deckIndex: drawn.deckIndex,
    termPunkte,
    event: null,
    presenterId: room.turnPlayerId,
    turnStartedAt: now,
    turnEndsAt: now + room.turnMs,
    termShownAt: now,
    nextAt: null,
    currentTurn: { points: 0, terms: 0 },
    phaseAt: now,
    updatedAt: now,
  };
}

/** Kurze Ansage eines Sonderfelds am TV, direkt nach der Ruhe auf dem Feld. */
function startBoardEvent(room: ActivityRoom, now: number): ActivityRoom {
  const move = room.move;
  const typ = move ? activityFeldTyp(move.to) : null;
  if (!move || !typ || (typ !== "ereignis" && typ !== "pech" && typ !== "bonus")) {
    return finishBoardTurn(room, now);
  }
  const feld = move.to;
  const spielerAendern = (change: (player: ActivityPlayer) => ActivityPlayer): ActivityPlayer[] =>
    room.players.map((player) => (player.id === move.playerId ? change(player) : player));
  let players = room.players;
  let text: string;
  let action: "nochmal" | "weiter" = "weiter";
  if (typ === "ereignis") {
    if (feld === 19) {
      players = spielerAendern((player) => ({ ...player, feld: 20 }));
      text = "Ereignis: Ein Feld vor.";
    } else {
      text = "Ereignis: Nochmal würfeln.";
      action = "nochmal";
    }
  } else if (typ === "bonus") {
    if (feld === 14) {
      players = spielerAendern((player) => ({ ...player, feld: 15 }));
      text = "Bonus: Ein Feld vor.";
    } else {
      players = spielerAendern((player) => ({ ...player, punkte: (player.punkte ?? 0) + 1 }));
      text = "Bonus: Ein Punkt dazu.";
    }
  } else {
    if (feld === 17) {
      players = spielerAendern((player) => ({
        ...player,
        punkte: Math.max(0, (player.punkte ?? 0) - 1),
      }));
      text = "Pech: Ein Punkt ab.";
    } else {
      players = spielerAendern((player) => ({ ...player, feld: Math.max(0, feld - 1) }));
      text = "Pech: Ein Feld zurück.";
    }
  }
  return {
    ...room,
    players,
    step: "ereignis",
    event: { art: typ, text, action },
    move: null,
    term: null,
    presenterId: null,
    currentTurn: null,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    nextAt: now + ACTIVITY_EVENT_HOLD_MS,
    phaseAt: now,
    updatedAt: now,
  };
}

/** Das Ziel ist erreicht: die Person gewinnt sofort, die Partie ist beendet. */
function finishBoardWin(room: ActivityRoom, playerId: string, now: number): ActivityRoom {
  return {
    ...room,
    players: room.players.map((player) =>
      player.id === playerId ? { ...player, feld: ACTIVITY_BRETT_ZIEL_INDEX } : player,
    ),
    phase: "ergebnis",
    finished: true,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    teamId: null,
    term: null,
    termPunkte: 0,
    event: null,
    presenterId: null,
    currentTurn: null,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    nextAt: null,
    winnerPlayerId: playerId,
    winnerIds: [playerId],
    phaseAt: now,
    updatedAt: now,
  };
}

/** Nach der Ruhe auf dem Feld: nächste Person in Lobby-Reihenfolge – ohne Rundenlimit. */
function finishBoardTurn(room: ActivityRoom, now: number): ActivityRoom {
  const order = room.players;
  const currentIdx = order.findIndex((player) => player.id === room.turnPlayerId);
  if (order.length === 0 || currentIdx < 0) {
    return {
      ...room,
      phase: "ergebnis",
      finished: true,
      step: null,
      die: null,
      move: null,
      turnPlayerId: null,
      teamId: null,
      term: null,
      termPunkte: 0,
      event: null,
      presenterId: null,
      currentTurn: null,
      turnStartedAt: null,
      turnEndsAt: null,
      termShownAt: null,
      nextAt: null,
      winnerPlayerId: null,
      winnerIds: [],
      phaseAt: now,
      updatedAt: now,
    };
  }
  const nextPlayer = order[(currentIdx + 1) % order.length]!;
  const nextIndex = room.turnIndex + 1;
  return {
    ...room,
    phase: "spiel",
    step: "wurf",
    die: null,
    move: null,
    turnIndex: nextIndex,
    round: 1,
    turnPlayerId: nextPlayer.id,
    teamId: nextPlayer.teamId,
    term: null,
    termPunkte: 0,
    event: null,
    presenterId: null,
    currentTurn: null,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    nextAt: null,
    phaseAt: now,
    updatedAt: now,
  };
}

/**
 * Die Person am Zug beendet die Karte vor Ablauf der Zeit. Danach fragt der
 * TV „Richtig?“; der Begriff ist auf keinem Handy mehr sichtbar.
 */
export function finishBoardCard(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (room.phase !== "spiel" || room.step !== "karte") {
    throw new Error("Gerade läuft keine Karte.");
  }
  if (!room.turnPlayerId || room.turnPlayerId !== playerId) {
    throw new Error("Nur die Person am Zug beendet die Karte.");
  }
  return {
    ...room,
    step: "wertung",
    presenterId: null,
    turnEndsAt: null,
    nextAt: null,
    phaseAt: now,
    updatedAt: now,
  };
}

/**
 * Der TV entscheidet nach der Karte: Richtig gibt der Figur die Punkte des
 * Begriffs (1, bei Doppel 2), Weiter gibt 0. Danach ist die nächste Person dran.
 */
export function judgeBoardActivity(
  room: ActivityRoom,
  actorId: string,
  outcome: "richtig" | "weiter",
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur der TV entscheidet Richtig oder Weiter.");
  if (room.phase !== "spiel" || room.step !== "wertung") {
    throw new Error("Gerade wartet keine Wertung.");
  }
  if (!room.turnPlayerId) throw new Error("Es ist niemand am Zug.");
  const punkte = outcome === "richtig" ? Math.max(1, room.termPunkte || 1) : 0;
  const players =
    punkte > 0
      ? room.players.map((player) =>
          player.id === room.turnPlayerId
            ? { ...player, punkte: (player.punkte ?? 0) + punkte }
            : player,
        )
      : room.players;
  return finishBoardTurn(
    {
      ...room,
      players,
      term: null,
      termPunkte: 0,
      event: null,
      presenterId: null,
      turnEndsAt: null,
      updatedAt: now,
    },
    now,
  );
}

/** Zeitgesteuerte Übergänge: Countdown in der Lobby, Brettlauf, Zuguhr, Zwischenstand. */
export function advanceActivity(room: ActivityRoom, now: number = Date.now()): ActivityRoom {
  if (room.phase === "spiel" && room.step !== null) {
    if (room.step === "laufen" && room.move && now >= room.move.endsAt) {
      const move = room.move;
      if (move.to >= ACTIVITY_BRETT_ZIEL_INDEX) {
        return finishBoardWin(room, move.playerId, move.endsAt);
      }
      const players = room.players.map((player) =>
        player.id === move.playerId ? { ...player, feld: move.to } : player,
      );
      return {
        ...room,
        players,
        step: "feld",
        nextAt: move.endsAt + ACTIVITY_FIELD_HOLD_MS,
        phaseAt: move.endsAt,
        updatedAt: now,
      };
    }
    if (room.step === "feld" && room.nextAt !== null && now >= room.nextAt) {
      const move = room.move;
      const typ = move ? activityFeldTyp(move.to) : null;
      if (typ === "zeichnen" || typ === "pantomime" || typ === "beschreiben" || typ === "doppel") {
        return startBoardCard(room, now);
      }
      if (typ === "ereignis" || typ === "pech" || typ === "bonus") {
        return startBoardEvent(room, now);
      }
      return finishBoardTurn(room, now);
    }
    if (room.step === "karte" && room.turnEndsAt !== null && now >= room.turnEndsAt) {
      return {
        ...room,
        step: "wertung",
        presenterId: null,
        turnEndsAt: null,
        nextAt: null,
        phaseAt: now,
        updatedAt: now,
      };
    }
    if (
      room.step === "ereignis" &&
      room.nextAt !== null &&
      now >= room.nextAt
    ) {
      if (room.event?.action === "nochmal") {
        return {
          ...room,
          step: "wurf",
          die: null,
          move: null,
          event: null,
          term: null,
          termPunkte: 0,
          presenterId: null,
          currentTurn: null,
          turnStartedAt: null,
          turnEndsAt: null,
          termShownAt: null,
          nextAt: null,
          phaseAt: now,
          updatedAt: now,
        };
      }
      return finishBoardTurn(room, now);
    }
    return room;
  }
  if (room.phase === "lobby") {
    if (!activityCanStart(room) || room.hold) {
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
    winnerPlayerId: null,
    finished: false,
    closed: false,
    hold: false,
    phaseAt: now,
    nextAt: null,
    updatedAt: now,
  };
}

/**
 * „Nochmal“ nach dem Sieg: dieselben Personen mit denselben Figuren und Farben
 * beginnen eine neue Partie – alle auf Start, Punkte auf null. Nur der TV.
 */
export function restartBoardActivity(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet eine neue Partie.");
  if (room.phase !== "ergebnis") throw new Error("Die Partie läuft noch.");
  if (room.closed) throw new Error("Die Lobby ist geschlossen.");
  const order = room.players;
  const first = order[0];
  if (!first) throw new Error("Es ist niemand in der Runde.");
  const occupied = room.teams.filter((team) =>
    room.players.some((player) => player.teamId === team.id),
  );
  const teams = (occupied.length >= 2 ? occupied : room.teams.slice(0, 2)).map((team) => ({
    ...team,
    score: 0,
  }));
  return {
    ...room,
    teams,
    players: order.map((player) => ({
      ...player,
      feld: 0,
      punkte: 0,
      bereit: true,
    })),
    phase: "spiel",
    step: "wurf",
    die: null,
    move: null,
    turnPlayerId: first.id,
    teamId: first.teamId,
    deck: activityDeck(terms, random),
    deckIndex: 0,
    term: null,
    termPunkte: 0,
    event: null,
    presenterId: null,
    round: 1,
    turnIndex: 0,
    totalRounds: 0,
    totalTurns: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    results: [],
    winnerIds: [],
    winnerPlayerId: null,
    finished: false,
    closed: false,
    hold: false,
    nextAt: null,
    phaseAt: now,
    updatedAt: now,
  };
}

/** „Zur Lobby“ nach dem Sieg: Figuren und Farben bleiben, alle sind bereit. */
export function returnBoardToLobby(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person führt zurück zur Lobby.");
  if (room.phase !== "ergebnis") throw new Error("Die Partie läuft noch.");
  if (room.closed) throw new Error("Die Lobby ist geschlossen.");
  return {
    ...room,
    teams: room.teams.map((team) => ({ ...team, score: 0 })),
    players: room.players.map((player) => ({
      ...player,
      feld: 0,
      punkte: 0,
      bereit: true,
    })),
    phase: "lobby",
    round: 0,
    turnIndex: 0,
    totalRounds: 0,
    totalTurns: 0,
    teamId: null,
    term: null,
    termPunkte: 0,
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
    winnerPlayerId: null,
    finished: false,
    closed: false,
    hold: true,
    nextAt: null,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    event: null,
    phaseAt: now,
    updatedAt: now,
  };
}

export function isActivityExpired(room: ActivityRoom, now: number = Date.now()): boolean {
  return now - room.updatedAt > ACTIVITY_TTL_MS;
}

/** Nächster Zeitpunkt, zu dem der Server von selbst weiterschalten muss. */
export function activityDueAt(room: ActivityRoom): number | null {
  if (room.closed || room.finished) return null;
  if (room.phase === "spiel" && room.step !== null) {
    if (room.step === "laufen") return room.move?.endsAt ?? null;
    if (room.step === "feld" || room.step === "ereignis") return room.nextAt;
    if (room.step === "karte") return room.turnEndsAt;
    return null;
  }
  if (room.phase === "lobby") return activityCanStart(room) ? room.nextAt : null;
  if (room.phase === "spiel") return room.turnEndsAt;
  if (room.phase === "zug_ende") return room.nextAt;
  return null;
}

export interface PublicActivityTeam {
  id: string;
  name: string;
  score: number;
  color: ActivityTeamColor;
}

export interface PublicActivityPlayer {
  id: string;
  name: string;
  teamId: string | null;
  online: boolean;
  figur: ActivityFigurKey;
  farbe: ActivityFarbe;
  bereit: boolean;
  /** 0-basierter Stand auf dem Rundweg (0 = Start). */
  feld: number;
  punkte: number;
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
  /** Feldart des Felds, auf dem die Figur steht oder das sie angesteuert hat. */
  feldart: ActivityFeldTyp | null;
  /** Punkte, die der laufende Begriff bei „Richtig“ bringt (1, bei Doppel 2). */
  termPunkte: number;
  /** Sonderfeld-Ansage am TV; sonst null. */
  event: { art: ActivityFeldTyp; text: string } | null;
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
  /** Brettrunde: wer zuerst im Ziel stand; im Legacy-Spiel null. */
  winnerPlayerId: string | null;
  winnerTeamIds: string[];
  tied: boolean;
  canStart: boolean;
  deckRemaining: number;
  turnMs: number;
  closed: boolean;
  /** TV verwaltet die Teams: Start nur von Hand. */
  hold: boolean;
  /** Brettrunde: Schritt, Wurf, laufende Bewegung und wer dran ist. */
  step: ActivityStep | null;
  die: number | null;
  move: ActivityMove | null;
  turnPlayerId: string | null;
  nextPlayerId: string | null;
  me: {
    id: string;
    name: string;
    teamId: string | null;
    figur: ActivityFigurKey;
    farbe: ActivityFarbe;
    bereit: boolean;
    feld: number;
    punkte: number;
    isPresenter: boolean;
    inCurrentTeam: boolean;
    /** In der Brettrunde: diese Person ist gerade am Zug. */
    isTurn: boolean;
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
  const istBrett = room.phase === "spiel" && room.step !== null;
  const boardCard = istBrett && room.step === "karte";
  const revealTerm =
    audience === "play" &&
    me !== undefined &&
    room.phase === "spiel" &&
    (room.presenterId === me.id || (boardCard && room.turnPlayerId === me.id));
  const nextTeamId =
    room.phase === "zug_ende" && room.results.length < room.totalTurns
      ? (room.teams[(room.turnIndex + 1) % room.teams.length]?.id ?? null)
      : null;
  let nextPlayerId: string | null = null;
  if (istBrett && room.turnPlayerId) {
    const order = room.players;
    const idx = order.findIndex((player) => player.id === room.turnPlayerId);
    if (idx >= 0 && order.length > 0) {
      nextPlayerId = order[(idx + 1) % order.length]?.id ?? null;
    }
  }
  const category: ActivityCategory | null =
    room.phase === "spiel" ? (room.term?.category ?? null) : (room.lastTurn?.category ?? null);
  const feldart: ActivityFeldTyp | null =
    !istBrett
      ? null
      : room.step === "ereignis"
        ? (room.event?.art ?? null)
        : room.move
          ? activityFeldTyp(room.move.to)
          : null;
  const event =
    istBrett && room.step === "ereignis" && room.event
      ? { art: room.event.art, text: room.event.text }
      : null;
  const topScore = Math.max(0, ...room.teams.map((team) => team.score));
  const boardWinner = room.phase === "ergebnis" && typeof room.winnerPlayerId === "string";
  const winnerTeams =
    room.phase === "ergebnis" && !boardWinner && topScore > 0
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
    teams: room.teams.map((team) => ({
      id: team.id,
      name: team.name,
      score: team.score,
      color: team.color ?? "messing",
    })),
    players: room.players.map((player) => ({
      id: player.id,
      name: player.name,
      teamId: player.teamId,
      online: now - player.lastSeenAt <= ACTIVITY_OFFLINE_MS,
      figur: player.figur,
      farbe: player.farbe,
      bereit: player.bereit === true,
      feld: Math.max(0, Math.min(ACTIVITY_BRETT_ZIEL_INDEX, Math.trunc(player.feld ?? 0))),
      punkte: player.punkte ?? 0,
    })),
    category,
    feldart,
    termPunkte: istBrett ? (room.termPunkte ?? 0) : 0,
    event,
    presenter: presenterPlayer ? { id: presenterPlayer.id, name: presenterPlayer.name } : null,
    term: revealTerm ? (room.term ? { ...room.term } : null) : null,
    termShownAt: revealTerm ? room.termShownAt : null,
    endsAt: room.phase === "spiel" ? room.turnEndsAt : null,
    nextAt: room.nextAt,
    currentTurn: room.currentTurn ? { ...room.currentTurn } : null,
    lastTurn: room.lastTurn ? { ...room.lastTurn } : null,
    results: room.results.map((result) => ({ ...result })),
    winnerIds: room.winnerIds,
    winnerPlayerId: boardWinner ? room.winnerPlayerId : null,
    winnerTeamIds: winnerTeams.map((team) => team.id),
    tied: room.phase === "ergebnis" && !boardWinner && winnerTeams.length !== 1,
    canStart: activityCanStart(room),
    deckRemaining: Math.max(0, room.deck.length - room.deckIndex),
    turnMs: room.turnMs,
    closed: room.closed,
    hold: room.hold === true,
    step: room.step ?? null,
    die: room.die ?? null,
    move: room.move ? { ...room.move } : null,
    turnPlayerId: room.turnPlayerId ?? null,
    nextPlayerId,
    me: me
      ? {
          id: me.id,
          name: me.name,
          teamId: me.teamId,
          figur: me.figur,
          farbe: me.farbe,
          bereit: me.bereit === true,
          feld: Math.max(0, Math.min(ACTIVITY_BRETT_ZIEL_INDEX, Math.trunc(me.feld ?? 0))),
          punkte: me.punkte ?? 0,
          isPresenter: room.presenterId === me.id && room.phase === "spiel",
          inCurrentTeam: room.phase === "spiel" && me.teamId === room.teamId,
          isTurn: istBrett && room.turnPlayerId === me.id,
        }
      : null,
  };
}
