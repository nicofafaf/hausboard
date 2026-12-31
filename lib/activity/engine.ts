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
import { BEGRIFF_TERMS, begriffDeck, type BegriffKategorie } from "./begriffe";
import {
  ACTIVITY_FARBE_KEYS,
  ACTIVITY_FIGUR_KEYS,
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
  ACTIVITY_BRETT_LAENGEN,
  ACTIVITY_DEFAULT_BRETT_LAENGE,
  ACTIVITY_DEFAULT_SPIELZEIT,
  ACTIVITY_SPIELZEITEN,
  activityFeldOrdinal,
  activityFeldTyp,
  activityLaengeForSpielzeit,
  type ActivityBrettLaenge,
  type ActivityFeldTyp,
} from "./brett";

export {
  ACTIVITY_SPIELZEITEN,
  activityLaengeForSpielzeit,
  type ActivityBrettLaenge,
  type ActivitySpielzeit,
} from "./brett";

export type { ActivityMove } from "./brett-bewegung";

export type ActivityPhase = "lobby" | "spiel" | "zug_ende" | "ergebnis";
/**
 * Schritt im Brettspiel: würfeln, laufen, Feld zeigen, Begriffskarte,
 * Wertung am TV (Richtig?) oder kurze Ansage eines Sonderfelds.
 */
export type ActivityStep =
  | "risiko"
  | "offen"
  | "wurf"
  | "laufen"
  | "feld"
  | "karte"
  | "aufloesung"
  | "ereignis";

export type ActivityModus = "klassik" | "solo" | "blitz";
export type ActivityZaehlung = "felder" | "punkte";
export type ActivityRisiko = 3 | 4 | 5;

export const ACTIVITY_MODUS_OPTIONS: readonly ActivityModus[] = ["klassik", "solo", "blitz"];
export const ACTIVITY_MODUS_LABEL: Record<ActivityModus, string> = {
  klassik: "Klassik",
  solo: "Würfel-Solo",
  blitz: "Blitz-Party",
};
export const ACTIVITY_ZAEHLUNG_OPTIONS: readonly ActivityZaehlung[] = ["felder", "punkte"];
export const ACTIVITY_ZAEHLUNG_LABEL: Record<ActivityZaehlung, string> = {
  felder: "Felder = Punkte",
  punkte: "1 Punkt pro Begriff",
};
export const ACTIVITY_RISIKO_OPTIONS: readonly ActivityRisiko[] = [3, 4, 5];
export const ACTIVITY_BLITZ_ZIEL_INDEX = 15;
export const ACTIVITY_BLITZ_TURN_MS = 30_000;
export const ACTIVITY_BUZZER_SPERRE_MS = 3_000;
/** Ruhige Ankündigung der Offenen Runde am TV, bevor die Karte öffnet. */
export const ACTIVITY_OFFEN_MS = 1_800;

export interface ActivityBuzzer {
  playerId: string;
  playerName: string;
  teamId: string | null;
  teamName?: string | null;
  /** Admin-Handy springt für ein Team ohne aktives Handy ein. */
  vertretung?: boolean;
  at: number;
}

export interface ActivityVerstossLog {
  at: number;
  turnIndex: number;
  art: ActivityCategory;
  text: string;
  playerId: string | null;
}

export interface ActivityStats {
  correctByPlayer: Record<string, number>;
  fastestTurnMs: number | null;
  fastestPlayerId: string | null;
  highestRisk: number;
  highestRiskPlayerId: string | null;
}

export function activityZielIndex(
  room: Pick<ActivityRoom, "modus"> & { brettLaenge?: number; spielzeitMin?: number },
): number {
  if (room.modus === "blitz") return ACTIVITY_BLITZ_ZIEL_INDEX;
  const laenge =
    room.brettLaenge && (ACTIVITY_BRETT_LAENGEN as readonly number[]).includes(room.brettLaenge)
      ? room.brettLaenge
      : activityLaengeForSpielzeit(room.spielzeitMin ?? ACTIVITY_DEFAULT_SPIELZEIT);
  return laenge - 1;
}

/** Brettlänge des Raums: Blitz bleibt beim eigenen 32er-Brett mit Ziel 16. */
export function activityBrettLaengeForRoom(
  room: Pick<ActivityRoom, "modus"> & { brettLaenge?: number; spielzeitMin?: number },
): ActivityBrettLaenge {
  if (room.modus === "blitz") return 32;
  return room.brettLaenge && (ACTIVITY_BRETT_LAENGEN as readonly number[]).includes(room.brettLaenge)
    ? (room.brettLaenge as ActivityBrettLaenge)
    : activityLaengeForSpielzeit(room.spielzeitMin ?? ACTIVITY_DEFAULT_SPIELZEIT);
}

function emptyStats(): ActivityStats {
  return {
    correctByPlayer: {},
    fastestTurnMs: null,
    fastestPlayerId: null,
    highestRisk: 0,
    highestRiskPlayerId: null,
  };
}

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
export type ActivityTeamColor = (typeof ACTIVITY_TEAM_COLOR_KEYS)[number] | "rot";
/** Teamfarben bleiben in der HausBoard-Palette: Messing, warmes Licht, Sekundärgrau, warmes Rot. */
export const ACTIVITY_TEAM_COLOR: Record<ActivityTeamColor, string> = {
  messing: "#c9a227",
  licht: "#f2efe9",
  grau: "#9aa3ad",
  rot: "#c0604a",
};
/** Symbol je Teamfarbe, damit die Zuteilung nicht allein an der Farbe hängt. */
export type ActivityTeamSymbol = "raute" | "kreis";
export function activityTeamSymbol(color: ActivityTeamColor): ActivityTeamSymbol {
  return color === "rot" ? "kreis" : "raute";
}
/** Wählbare Zugzeit am TV in Sekunden (Standard 60 s, separat von der Spielzeit). */
export const ACTIVITY_TURN_OPTIONS = [45, 60, 90] as const;

export const ACTIVITY_DEFAULT_TEAMS = ["Team A", "Team B"] as const;
/** Punktzahl, bei der ein Team die Partie gewinnt. */
export const ACTIVITY_PARTY_ZIEL = 15;
export const ACTIVITY_EXTRA_TEAMS = ["Team Feder", "Team Tinte"] as const;
/**
 * Die vier Salon-Teams: feste Figur aus „Der Salon“, ruhiger Akzentton aus
 * der Palette und Name. Team 1 bis 4 sind fest zugeordnet; mehr als vier
 * Teams gibt es in der Lobby nicht.
 */
export const ACTIVITY_SALON = [
  { figur: "wettmeister", name: "Wettmeister", color: "messing" },
  { figur: "kleine-flamme", name: "Kleine Flamme", color: "rot" },
  { figur: "talerhueter", name: "Talerhüter", color: "licht" },
  { figur: "mondwaechter", name: "Mondwächter", color: "grau" },
] as const;
export type ActivitySalonFigur = (typeof ACTIVITY_SALON)[number]["figur"];
export const ACTIVITY_MIN_TEAMS = 2;
export const ACTIVITY_MAX_TEAMS = 4;
/** Testrunde (eine Person): kurze Zeit, kleines Ziel, Gegenrolle als Test-Person. */
export const ACTIVITY_TEST_TURN_MS = 10_000;
export const ACTIVITY_TEST_ZIEL = 3;
export const ACTIVITY_TEST_ROUNDS = 2;
export const ACTIVITY_TEST_BOT_ID = "test:gegner";
export const ACTIVITY_TEST_SPIELER_ID = "test:spieler";
export const ACTIVITY_TEST_BOT_DELAY_MS = 1_600;
export const ACTIVITY_TEST_BOT_VOTE_MS = 1_500;
export const ACTIVITY_TEST_NAMES = [ACTIVITY_TEST_BOT_ID, ACTIVITY_TEST_SPIELER_ID] as const;

export interface ActivityTeam {
  id: string;
  name: string;
  score: number;
  /** 0-basierter Stand auf dem Brett (0 = Start, Ziel = Länge − 1). */
  feld?: number;
  color: ActivityTeamColor;
  /** Figur aus „Der Salon“ (Team 1 bis 4); null bei alten Zusatz-Teams. */
  figur?: ActivitySalonFigur | null;
}

export interface ActivityPlayer {
  id: string;
  name: string;
  guest: boolean;
  teamId: string | null;
  /** Gewählte Spielfigur (fester Avatar-Seed) und Farbe auf dem Brett. */
  figur: ActivityFigurKey;
  farbe: ActivityFarbe;
  /** Spiegel des Team-Felds für alte Anzeigen (die Engine bewegt Teams). */
  feld: number;
  /** Punkte dieser Figur in der Brettrunde. */
  punkte: number;
  /** Fertig gewählt: Figur und Farbe stehen, der Start darf kommen. */
  bereit: boolean;
  /** Am TV hinzugefügter Gast ohne eigenes Handy (Akku leer, kein Gerät). */
  ohneHandy?: boolean;
  /** Während der laufenden Partie dazugekommen: erst in der nächsten Runde dran. */
  lateJoin?: boolean;
  /** Brettrunde: Zugnummer beim Beitritt, schützt den laufenden Umlauf. */
  joinCycle?: number;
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

/** Zielvorschau vor der Runde: Ziel, Siegpunkte und letzter Zug in einem Satz. */
export interface ActivityVorschau {
  ziel: string;
  siegpunkte: string;
  letzterZug: string;
  text: string;
}

/** Der Zug, mit dem die Partie endete; nur die Schlussbühne zeigt ihn. */
export interface ActivitySchlusszug {
  art: "brett" | "party" | "abgebrochen";
  name: string;
  die: number | null;
  schritte: number | null;
  feld: number | null;
  punkte: number | null;
}

export interface ActivityCurrentTurn {
  points: number;
  terms: number;
}

export type ActivityJuryVote = "ok" | "verstoss";

export interface ActivityJuryVoteEntry {
  playerId: string;
  vote: ActivityJuryVote;
  at: number;
}

/**
 * Anti-Schummel-Jury nach „Erraten“ oder Zeitablauf: Der Timer steht, der
 * Begriff liegt offen auf dem Tisch, die anderen Personen stimmen ab.
 * Verstoß braucht eine strikte Mehrheit aller Stimmberechtigten, sonst OK.
 */
export interface ActivityJury {
  term: ActivityTerm;
  presenterId: string;
  cause: "erraten" | "zeit";
  startedAt: number;
  endsAt: number;
  eligible: string[];
  votes: ActivityJuryVoteEntry[];
  art: "party" | "brett";
  /** Restzeit beim Stopp (für den Funkenregen bei höchstens 5 s). */
  restMs: number | null;
  /** Einmalige Verlängerung um 2 s nach spätem Verstoß. */
  verlaengert: boolean;
}

/** Dauer der Abstimmung nach dem Stopp. */
export const ACTIVITY_JURY_MS = 6_000;
export const ACTIVITY_JURY_VERLAENGERUNG_MS = 2_000;
export const ACTIVITY_JURY_SPAET_MS = 2_000;

/** Auflösungsphase nach einer Karte: Choreografie, Enthüllung, dann nächster Zug. */
export const ACTIVITY_AUFLOESUNG_MS = 2_400;
export const ACTIVITY_AUFLOESUNG_REDUZIERT_MS = 1_200;

export interface ActivityAufloesung {
  art: "ok" | "verstoss";
  outcome: "richtig" | "weiter" | "fertig" | "zeit" | "falsch";
  actorId: string | null;
  teamId: string | null;
  presenterId: string | null;
  term: ActivityTerm;
  category: ActivityCategory;
  vonFeld: number;
  zielFeld: number;
  schritte: number;
  punkte: number;
  gold: boolean;
  sieg: boolean;
  gewinnerId: string | null;
  naechster: "weiter" | "ergebnis";
  startedAt: number;
  endsAt: number;
}

export interface ActivityRoom {
  code: string;
  hostId: string;
  teams: ActivityTeam[];
  players: ActivityPlayer[];
  phase: ActivityPhase;
  /** 1-basierte Runde (jede Runde = ein Zug je Team, ohne Limit). */
  round: number;
  /** 0-basierter Zug innerhalb der ganzen Partie. */
  turnIndex: number;
  /** Gewählte Spielzeit: 20, 40 oder 60 Minuten (steuert die Brettlänge). */
  spielzeitMin: number;
  /** Brettlänge: 18, 32 oder 48 Felder. */
  brettLaenge: number;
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
  /** Letzter Zug der beendeten Partie; nur die Schlussbühne zeigt ihn. */
  schlusszug?: ActivitySchlusszug | null;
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
  /** Modus (Klassik, Würfel-Solo, Blitz-Party) und Lobby-Regeln. */
  modus: ActivityModus;
  /** Der TV hat den Modus von Hand gewählt; die automatische Vorauswahl greift dann nicht mehr. */
  modusGewaehlt?: boolean;
  zaehlung: ActivityZaehlung;
  offeneRunden: boolean;
  /** Pause: Bühne löst den gesuchten Begriff auf (Standard an). */
  pauseAufloesung?: boolean;
  /** Begriff des gerade beendeten Zugs; nur auf dem Handy der darstellenden Person sichtbar. */
  pauseTerm?: { term: string; category: ActivityCategory } | null;
  /** Darstellende Person des gerade beendeten Zugs; Träger des Begriffs in der Pause. */
  pausePresenterId?: string | null;
  /** Laufende Anti-Schummel-Jury; solange sie läuft, steht der Timer. */
  jury?: ActivityJury | null;
  /** Kurze Auflösungsphase mit Enthüllung und Figur-Choreografie. */
  aufloesung?: ActivityAufloesung | null;
  /** TV meldet prefers-reduced-motion: kürzere Auflösungsphase. */
  reduziert?: boolean;
  /** Klassik: gewählte Risikostufe 3/4/5 und offene Runde (rotes Feld). */
  risiko: ActivityRisiko | null;
  offeneRunde: boolean;
  buzzer: ActivityBuzzer | null;
  buzzerSperreBis: number | null;
  /** Team-IDs, die in dieser Karte wegen falschem Buzzer gesperrt sind. */
  buzzerGesperrt: string[];
  /** Eingefrorene Restzeit in ms, solange ein Buzzer offen ist. */
  buzzerRestMs: number | null;
  verstoesse: ActivityVerstossLog[];
  jokerUsedBy: string[];
  /** Serverseitiger Duplikat-Schutz pro Lobby; Reset erst nach komplettem Durchlauf. */
  usedIds: string[];
  stats: ActivityStats;
  /** Partie im Team-Ablauf (60 s, Treffer zählen, Sieg bei Zielpunktzahl). */
  party?: boolean;
  zielPunkte?: number;
  /** Letzte Rad-Zuteilung: damit zwei Drehungen nie gleich ausgehen. */
  teamDraw?: ActivityTeamDraw | null;
  /** Testrunde für eine Person: Gegenrolle wird automatisch gespielt. */
  testmodus?: boolean;
  testBotId?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface ActivityTeamDraw {
  id: number;
  assignment: Record<string, string>;
  at: number;
}

export interface NewActivityPlayer {
  id: string;
  name: string;
  guest: boolean;
  /** Wunsch-Team beim Beitritt (z. B. später Gast wählt direkt ein Team). */
  teamId?: string | null;
}

function clampPlayerName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  return (clean || "Gast").slice(0, 20);
}

function clampTeamName(name: string): string {
  return name.trim().replace(/\s+/g, " ").slice(0, 24);
}

function makeTeam(index: number, name?: string): ActivityTeam {
  const salon = ACTIVITY_SALON[index];
  if (salon) {
    return {
      id: `t${index + 1}`,
      name: name ?? salon.name,
      score: 0,
      feld: 0,
      color: salon.color,
      figur: salon.figur,
    };
  }
  return {
    id: `t${index + 1}`,
    name: name ?? `Team ${index + 1}`,
    score: 0,
    feld: 0,
    color: ACTIVITY_TEAM_COLOR_KEYS[index % ACTIVITY_TEAM_COLOR_KEYS.length]!,
    figur: null,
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
  // Zwei Spieler in zwei besetzten Teams genügen für den Start. Figur und
  // Farbe sind auch ohne „Fertig“ schon gesetzt; niemand muss darauf warten.
  const occupied = room.teams.filter((team) =>
    room.players.some((player) => player.teamId === team.id),
  );
  return occupied.length >= 2;
}

export function createActivityRoom(
  host: NewActivityPlayer,
  code: string,
  now: number = Date.now(),
): ActivityRoom {
  const teams = ACTIVITY_DEFAULT_TEAMS.map((_, index) => makeTeam(index));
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
    turnIndex: 0,
    spielzeitMin: ACTIVITY_DEFAULT_SPIELZEIT,
    brettLaenge: ACTIVITY_DEFAULT_BRETT_LAENGE,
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
    schlusszug: null,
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
    // Bestehende Würfel-Partien (Solo) bleiben Standard bei kleinen Runden;
    // der TV-Lobby-Schalter stellt auf Klassik (4+ Personen) oder Blitz um.
    modus: "solo",
    modusGewaehlt: false,
    zaehlung: "felder",
    offeneRunden: true,
    pauseAufloesung: true,
    pauseTerm: null,
    pausePresenterId: null,
    jury: null,
    aufloesung: null,
    reduziert: false,
    risiko: null,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    verstoesse: [],
    jokerUsedBy: [],
    usedIds: [],
    stats: emptyStats(),
    party: false,
    zielPunkte: ACTIVITY_PARTY_ZIEL,
    teamDraw: null,
    testmodus: false,
    testBotId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function activityPlayer(room: ActivityRoom, playerId: string): ActivityPlayer | undefined {
  return room.players.find((player) => player.id === playerId);
}

/** Team, zu dem eine Person gehört (Brettfiguren gehören den Salon-Teams). */
function teamFuerSpieler(room: ActivityRoom, playerId: string): ActivityTeam | null {
  const player = activityPlayer(room, playerId);
  const teamId = player?.teamId ?? null;
  return teamId ? (room.teams.find((team) => team.id === teamId) ?? null) : null;
}

/** 0-basierter Stand eines Teams; alte Räume ohne team.feld fallen auf Personen zurück. */
export function activityTeamFeld(room: ActivityRoom, teamId: string | null): number {
  if (!teamId) return 0;
  const ziel = activityZielIndex(room);
  const team = room.teams.find((entry) => entry.id === teamId);
  if (team && typeof team.feld === "number" && Number.isFinite(team.feld)) {
    return Math.max(0, Math.min(ziel, Math.trunc(team.feld)));
  }
  const werte = room.players
    .filter((player) => player.teamId === teamId)
    .map((player) => Math.trunc(player.feld ?? 0));
  return Math.max(0, Math.min(ziel, Math.max(0, ...werte)));
}

/** Setzt ein Team auf ein Feld, schreibt Punkte fort und spiegelt den Stand auf seine Personen. */
function setzeTeamFeld(
  room: ActivityRoom,
  teamId: string | null,
  feld: number,
  punkteDelta = 0,
): ActivityRoom {
  if (!teamId) return room;
  const ziel = activityZielIndex(room);
  const neu = Math.max(0, Math.min(ziel, Math.trunc(feld)));
  let neuerScore = 0;
  const teams = room.teams.map((team) => {
    if (team.id !== teamId) return team;
    neuerScore = Math.max(0, team.score + punkteDelta);
    return { ...team, feld: neu, score: neuerScore };
  });
  const players = room.players.map((player) =>
    player.teamId === teamId ? { ...player, feld: neu, punkte: neuerScore } : player,
  );
  return { ...room, teams, players };
}

/** Freie Figur/Farbe bevorzugen; sind alle belegt, weiter der Reihe nach. */
function freieFigur(room: ActivityRoom): ActivityFigurKey {
  const belegt = new Set(room.players.map((player) => player.figur));
  const frei = ACTIVITY_FIGUR_KEYS.find((key) => !belegt.has(key));
  return frei ?? activityFigurForIndex(room.players.length);
}

function freieFarbe(room: ActivityRoom): ActivityFarbe {
  const belegt = new Set(room.players.map((player) => player.farbe));
  const frei = ACTIVITY_FARBE_KEYS.find((key) => !belegt.has(key));
  return frei ?? activityFarbeForIndex(room.players.length);
}

/** Gleicher Name in einer Runde? Gäste bekommen still eine laufende Nummer. */
function eindeutigerName(room: ActivityRoom, name: string, guest: boolean): string {
  const clean = clampPlayerName(name);
  const belegt = new Set(room.players.map((player) => player.name.toLocaleLowerCase("de-DE")));
  if (!belegt.has(clean.toLocaleLowerCase("de-DE"))) return clean;
  if (!guest) return clean;
  for (let nummer = 2; nummer < 100; nummer += 1) {
    const kandidat = `${clean} ${nummer}`.slice(0, 20);
    if (!belegt.has(kandidat.toLocaleLowerCase("de-DE"))) return kandidat;
  }
  return clean;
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
  if (room.testmodus) throw new Error("Die Testrunde läuft nur mit einer Person.");
  if (room.phase === "ergebnis" || room.finished) throw new Error("Die Partie ist beendet.");
  if (room.players.length >= ACTIVITY_MAX_PLAYERS) throw new Error("Die Runde ist voll.");
  const wunschTeam =
    typeof player.teamId === "string" && room.teams.some((team) => team.id === player.teamId)
      ? player.teamId
      : smallestTeamId(room);
  const mittenInPartie = room.phase === "spiel";
  const joined: ActivityRoom = {
    ...room,
    players: [
      ...room.players,
      {
        id: player.id,
        name: eindeutigerName(room, player.name, player.guest),
        guest: player.guest,
        teamId: wunschTeam,
        figur: freieFigur(room),
        farbe: freieFarbe(room),
        feld: 0,
        punkte: 0,
        // Wer während der Partie dazukommt, spielt sofort mit seiner Figur mit;
        // in der Lobby wählt die Person Figur und Farbe noch selbst.
        bereit: room.phase !== "lobby",
        ...(mittenInPartie ? { lateJoin: true, joinCycle: room.step ? room.turnIndex : undefined } : {}),
        joinedAt: now,
        lastSeenAt: now,
      },
    ],
    updatedAt: now,
  };
  // Klassik als Vorauswahl: ab vier Personen automatisch, bei zwei bis drei
  // bleibt Würfel-Solo. Eine ausdrückliche TV-Wahl bleibt unangetastet.
  const mitVorauswahl: ActivityRoom =
    joined.phase === "lobby" &&
    joined.players.length >= 4 &&
    joined.modus === "solo" &&
    !joined.modusGewaehlt
      ? { ...joined, modus: "klassik" }
      : joined;
  return syncLobbyCountdown(mitVorauswahl, now);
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

/** Figur und Farbe wählen – in der Lobby oder als später Beitritt in der Partie. */
export function setActivityFigur(
  room: ActivityRoom,
  playerId: string,
  figur: ActivityFigurKey,
  farbe: ActivityFarbe,
  now: number = Date.now(),
): ActivityRoom {
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  const darfAendern = room.phase === "lobby" || (room.phase === "spiel" && player.lateJoin === true);
  if (!darfAendern) throw new Error("Figur und Farbe lassen sich nur in der Lobby wählen.");
  if (!isActivityFigur(figur)) throw new Error("Diese Figur gibt es nicht.");
  if (!isActivityFarbe(farbe)) throw new Error("Diese Farbe gibt es nicht.");
  return syncLobbyCountdown(
    {
      ...room,
      players: room.players.map((entry) =>
        entry.id === playerId
          ? { ...entry, figur, farbe, bereit: true, lastSeenAt: now }
          : entry,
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
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  const waehrendSpiel = room.phase === "spiel" && (room.party === true || player.lateJoin === true);
  if (room.phase !== "lobby" && !waehrendSpiel) {
    throw new Error("Das Team lässt sich nur in der Lobby wechseln.");
  }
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

/** Gastgeber-Person teilt eine Person einem Team zu – nur in der Lobby. */
export function assignActivityTeam(
  room: ActivityRoom,
  actorId: string,
  playerId: string,
  teamId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person teilt Personen zu.");
  if (room.phase !== "lobby") throw new Error("Personen lassen sich nur in der Lobby zuteilen.");
  if (!activityPlayer(room, playerId)) throw new Error("Die Person ist nicht in dieser Runde.");
  if (!room.teams.some((team) => team.id === teamId)) throw new Error("Das Team gibt es nicht.");
  return syncLobbyCountdown(
    {
      ...room,
      players: room.players.map((player) =>
        player.id === playerId ? { ...player, teamId, lastSeenAt: now } : player,
      ),
      hold: true,
      nextAt: null,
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
  const salon = ACTIVITY_SALON[number - 1];
  const team: ActivityTeam = salon
    ? { id: `t${number}`, name: salon.name, score: 0, feld: 0, color: salon.color, figur: salon.figur }
    : {
        id: `t${number}`,
        name: nextTeamName(room),
        score: 0,
        feld: 0,
        color: nextTeamColor(room),
        figur: null,
      };
  const teams = [...room.teams, team];
  return {
    ...room,
    teams,
    hold: true,
    nextAt: null,
    updatedAt: now,
  };
}

/** Team-Anzahl am TV wählen: 2, 3 oder 4 Salon-Teams. */
export function setActivityTeamCount(
  room: ActivityRoom,
  actorId: string,
  count: number,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person wählt die Team-Anzahl.");
  if (room.phase !== "lobby") throw new Error("Die Team-Anzahl lässt sich nur in der Lobby wählen.");
  if (!Number.isInteger(count) || count < ACTIVITY_MIN_TEAMS || count > ACTIVITY_MAX_TEAMS) {
    throw new Error("Zwei, drei oder vier Teams sind möglich.");
  }
  let next = room;
  while (next.teams.length < count) next = addActivityTeam(next, actorId, now);
  while (next.teams.length > count) {
    const letztes = next.teams[next.teams.length - 1]!;
    next = deleteActivityTeam(next, actorId, letztes.id, now);
  }
  return {
    ...next,
    hold: true,
    nextAt: null,
    updatedAt: now,
  };
}

/**
 * Gast ohne Handy am TV hinzufügen: Name eintippen, Person landet direkt im
 * Team und ist bereit. Das Team spielt mit den vorhandenen Handys weiter.
 */
export function addActivityGuest(
  room: ActivityRoom,
  actorId: string,
  rawName: string,
  teamId: string | null = null,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person fügt Gäste hinzu.");
  if (room.phase !== "lobby") throw new Error("Gäste lassen sich nur in der Lobby hinzufügen.");
  if (room.players.length >= ACTIVITY_MAX_PLAYERS) throw new Error("Die Runde ist voll.");
  const ids = new Set(room.players.map((player) => player.id));
  let nummer = 1;
  while (ids.has(`gast:${nummer}`)) nummer += 1;
  const index = room.players.length;
  const zielTeam =
    typeof teamId === "string" && room.teams.some((team) => team.id === teamId)
      ? teamId
      : smallestTeamId(room);
  const gast: ActivityPlayer = {
    id: `gast:${nummer}`,
    name: clampPlayerName(rawName.trim() || `Gast ${nummer}`),
    guest: true,
    teamId: zielTeam,
    figur: activityFigurForIndex(index),
    farbe: activityFarbeForIndex(index),
    feld: 0,
    punkte: 0,
    bereit: true,
    ohneHandy: true,
    joinedAt: now,
    lastSeenAt: now,
  };
  return syncLobbyCountdown(
    { ...room, players: [...room.players, gast], updatedAt: now },
    now,
  );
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
    throw new Error("45, 60 oder 90 Sekunden sind möglich.");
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
    schlusszug: { art: "abgebrochen", name: "", die: null, schritte: null, feld: null, punkte: null },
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

/**
 * Lobby: Spielzeit wählen. 20/40/60 Minuten stellen die Brettlänge auf
 * 18/32/48 Felder; die Zugzeit (turnMs) bleibt separat. Blitz-Party behält
 * ihr eigenes Ziel Feld 16 und wird davon nicht berührt.
 */
export function setActivitySpielzeit(
  room: ActivityRoom,
  actorId: string,
  minuten: number,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person wählt die Spielzeit.");
  if (room.phase !== "lobby") throw new Error("Die Spielzeit lässt sich nur in der Lobby wählen.");
  if (!(ACTIVITY_SPIELZEITEN as readonly number[]).includes(minuten)) {
    throw new Error("20, 40 oder 60 Minuten sind möglich.");
  }
  return {
    ...room,
    spielzeitMin: minuten,
    brettLaenge: activityLaengeForSpielzeit(minuten),
    updatedAt: now,
  };
}

/** Alias für alte Aufrufer: Rundenlimit gibt es nicht mehr. */
export const setActivityRounds = setActivitySpielzeit;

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
    players: room.players.map((player) =>
      player.teamId === teamId && player.lateJoin === true ? { ...player, lateJoin: false } : player,
    ),
    term,
    deckIndex: room.deckIndex + 1,
    presenterId: null,
    phaseAt: now,
    nextAt: null,
    turnStartedAt: now,
    termShownAt: now,
    jury: null,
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
  const firstTeam = activeTeams[0]!;
  const prepared: ActivityRoom = {
    ...room,
    teams: activeTeams.map((team) => ({ ...team, score: 0, feld: 0 })),
    phase: "spiel",
    round: 1,
    turnIndex: 0,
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

/** Beendet die Team-Partie sofort, wenn ein Team die Zielpunktzahl erreicht. */
function endPartyWithWinner(room: ActivityRoom, now: number, winningTeamId: string): ActivityRoom {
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
  return {
    ...room,
    phase: "ergebnis",
    finished: true,
    winnerIds: [winningTeamId],
    winnerPlayerId: null,
    term: null,
    presenterId: null,
    currentTurn: null,
    turnEndsAt: null,
    turnStartedAt: null,
    termShownAt: null,
    lastTurn: result,
    schlusszug: {
      art: "party",
      name: result.teamName,
      die: null,
      schritte: null,
      feld: null,
      punkte: result.points,
    },
    results: [...room.results, result],
    nextAt: null,
    phaseAt: now,
    updatedAt: now,
  };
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
    jury: null,
    term: null,
    pauseTerm: room.term ? { term: room.term.term, category: room.term.category } : null,
    pausePresenterId: room.presenterId ?? null,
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
  return {
    ...cleared,
    phase: "zug_ende",
    nextAt: now + ACTIVITY_BREAK_MS,
  };
}

function beginNextTurn(room: ActivityRoom, now: number): ActivityRoom {
  const teamCount = room.teams.length;
  const turnIndex = room.turnIndex + 1;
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
      pauseTerm: null,
      pausePresenterId: null,
      presenterId: null,
      currentTurn: null,
      nextAt: null,
    },
    now,
  );
}

/** Lobby: Modus wählen (Klassik, Würfel-Solo, Blitz-Party). */
/** Zufallsrad in der Lobby: verteilt alle Personen gleichmäßig auf die Teams. */
export function spinActivityTeams(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person dreht das Rad.");
  if (room.phase !== "lobby") throw new Error("Das Rad dreht sich nur in der Lobby.");
  if (room.teams.length < 2) throw new Error("Es braucht zwei Teams.");
  if (room.players.length < 2) throw new Error("Es braucht mindestens zwei Personen.");
  const teamIds = room.teams.map((team) => team.id);
  const playerIds = room.players.map((player) => player.id);
  const previous = room.teamDraw?.assignment ?? null;
  const same = (a: Record<string, string>, b: Record<string, string>) =>
    playerIds.every((id) => a[id] === b[id]);
  const shuffle = (): string[] => {
    const list = [...playerIds];
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.min(i, Math.floor(random() * (i + 1)));
      [list[i], list[j]] = [list[j]!, list[i]!];
    }
    return list;
  };
  const build = (): Record<string, string> => {
    const order = shuffle();
    const next: Record<string, string> = {};
    order.forEach((id, index) => {
      next[id] = teamIds[index % teamIds.length]!;
    });
    return next;
  };
  let assignment = build();
  for (let attempt = 0; attempt < 16 && previous && same(previous, assignment); attempt += 1) {
    assignment = build();
  }
  if (previous && same(previous, assignment)) {
    const first = playerIds[0]!;
    const other = playerIds.find((id) => assignment[id] !== assignment[first]);
    if (other) {
      const swap = assignment[first]!;
      assignment[first] = assignment[other]!;
      assignment[other] = swap;
    }
  }
  return {
    ...room,
    players: room.players.map((player) => ({ ...player, teamId: assignment[player.id] ?? player.teamId })),
    teamDraw: { id: (room.teamDraw?.id ?? 0) + 1, assignment, at: now },
    updatedAt: now,
  };
}

/** „Nochmal“ nach dem Sieg: gleiche Teams, Punkte auf null, neue Runde ohne Lobby. */
export function restartPartyActivity(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person startet noch einmal.");
  if (room.phase !== "ergebnis") throw new Error("Die Partie läuft noch.");
  const cleared: ActivityRoom = {
    ...room,
    phase: "lobby",
    round: 0,
    turnIndex: 0,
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
    nextAt: null,
    finished: false,
    closed: false,
    hold: false,
    schlusszug: null,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    teams: room.teams.map((team) => ({ ...team, score: 0, feld: 0 })),
    players: room.players.map((player) => ({ ...player, feld: 0, punkte: 0 })),
  };
  return { ...beginActivity(cleared, now, random, terms), party: true };
}

function istTestName(id: string): boolean {
  return id === ACTIVITY_TEST_BOT_ID || id === ACTIVITY_TEST_SPIELER_ID;
}

/**
 * Testrunde für eine Person: Die Gegenrolle (zweite Person, gegnerisches Team)
 * wird automatisch als „Test-Person“ ergänzt. Ohne Handy wird zusätzlich eine
 * Test-Person für die eine Person angelegt, damit der TV allein genügt.
 * Normale Partien bleiben unberührt (testmodus bleibt false).
 */
export function startTestRound(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
  random: () => number = Math.random,
  terms: readonly ActivityTerm[] = ACTIVITY_TERMS,
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur der Fernseher startet die Testrunde.");
  if (room.phase !== "lobby") throw new Error("Die Partie läuft schon.");
  if (room.players.some((player) => istTestName(player.id))) {
    throw new Error("Die Testrunde läuft schon.");
  }
  if (room.players.length > 1) throw new Error("Die Testrunde geht nur mit einer Person.");
  const teams = room.teams.length >= 2 ? room.teams : ACTIVITY_DEFAULT_TEAMS.map((name, index) => makeTeam(index, name));
  let players = room.players.map((player, index) => ({
    ...player,
    teamId: player.teamId && teams.some((team) => team.id === player.teamId) ? player.teamId : teams[0]!.id,
    figur: player.figur ?? activityFigurForIndex(index),
    farbe: player.farbe ?? activityFarbeForIndex(index),
    bereit: true,
  }));
  if (players.length === 0) {
    players = [
      {
        id: ACTIVITY_TEST_SPIELER_ID,
        name: "Test",
        guest: false,
        teamId: teams[0]!.id,
        figur: activityFigurForIndex(0),
        farbe: activityFarbeForIndex(0),
        feld: 0,
        punkte: 0,
        bereit: true,
        joinedAt: now,
        lastSeenAt: now,
      },
    ];
  }
  const mensch = players[0]!;
  const gegnerTeam = teams.find((team) => team.id !== mensch.teamId) ?? teams[1]!;
  const bot: ActivityPlayer = {
    id: ACTIVITY_TEST_BOT_ID,
    name: "Test-Person",
    guest: false,
    teamId: gegnerTeam.id,
    figur: activityFigurForIndex(1),
    farbe: activityFarbeForIndex(1),
    feld: 0,
    punkte: 0,
    bereit: true,
    joinedAt: now,
    lastSeenAt: now,
  };
  const prepared: ActivityRoom = {
    ...room,
    teams,
    players: [...players, bot],
    hold: false,
    testmodus: true,
    testBotId: ACTIVITY_TEST_BOT_ID,
    turnMs: ACTIVITY_TEST_TURN_MS,
  };
  const started = startActivity(prepared, actorId, now, random, terms);
  const erster = started.players.find((player) => player.teamId === started.teamId);
  return {
    ...started,
    party: true,
    zielPunkte: ACTIVITY_TEST_ZIEL,
    turnMs: ACTIVITY_TEST_TURN_MS,
    turnEndsAt: started.turnStartedAt !== null ? started.turnStartedAt + ACTIVITY_TEST_TURN_MS : started.turnEndsAt,
    presenterId: erster?.id ?? started.presenterId,
    testmodus: true,
    testBotId: ACTIVITY_TEST_BOT_ID,
  };
}

/**
 * TV-Bedienung der Testrunde (Pfeiltasten/OK): Erraten, Nächste Karte, Jury-
 * Stimme der Gegenrolle und Weiter im Zwischenstand. Nur im Testmodus.
 */
export function testActivityAction(
  room: ActivityRoom,
  actorId: string,
  action: string,
  now: number = Date.now(),
): ActivityRoom {
  if (room.testmodus !== true) throw new Error("Das ist keine Testrunde.");
  const istHost = actorId === room.hostId;
  const istMensch = !istHost && room.players.some((player) => player.id === actorId && !istTestName(player.id));
  // Die eine echte Person darf die Testrunde auch am Handy weiterführen und
  // beenden; alles andere (Erraten, Jury am TV) bleibt beim Fernseher.
  if (!istHost && !(istMensch && (action === "weiter" || action === "zurLobby"))) {
    throw new Error("Nur der Fernseher leitet die Testrunde.");
  }
  if (action === "erraten") {
    if (room.phase !== "spiel" || !room.term) throw new Error("Gerade läuft kein Begriff.");
    if (room.jury) throw new Error("Die Jury entscheidet schon.");
    if (!room.presenterId) throw new Error("Gerade zeigt niemand.");
    return errateActivity(room, room.presenterId, now, room.term.id);
  }
  if (action === "weiter") {
    if (room.phase === "zug_ende") return nextActivityTurn(room, room.hostId, now);
    if (room.phase === "spiel" && room.term && room.presenterId) {
      return answerActivity(room, room.presenterId, "weiter", now, room.term.id);
    }
    throw new Error("Gerade geht es nicht weiter.");
  }
  if (action === "juryOk" || action === "juryVerstoss") {
    const jury = room.jury;
    if (!jury) throw new Error("Gerade entscheidet keine Jury.");
    const voter = jury.eligible.find((id) => !jury.votes.some((entry) => entry.playerId === id));
    if (!voter) throw new Error("Keine Stimme mehr offen.");
    return voteActivityJury(room, voter, action === "juryOk" ? "ok" : "verstoss", now, jury.term.id);
  }
  if (action === "zurLobby") return endTestRound(room, room.hostId, now);
  throw new Error("Diese Test-Aktion gibt es nicht.");
}

/** Testrunde beenden: zurück in die Lobby, Test-Personen und Punkte entfernen. */
export function endTestRound(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur der Fernseher beendet die Testrunde.");
  if (room.testmodus !== true) throw new Error("Das ist keine Testrunde.");
  if (room.phase !== "ergebnis") throw new Error("Die Testrunde läuft noch.");
  const teams = room.teams.map((team) => ({ ...team, score: 0 }));
  const menschen = room.players
    .filter((player) => !istTestName(player.id))
    .map((player, index) => ({
      ...player,
      teamId: teams[index]?.id ?? teams[0]?.id ?? null,
      figur: player.figur ?? activityFigurForIndex(index),
      farbe: player.farbe ?? activityFarbeForIndex(index),
      feld: 0,
      punkte: 0,
      bereit: true,
    }));
  return {
    ...room,
    teams,
    players: menschen,
    phase: "lobby",
    round: 0,
    turnIndex: 0,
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
    schlusszug: null,
    results: [],
    winnerIds: [],
    winnerPlayerId: null,
    nextAt: null,
    finished: false,
    closed: false,
    hold: true,
    step: null,
    die: null,
    move: null,
    turnPlayerId: null,
    termPunkte: 0,
    event: null,
    jury: null,
    pauseTerm: null,
    pausePresenterId: null,
    risiko: null,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    verstoesse: [],
    party: false,
    turnMs: ACTIVITY_TURN_MS,
    zielPunkte: ACTIVITY_PARTY_ZIEL,
    testmodus: false,
    testBotId: null,
    stats: emptyStats(),
    phaseAt: now,
    updatedAt: now,
  };
}

/** Zeitgesteuerte Züge der Testrunde: Gegenrolle zeigt und stimmt von selbst. */
export function activityTestAdvance(room: ActivityRoom, now: number = Date.now()): ActivityRoom {
  if (room.testmodus !== true || room.phase !== "spiel" || room.closed) return room;
  const bot = room.players.find((player) => player.id === room.testBotId);
  if (room.jury) {
    if (!bot || !room.jury.eligible.includes(bot.id)) return room;
    if (room.jury.votes.some((entry) => entry.playerId === bot.id)) return room;
    if (now < room.jury.startedAt + ACTIVITY_TEST_BOT_VOTE_MS) return room;
    try {
      return voteActivityJury(room, bot.id, "ok", now, room.jury.term.id);
    } catch {
      return room;
    }
  }
  if (!room.term) return room;
  if (!room.presenterId) {
    const kandidaten = room.players.filter((player) => player.teamId === room.teamId);
    const presenter = kandidaten.find((player) => player.id === room.testBotId) ?? kandidaten[0];
    if (!presenter) return room;
    return { ...room, presenterId: presenter.id, updatedAt: now };
  }
  if (bot && room.presenterId === bot.id) {
    const seit = room.termShownAt ?? room.turnStartedAt ?? now;
    if (now < seit + ACTIVITY_TEST_BOT_DELAY_MS) return room;
    if (room.turnEndsAt !== null && now >= room.turnEndsAt) return room;
    try {
      if ((room.currentTurn?.terms ?? 0) === 0) {
        return errateActivity(room, bot.id, now, room.term.id);
      }
      return answerActivity(room, bot.id, "weiter", now, room.term.id);
    } catch {
      return room;
    }
  }
  return room;
}

function activityTestDueAt(room: ActivityRoom): number | null {
  if (room.testmodus !== true || room.phase !== "spiel" || room.closed) return null;
  if (room.jury) {
    const bot = room.players.find((player) => player.id === room.testBotId);
    if (!bot || !room.jury.eligible.includes(bot.id)) return null;
    if (room.jury.votes.some((entry) => entry.playerId === bot.id)) return null;
    return room.jury.startedAt + ACTIVITY_TEST_BOT_VOTE_MS;
  }
  if (!room.term) return null;
  if (!room.presenterId) return room.updatedAt;
  if (room.presenterId === room.testBotId) {
    return (room.termShownAt ?? room.turnStartedAt ?? room.updatedAt) + ACTIVITY_TEST_BOT_DELAY_MS;
  }
  return null;
}

export function setActivityModus(
  room: ActivityRoom,
  actorId: string,
  modus: ActivityModus,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person wählt den Modus.");
  if (room.phase !== "lobby") throw new Error("Der Modus lässt sich nur in der Lobby wählen.");
  if (!ACTIVITY_MODUS_OPTIONS.includes(modus)) throw new Error("Unbekannter Modus.");
  return {
    ...room,
    modus,
    modusGewaehlt: true,
    turnMs: modus === "blitz" ? ACTIVITY_BLITZ_TURN_MS : room.turnMs === ACTIVITY_BLITZ_TURN_MS ? ACTIVITY_TURN_MS : room.turnMs,
    updatedAt: now,
  };
}

/** Lobby: Zähl-Regel wählen (Felder = Punkte oder 1 Punkt pro Begriff). */
export function setActivityZaehlung(
  room: ActivityRoom,
  actorId: string,
  zaehlung: ActivityZaehlung,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person wählt die Zähl-Regel.");
  if (room.phase !== "lobby") throw new Error("Die Zähl-Regel lässt sich nur in der Lobby wählen.");
  if (!ACTIVITY_ZAEHLUNG_OPTIONS.includes(zaehlung)) throw new Error("Unbekannte Zähl-Regel.");
  return { ...room, zaehlung, updatedAt: now };
}

/** Lobby: Offene Runden (Buzzer) aktivieren oder deaktivieren. */
export function setActivityOffeneRunden(
  room: ActivityRoom,
  actorId: string,
  enabled: boolean,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person schaltet die Offenen Runden.");
  if (room.phase !== "lobby") throw new Error("Das lässt sich nur in der Lobby wählen.");
  return { ...room, offeneRunden: enabled === true, updatedAt: now };
}

/** Lobby: In der Pause zeigt die Bühne, welcher Begriff gesucht war (Standard an). */
export function setActivityPauseAufloesung(
  room: ActivityRoom,
  actorId: string,
  enabled: boolean,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur die Gastgeber-Person schaltet die Pausenauflösung.");
  if (room.phase !== "lobby") throw new Error("Das lässt sich nur in der Lobby wählen.");
  return { ...room, pauseAufloesung: enabled === true, updatedAt: now };
}

/**
 * Startet die Brettrunde: Figuren stehen auf Start. Klassik beginnt mit der
 * Risikowahl (3/4/5) ohne Würfel; Solo und Blitz würfeln am Handy.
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
  const usedIds = room.usedIds.length >= BEGRIFF_TERMS.length ? [] : room.usedIds;
  const deck =
    room.modus === "klassik"
      ? begriffDeck(random, usedIds)
      : activityDeck(terms, random);
  return {
    ...room,
    teams: activeTeams.map((team) => ({
      ...team,
      score: 0,
      feld: 0,
      figur: team.figur ?? ACTIVITY_SALON[room.teams.findIndex((entry) => entry.id === team.id)]?.figur ?? null,
    })),
    players: order.map((player) => ({
      ...player,
      feld: 0,
      punkte: 0,
      bereit: true,
      lateJoin: false,
      joinCycle: undefined,
    })),
    phase: "spiel",
    step: room.modus === "klassik" ? "risiko" : "wurf",
    die: null,
    move: null,
    turnPlayerId: first.id,
    teamId: first.teamId,
    deck,
    deckIndex: 0,
    term: null,
    termPunkte: 0,
    event: null,
    presenterId: null,
    // Activity spielt ohne Rundenlimit: die Runden-Einstellung gilt nur noch
    // für andere Spiele und wird hier nicht mehr ausgewertet.
    round: 1,
    turnIndex: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    schlusszug: null,
    results: [],
    winnerIds: [],
    winnerPlayerId: null,
    finished: false,
    closed: false,
    hold: false,
    nextAt: null,
    risiko: null,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    verstoesse: [],
    jokerUsedBy: [],
    usedIds,
    stats: emptyStats(),
    turnMs: room.modus === "blitz" ? ACTIVITY_BLITZ_TURN_MS : room.turnMs,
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
  const ziel = activityZielIndex(room);
  const from = activityTeamFeld(room, player.teamId ?? room.teamId);
  // Kein Umlauf: Wer das Ziel erreicht oder überschreitet, bleibt auf dem Ziel
  // stehen und gewinnt sofort. Der Überschuss wird nicht zurückgezählt.
  const to = Math.min(ziel, from + die);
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

/**
 * Zieht den ersten passenden Begriff ab `deckIndex`; jeder Begriff kommt nur
 * einmal. `usedIds` gilt pro Lobby und wird erst zurückgesetzt, wenn der
 * komplette Durchlauf verbraucht ist.
 */
function drawBoardTerm(
  room: ActivityRoom,
  category: ActivityCategory | null,
  stufe?: ActivityRisiko,
  excludeId?: string,
): { term: ActivityTerm; deck: ActivityTerm[]; deckIndex: number; usedIds: string[] } | null {
  const passt = (entry: ActivityTerm | undefined): entry is ActivityTerm =>
    !!entry &&
    entry.id !== excludeId &&
    (category === null || entry.category === category) &&
    (stufe === undefined || entry.stufe === stufe);
  const find = (from: number, used: readonly string[]) => {
    for (let index = from; index < room.deck.length; index += 1) {
      const entry = room.deck[index];
      if (!passt(entry)) continue;
      if (used.includes(entry.id)) continue;
      return index;
    }
    return -1;
  };
  let usedIds = [...room.usedIds];
  let index = find(room.deckIndex, usedIds);
  if (index < 0 && room.deckIndex > 0) index = find(0, usedIds);
  if (index < 0) {
    // Kompletter Durchlauf: erst jetzt fängt der Duplikat-Schutz von vorn an.
    usedIds = [];
    index = find(room.deckIndex, usedIds);
    if (index < 0) index = find(0, usedIds);
  }
  if (index < 0) return null;
  const entry = room.deck[index]!;
  const deck = [...room.deck];
  const first = deck[room.deckIndex];
  if (first) {
    deck[room.deckIndex] = entry;
    deck[index] = first;
  }
  if (!usedIds.includes(entry.id)) usedIds.push(entry.id);
  return { term: entry, deck, deckIndex: room.deckIndex + 1, usedIds };
}

/** Admin-Handy: erstes verbundenes Handy (nicht Testrolle, nicht Gast ohne Handy). */
export function activityAdminPlayerId(room: ActivityRoom): string | null {
  return (
    [...room.players]
      .filter((player) => !istTestName(player.id) && player.ohneHandy !== true)
      .sort((a, b) => a.joinedAt - b.joinedAt)[0]?.id ?? null
  );
}

/** Klassik: Steht das Team am Zug auf einem Offene-Runde-Feld? */
function klassikOffeneRunde(room: ActivityRoom): boolean {
  if (room.modus !== "klassik" || room.offeneRunden !== true || !room.teamId) return false;
  const feld = activityTeamFeld(room, room.teamId);
  return activityFeldTyp(feld, activityBrettLaengeForRoom(room)) === "doppel";
}

/** Ruhige 1,8-s-Ankündigung vor der Offene-Runde-Karte. */
function starteOffenAnkuendigung(room: ActivityRoom, now: number): ActivityRoom {
  return {
    ...room,
    step: "offen",
    risiko: null,
    offeneRunde: false,
    term: null,
    termPunkte: 0,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    event: null,
    presenterId: null,
    currentTurn: null,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    nextAt: now + ACTIVITY_OFFEN_MS,
    phaseAt: now,
    updatedAt: now,
  };
}

/** Klassik-Zugbeginn: Offene Runde auf dem Doppel-Feld, sonst normale Risikowahl. */
function beginneKlassikZug(room: ActivityRoom, now: number): ActivityRoom {
  return klassikOffeneRunde(room) ? starteOffenAnkuendigung(room, now) : room;
}

/** Öffentlich für Runtime/Test-Seams: prüft den Zugbeginn auf ein Offene-Runde-Feld. */
export function activityBeginneZug(room: ActivityRoom, now: number = Date.now()): ActivityRoom {
  return room.phase === "spiel" && room.modus === "klassik" && room.step === "risiko"
    ? beginneKlassikZug(room, now)
    : room;
}

function clearBoardCard(room: ActivityRoom): ActivityRoom {
  return {
    ...room,
    term: null,
    termPunkte: 0,
    risiko: null,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    event: null,
    presenterId: null,
    currentTurn: null,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    nextAt: null,
    aufloesung: null,
  };
}

/** Öffnet die Begriffskarte für das Feld, auf dem die Figur stehen geblieben ist. */
function startBoardCard(room: ActivityRoom, now: number): ActivityRoom {
  const move = room.move;
  const typ = move ? activityFeldTyp(move.to) : null;
  if (
    !move ||
    (room.modus !== "blitz" &&
      typ !== "zeichnen" &&
      typ !== "pantomime" &&
      typ !== "beschreiben" &&
      typ !== "doppel")
  ) {
    return finishBoardTurn(room, now);
  }
  const blitz = room.modus === "blitz";
  const category: ActivityCategory | null =
    !blitz && (typ === "zeichnen" || typ === "pantomime" || typ === "beschreiben")
      ? typ
      : null;
  const drawn = drawBoardTerm(room, category);
  if (!drawn) return finishBoardTurn(room, now);
  const termPunkte = typ === "doppel" || blitz ? 2 : 1;
  return {
    ...room,
    step: "karte",
    term: drawn.term,
    deck: drawn.deck,
    deckIndex: drawn.deckIndex,
    usedIds: drawn.usedIds,
    termPunkte,
    offeneRunde: blitz && typ !== "doppel" && room.offeneRunden,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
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

const DARSTELLUNGEN: readonly ActivityCategory[] = ["zeichnen", "pantomime", "beschreiben"];

/**
 * Klassik: Das Team wählt vor dem Aufdecken Risiko 3, 4 oder 5 (= Punkte und
 * Schritte bei Erfolg). Der Server zieht einen Begriff der passenden Stufe und
 * bestimmt die Darstellungsart (Pflicht: Zeichnen, Pantomime oder Beschreiben).
 */
export function waehleRisiko(
  room: ActivityRoom,
  playerId: string,
  risiko: number,
  now: number = Date.now(),
  random: () => number = Math.random,
): ActivityRoom {
  if (room.phase !== "spiel" || room.step !== "risiko") {
    throw new Error("Gerade wartet keine Risikowahl.");
  }
  if (room.modus !== "klassik") throw new Error("Risiko gibt es nur im Klassik-Modus.");
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  if (player.id !== room.turnPlayerId) {
    throw new Error("Nur der Darsteller wählt die Risikostufe.");
  }
  if (risiko !== 3 && risiko !== 4 && risiko !== 5) {
    throw new Error("Wähle 3, 4 oder 5 Punkte.");
  }
  const stufe = risiko as ActivityRisiko;
  const darstellung =
    DARSTELLUNGEN[Math.min(DARSTELLUNGEN.length - 1, Math.floor(random() * DARSTELLUNGEN.length))] ??
    "beschreiben";
  const drawn = drawBoardTerm(room, darstellung, stufe);
  if (!drawn) throw new Error("Kein Begriff für diese Stufe und Art gefunden.");
  const term: ActivityTerm = { ...drawn.term, category: darstellung };
  return {
    ...room,
    step: "karte",
    risiko: stufe,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    term,
    deck: drawn.deck,
    deckIndex: drawn.deckIndex,
    usedIds: drawn.usedIds,
    termPunkte: stufe,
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

/** Öffnet die Karte der Offenen Runde mit 6 Punkten nach der Ankündigung. */
function starteOffeneRundeKarte(room: ActivityRoom, now: number, random: () => number = Math.random): ActivityRoom {
  const darstellung =
    DARSTELLUNGEN[Math.min(DARSTELLUNGEN.length - 1, Math.floor(random() * DARSTELLUNGEN.length))] ??
    "beschreiben";
  const drawn = drawBoardTerm(room, darstellung, 5);
  if (!drawn) return finishBoardTurn(room, now);
  const term: ActivityTerm = { ...drawn.term, category: darstellung };
  return {
    ...room,
    step: "karte",
    risiko: null,
    offeneRunde: true,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    term,
    deck: drawn.deck,
    deckIndex: drawn.deckIndex,
    usedIds: drawn.usedIds,
    termPunkte: 6,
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

/**
 * Offene Runde: Nur ein anderes Team darf buzzern. Der Server speichert den
 * ersten Zeitstempel; jeder weitere Druck wird abgewiesen und ist 3 s gesperrt.
 */
export function buzzActivity(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
  fuerTeamId: string | null = null,
): ActivityRoom {
  if (room.phase !== "spiel" || room.step !== "karte" || !room.offeneRunde) {
    throw new Error("Gerade läuft keine Offene Runde.");
  }
  if (room.offeneRunden !== true) throw new Error("Offene Runden sind ausgeschaltet.");
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  if (room.buzzer) throw new Error(`${room.buzzer.playerName} war zuerst.`);

  let teamId = player.teamId;
  let vertretung = false;
  const zielTeamId = typeof fuerTeamId === "string" && fuerTeamId.length > 0 ? fuerTeamId : null;
  if (zielTeamId) {
    if (player.id !== activityAdminPlayerId(room)) {
      throw new Error("Nur das Admin-Handy buzzert stellvertretend.");
    }
    const zielTeam = room.teams.find((team) => team.id === zielTeamId);
    if (!zielTeam) throw new Error("Das Team gibt es nicht.");
    const aktivesHandy = room.players.some(
      (entry) =>
        entry.teamId === zielTeam.id &&
        entry.ohneHandy !== true &&
        now - entry.lastSeenAt <= ACTIVITY_OFFLINE_MS,
    );
    if (aktivesHandy) throw new Error("Dieses Team hat ein eigenes Handy.");
    teamId = zielTeam.id;
    vertretung = true;
  }
  if (player.id === room.presenterId || player.id === room.turnPlayerId) {
    throw new Error("Der Darsteller buzzert nicht.");
  }
  if (teamId && room.buzzerGesperrt.includes(teamId)) {
    throw new Error("Dieses Team ist für diese Karte gesperrt.");
  }
  const team = room.teams.find((entry) => entry.id === teamId) ?? null;
  const rest =
    room.turnEndsAt !== null ? Math.max(0, room.turnEndsAt - now) : (room.buzzerRestMs ?? 0);
  return {
    ...room,
    buzzer: {
      playerId: player.id,
      playerName: player.name,
      teamId,
      teamName: team?.name ?? null,
      vertretung,
      at: now,
    },
    buzzerRestMs: rest,
    // Die Uhr bleibt auf dem eingefrorenen Endzeitpunkt stehen; activityDueAt
    // feuert während des Buzzers nicht, sondern wartet auf Richtig/Falsch.
    turnEndsAt: now + rest,
    buzzerSperreBis: null,
    phaseAt: now,
    updatedAt: now,
  };
}

/**
 * Entscheidung nach einem Buzzer: Der TV oder der Darsteller entscheidet.
 * Der erste serverseitige Treffer zählt; ein zweiter Aufruf findet keinen Buzzer mehr.
 */
export function buzzerWertungActivity(
  room: ActivityRoom,
  actorId: string,
  outcome: "richtig" | "falsch",
  now: number = Date.now(),
): ActivityRoom {
  if (room.phase !== "spiel" || room.step !== "karte" || !room.offeneRunde) {
    throw new Error("Gerade läuft keine Offene Runde.");
  }
  if (actorId !== room.hostId && actorId !== room.presenterId) {
    throw new Error("Nur TV oder Darsteller entscheiden über den Buzzer.");
  }
  const buzzer = room.buzzer;
  if (!buzzer) throw new Error("Es hat noch niemand gebuzzert.");
  if (outcome !== "richtig" && outcome !== "falsch") {
    throw new Error("Unbekannte Buzzer-Wertung.");
  }
  if (!room.term) throw new Error("Gerade läuft kein Begriff.");
  const base: ActivityRoom = {
    ...room,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerRestMs: null,
    turnEndsAt: null,
    nextAt: null,
    phaseAt: now,
    updatedAt: now,
  };
  const presenterId = room.turnPlayerId ?? room.presenterId;
  const presenterTeam = presenterId ? teamFuerSpieler(room, presenterId) : null;
  if (outcome === "falsch") {
    const teamId = buzzer.teamId;
    const gesperrt =
      teamId && !room.buzzerGesperrt.includes(teamId)
        ? [...room.buzzerGesperrt, teamId]
        : [...room.buzzerGesperrt];
    const rest = Math.max(0, room.buzzerRestMs ?? 0);
    const weiter: ActivityRoom = { ...base, buzzerGesperrt: gesperrt, turnEndsAt: now + rest };
    const offen = room.players.some(
      (entry) =>
        entry.id !== room.presenterId &&
        entry.id !== room.turnPlayerId &&
        !gesperrt.includes(entry.teamId ?? ""),
    );
    if (rest <= 0 || !offen) {
      // Echtes Zugende der Offenen Runde: Begriff jetzt für alle enthüllen.
      const pTeam = presenterTeam?.id ?? room.teamId;
      const feld = presenterTeam ? activityTeamFeld(room, pTeam) : 0;
      return starteAufloesung(
        { ...weiter, offeneRunde: false, presenterId: presenterId ?? room.presenterId },
        {
          art: "verstoss",
          outcome: rest <= 0 ? "zeit" : "falsch",
          actorId: presenterId ?? room.presenterId,
          teamId: pTeam,
          presenterId: presenterId ?? room.presenterId,
          term: room.term,
          category: room.term.category,
          vonFeld: feld,
          zielFeld: feld,
          schritte: 0,
          punkte: 0,
          gold: false,
          sieg: false,
          gewinnerId: null,
          naechster: "weiter",
        },
        now,
      );
    }
    return weiter;
  }
  const ziel = activityZielIndex(room);
  const teamId = buzzer.teamId ?? room.teamId;
  const vorher = activityTeamFeld(room, teamId);
  const feld = Math.min(ziel, vorher + 6);
  const stand = setzeTeamFeld(room, teamId, feld, 6);
  const gewinner =
    room.players.find((entry) => entry.id === buzzer.playerId && entry.teamId === teamId) ??
    room.players.find((entry) => entry.teamId === teamId && entry.ohneHandy !== true) ??
    room.players.find((entry) => entry.teamId === teamId) ??
    room.players.find((entry) => entry.id === buzzer.playerId);
  const sieg = feld >= ziel;
  const gewinnerId = gewinner?.id ?? buzzer.playerId;
  return starteAufloesung(
    {
      ...base,
      teams: stand.teams,
      players: stand.players,
      offeneRunde: false,
      presenterId: presenterId ?? room.presenterId,
      risiko: room.risiko,
    },
    {
      art: "ok",
      outcome: "richtig",
      actorId: gewinnerId,
      teamId,
      presenterId: presenterId ?? room.presenterId,
      term: room.term,
      category: room.term.category,
      vonFeld: vorher,
      zielFeld: feld,
      schritte: 6,
      punkte: 6,
      // 6-Punkte-Steal bekommt immer den goldenen Funkenregen.
      gold: true,
      sieg,
      gewinnerId: sieg ? gewinnerId : null,
      naechster: sieg ? "ergebnis" : "weiter",
    },
    now,
  );
}

/** Joker: 1× pro Partie pro Team (Klassik) bzw. Figur (Solo/Blitz). */
export function jokerActivity(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
): ActivityRoom {
  if (room.phase !== "spiel" || room.step !== "karte" || !room.term) {
    throw new Error("Gerade liegt keine Begriffskarte.");
  }
  const player = activityPlayer(room, playerId);
  if (!player) throw new Error("Du bist nicht in dieser Runde.");
  if (room.modus === "klassik") {
    if (player.teamId !== room.teamId) throw new Error("Der Joker gehört dem Team am Zug.");
  } else if (player.id !== room.turnPlayerId) {
    throw new Error("Nur die Person am Zug nutzt den Joker.");
  }
  const key = room.modus === "klassik" ? `team:${room.teamId}` : `player:${playerId}`;
  if (room.jokerUsedBy.includes(key)) throw new Error("Joker ist für diese Partie verbraucht.");
  const stufe = room.modus === "klassik" ? (room.risiko ?? undefined) : undefined;
  const jokerCategory =
    room.modus === "klassik" ? null : room.modus === "blitz" ? null : room.term.category;
  const drawn = drawBoardTerm(room, jokerCategory, stufe, room.term.id);
  if (!drawn) throw new Error("Kein Tauschbegriff gefunden.");
  const term: ActivityTerm = {
    ...drawn.term,
    category: room.term.category,
  };
  return {
    ...room,
    term,
    deck: drawn.deck,
    deckIndex: drawn.deckIndex,
    usedIds: drawn.usedIds,
    termShownAt: now,
    jokerUsedBy: [...room.jokerUsedBy, key],
    phaseAt: now,
    updatedAt: now,
  };
}

/** TV-Notfall: Verstoß in einer offenen Jury (sonst gibt es keinen Wertungsschritt mehr). */
export function verstossActivity(
  room: ActivityRoom,
  actorId: string,
  now: number = Date.now(),
): ActivityRoom {
  return ueberschreibeJuryActivity(room, actorId, "verstoss", now);
}

/** Kurze Ansage eines Sonderfelds am TV, direkt nach der Ruhe auf dem Feld. */
function startBoardEvent(room: ActivityRoom, now: number): ActivityRoom {
  const move = room.move;
  const typ = move ? activityFeldTyp(move.to) : null;
  if (!move || !typ || (typ !== "ereignis" && typ !== "pech" && typ !== "bonus")) {
    return finishBoardTurn(room, now);
  }
  const feld = move.to;
  const teamId = teamFuerSpieler(room, move.playerId)?.id ?? room.teamId;
  const laenge = activityBrettLaengeForRoom(room);
  const ziel = activityZielIndex(room);
  const ordinal = activityFeldOrdinal(feld, laenge);
  let teamStand = room;
  let text: string;
  let action: "nochmal" | "weiter" = "weiter";
  if (typ === "ereignis") {
    if (ordinal % 2 === 0) {
      teamStand = setzeTeamFeld(room, teamId, Math.min(ziel, feld + 1));
      text = "Ereignis: Ein Feld vor.";
    } else {
      text = "Ereignis: Nochmal würfeln.";
      action = "nochmal";
    }
  } else if (typ === "bonus") {
    if (ordinal === 1) {
      teamStand = setzeTeamFeld(room, teamId, Math.min(ziel, feld + 1));
      text = "Bonus: Ein Feld vor.";
    } else {
      teamStand = setzeTeamFeld(room, teamId, feld, 1);
      text = "Bonus: Ein Punkt dazu.";
    }
  } else {
    if (ordinal % 2 === 0) {
      teamStand = setzeTeamFeld(room, teamId, feld, -1);
      text = "Pech: Ein Punkt ab.";
    } else {
      teamStand = setzeTeamFeld(room, teamId, Math.max(0, feld - 1));
      text = "Pech: Ein Feld zurück.";
    }
  }
  return {
    ...room,
    teams: teamStand.teams,
    players: teamStand.players,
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
function finishBoardWin(
  room: ActivityRoom,
  playerId: string,
  now: number,
  zug: { die: number | null; schritte: number | null; feld: number | null } = {
    die: null,
    schritte: null,
    feld: null,
  },
): ActivityRoom {
  const ziel = activityZielIndex(room);
  const team = teamFuerSpieler(room, playerId);
  const gewinnerName =
    team?.name ?? room.players.find((player) => player.id === playerId)?.name ?? "Jemand";
  const stand = setzeTeamFeld(room, team?.id ?? room.teamId, ziel);
  return {
    ...room,
    teams: stand.teams,
    schlusszug: {
      art: "brett",
      name: gewinnerName,
      die: zug.die,
      schritte: zug.schritte,
      feld: zug.feld ?? ziel,
      punkte: null,
    },
    players: stand.players.map((player) =>
      player.teamId === team?.id ? { ...player, feld: ziel } : player,
    ),
    phase: "ergebnis",
    finished: true,
    step: null,
    aufloesung: null,
    jury: null,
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

function allIndexOf(list: ActivityPlayer[], playerId: string | null): number {
  if (!playerId) return -1;
  return list.findIndex((player) => player.id === playerId);
}

/** Nach der Ruhe: nächster Zug – ohne Rundenlimit, Klassik teamweise, sonst Person für Person. */
function finishBoardTurn(room: ActivityRoom, now: number): ActivityRoom {
  const alle = room.players;
  // Spät Beigetretene kommen erst im nächsten Umlauf dran: der laufende Zug
  // und die übrigen Personen dieser Runde bleiben unangetastet.
  const offen = alle.filter(
    (player) =>
      player.lateJoin !== true ||
      player.joinCycle === undefined ||
      player.joinCycle < room.turnIndex,
  );
  const order = offen.length > 0 ? offen : alle;
  const currentIdx = allIndexOf(alle, room.turnPlayerId);
  const currentOffenIdx = order.findIndex((player) => player.id === room.turnPlayerId);
  if (alle.length === 0 || currentIdx < 0) {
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
      risiko: null,
      offeneRunde: false,
      buzzer: null,
      buzzerSperreBis: null,
      buzzerGesperrt: [],
      buzzerRestMs: null,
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
  let nextPlayer: ActivityPlayer;
  if (room.modus === "klassik") {
    const teams = room.teams.filter((team) =>
      order.some((player) => player.teamId === team.id),
    );
    const teamList = teams.length >= 2 ? teams : room.teams;
    const currentTeamIdx = teamList.findIndex((team) => team.id === room.teamId);
    const nextTeam = teamList[(currentTeamIdx + 1) % teamList.length] ?? teamList[0]!;
    const members = order.filter((player) => player.teamId === nextTeam.id);
    const alleMember = alle.filter((player) => player.teamId === nextTeam.id);
    const pool = members.length > 0 ? members : alleMember;
    nextPlayer = pool[(room.turnIndex + 1) % pool.length] ?? pool[0] ?? alle[0]!;
  } else {
    const startIdx = currentOffenIdx >= 0 ? currentOffenIdx : Math.max(0, currentIdx - 1);
    nextPlayer = order[(startIdx + 1) % order.length]!;
  }
  const nextIndex = room.turnIndex + 1;
  const weiter: ActivityRoom = {
    ...room,
    phase: "spiel",
    players: alle.map((player) =>
      player.id === nextPlayer.id && player.lateJoin === true
        ? { ...player, lateJoin: false }
        : player,
    ),
    step: room.modus === "klassik" ? "risiko" : "wurf",
    die: null,
    move: null,
    turnIndex: nextIndex,
    round: 1,
    turnPlayerId: nextPlayer.id,
    teamId: nextPlayer.teamId,
    aufloesung: null,
    jury: null,
    term: null,
    termPunkte: 0,
    risiko: null,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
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
  return room.modus === "klassik" ? beginneKlassikZug(weiter, now) : weiter;
}

function aufloesungDauer(room: ActivityRoom): number {
  return room.reduziert === true
    ? ACTIVITY_AUFLOESUNG_REDUZIERT_MS
    : ACTIVITY_AUFLOESUNG_MS;
}

/** Startet die kurze Auflösungsphase: Begriff bleibt für die Enthüllung erhalten. */
function starteAufloesung(
  room: ActivityRoom,
  daten: Omit<ActivityAufloesung, "startedAt" | "endsAt">,
  now: number,
): ActivityRoom {
  const dauer = aufloesungDauer(room);
  return {
    ...room,
    step: "aufloesung",
    aufloesung: { ...daten, startedAt: now, endsAt: now + dauer },
    jury: null,
    turnEndsAt: null,
    nextAt: null,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerRestMs: null,
    phaseAt: now,
    updatedAt: now,
  };
}

/** TV meldet prefers-reduced-motion; der Server kürzt dann die Auflösungsphase. */
export function setActivityReduziert(
  room: ActivityRoom,
  actorId: string,
  reduziert: boolean,
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur der TV stellt die Bewegung um.");
  if (room.reduziert === reduziert) return room;
  return { ...room, reduziert: reduziert === true, updatedAt: now };
}

/**
 * Einziger serverseitiger Entscheidungspfad für die normale Klassik-Karte:
 * Richtig gibt Risiko-Stufe/Felder, Weiter 0 Punkte. Danach läuft die
 * Auflösungsphase mit Enthüllung und Choreografie; erst dann kommt der nächste Zug.
 */
function wendeKarteAn(
  room: ActivityRoom,
  outcome: "richtig" | "weiter",
  now: number,
  optionen: { juryRestMs?: number | null; grund?: ActivityAufloesung["outcome"] } = {},
): ActivityRoom {
  if (room.phase !== "spiel" || room.step !== "karte" || !room.term) {
    throw new Error("Gerade läuft keine Karte.");
  }
  if (room.jury) throw new Error("Die Jury entscheidet schon.");
  const presenterId = room.turnPlayerId ?? room.presenterId;
  if (!presenterId) throw new Error("Es ist niemand am Zug.");
  const presenter = activityPlayer(room, presenterId);
  const presenterTeam = teamFuerSpieler(room, presenterId);
  const klassik = room.modus === "klassik";
  let players = room.players;
  let teams = room.teams;
  let stats = room.stats;
  let punkte = 0;
  let schritte = 0;
  let vonFeld = klassik
    ? activityTeamFeld(room, presenterTeam?.id ?? room.teamId)
    : Math.max(0, Math.trunc(presenter?.feld ?? 0));
  let zielFeld = vonFeld;
  let sieg = false;
  const basisOutcome: ActivityAufloesung["outcome"] = optionen.grund ?? outcome;

  if (outcome === "richtig") {
    if (klassik) {
      const ziel = activityZielIndex(room);
      schritte = room.risiko ?? Math.max(1, room.termPunkte || 1);
      const zaehlPunkte = room.zaehlung === "felder" ? schritte : 1;
      zielFeld = Math.min(ziel, vonFeld + schritte);
      punkte = schritte;
      const stand = setzeTeamFeld(room, presenterTeam?.id ?? room.teamId, zielFeld, zaehlPunkte);
      teams = stand.teams;
      players = stand.players;
      sieg = zielFeld >= ziel;
      if (!sieg) {
        const dauer = room.turnStartedAt !== null ? Math.max(0, now - room.turnStartedAt) : null;
        stats = {
          correctByPlayer: {
            ...room.stats.correctByPlayer,
            [presenterId]: (room.stats.correctByPlayer[presenterId] ?? 0) + 1,
          },
          fastestTurnMs:
            dauer !== null && (room.stats.fastestTurnMs === null || dauer < room.stats.fastestTurnMs)
              ? dauer
              : room.stats.fastestTurnMs,
          fastestPlayerId:
            dauer !== null && (room.stats.fastestTurnMs === null || dauer < room.stats.fastestTurnMs)
              ? presenterId
              : room.stats.fastestPlayerId,
          highestRisk: schritte > room.stats.highestRisk ? schritte : room.stats.highestRisk,
          highestRiskPlayerId:
            schritte > room.stats.highestRisk ? presenterId : room.stats.highestRiskPlayerId,
        };
      }
    } else {
      punkte = Math.max(1, room.termPunkte || 1);
      schritte = 0;
      players = room.players.map((player) =>
        player.id === presenterId ? { ...player, punkte: (player.punkte ?? 0) + punkte } : player,
      );
      zielFeld = vonFeld;
      const dauer = room.turnStartedAt !== null ? Math.max(0, now - room.turnStartedAt) : null;
      stats = {
        correctByPlayer: {
          ...room.stats.correctByPlayer,
          [presenterId]: (room.stats.correctByPlayer[presenterId] ?? 0) + 1,
        },
        fastestTurnMs:
          dauer !== null && (room.stats.fastestTurnMs === null || dauer < room.stats.fastestTurnMs)
            ? dauer
            : room.stats.fastestTurnMs,
        fastestPlayerId:
          dauer !== null && (room.stats.fastestTurnMs === null || dauer < room.stats.fastestTurnMs)
            ? presenterId
            : room.stats.fastestPlayerId,
        highestRisk: room.stats.highestRisk,
        highestRiskPlayerId: room.stats.highestRiskPlayerId,
      };
    }
  }

  const restMs = optionen.juryRestMs ?? null;
  const gold = outcome === "richtig" && klassik && restMs !== null && restMs <= 5000;
  return starteAufloesung(
    {
      ...room,
      teams,
      players,
      stats,
      term: room.term,
      termPunkte: room.termPunkte,
      risiko: room.risiko,
      presenterId,
    },
    {
      art: outcome === "richtig" ? "ok" : "verstoss",
      outcome: basisOutcome,
      actorId: presenterId,
      teamId: presenterTeam?.id ?? room.teamId,
      presenterId,
      term: room.term,
      category: room.term.category,
      vonFeld,
      zielFeld,
      schritte,
      punkte,
      gold,
      sieg,
      gewinnerId: sieg ? presenterId : null,
      naechster: sieg ? "ergebnis" : "weiter",
    },
    now,
  );
}

/**
 * „Fertig“ am Handy: 0 Punkte ohne Jury, ohne Bestätigung; danach läuft die
 * Auflösung mit Enthüllung und der nächste Zug beginnt.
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
  if (room.offeneRunde) {
    throw new Error("In der Offenen Runde entscheidet der Buzzer.");
  }
  if (room.jury) throw new Error("Die Jury entscheidet schon.");
  return wendeKarteAn(room, "weiter", now, { grund: "fertig" });
}

/** Ruhiger TV-Override während einer offenen Jury (nur Host, nur Notfall). */
export function ueberschreibeJuryActivity(
  room: ActivityRoom,
  actorId: string,
  outcome: "ok" | "verstoss",
  now: number = Date.now(),
): ActivityRoom {
  if (actorId !== room.hostId) throw new Error("Nur der TV greift in die Jury ein.");
  const jury = room.jury;
  if (!jury) throw new Error("Gerade entscheidet keine Jury.");
  if (outcome !== "ok" && outcome !== "verstoss") throw new Error("Unbekannter Jury-Entscheid.");
  return loeseJury(room, now, outcome);
}

/** Klassik-Zeitablauf: 0 Punkte, keine Jury, trotzdem Begriff enthüllen. */
function klassikZeitAufloesung(room: ActivityRoom, now: number): ActivityRoom {
  const presenterId = room.turnPlayerId ?? room.presenterId;
  if (!room.term || !presenterId) return finishBoardTurn(clearBoardCard(room), now);
  const presenterTeam = teamFuerSpieler(room, presenterId);
  const teamId = presenterTeam?.id ?? room.teamId;
  const feld = activityTeamFeld(room, teamId);
  return starteAufloesung(
    { ...room, presenterId, offeneRunde: false, buzzer: null, buzzerRestMs: null },
    {
      art: "verstoss",
      outcome: "zeit",
      actorId: presenterId,
      teamId,
      presenterId,
      term: room.term,
      category: room.term.category,
      vonFeld: feld,
      zielFeld: feld,
      schritte: 0,
      punkte: 0,
      gold: false,
      sieg: false,
      gewinnerId: null,
      naechster: "weiter",
    },
    now,
  );
}

/** Zeitgesteuerte Übergänge: Countdown in der Lobby, Brettlauf, Zuguhr, Zwischenstand. */
export function advanceActivity(room: ActivityRoom, now: number = Date.now()): ActivityRoom {
  const testNext = activityTestAdvance(room, now);
  if (testNext !== room) return testNext;
  if (room.jury) {
    if (now >= room.jury.endsAt) return loeseJury(room, now);
    return room;
  }
  if (room.phase === "spiel" && room.step !== null) {
    if (room.step === "aufloesung" && room.aufloesung && now >= room.aufloesung.endsAt) {
      const a = room.aufloesung;
      const cleared = clearBoardCard(room);
      if (a.naechster === "ergebnis" && a.gewinnerId) {
        return finishBoardWin(cleared, a.gewinnerId, now, {
          die: null,
          schritte: a.schritte,
          feld: a.zielFeld,
        });
      }
      return finishBoardTurn(cleared, now);
    }
    if (room.step === "offen" && room.nextAt !== null && now >= room.nextAt) {
      return starteOffeneRundeKarte(room, now);
    }
    if (room.step === "laufen" && room.move && now >= room.move.endsAt) {
      const move = room.move;
      if (move.to >= activityZielIndex(room)) {
        return finishBoardWin(room, move.playerId, move.endsAt, {
          die: room.die,
          schritte: null,
          feld: activityZielIndex(room),
        });
      }
      const teamId = teamFuerSpieler(room, move.playerId)?.id ?? room.teamId;
      const stand = setzeTeamFeld(room, teamId, move.to);
      return {
        ...room,
        teams: stand.teams,
        players: stand.players,
        step: "feld",
        nextAt: move.endsAt + ACTIVITY_FIELD_HOLD_MS,
        phaseAt: move.endsAt,
        updatedAt: now,
      };
    }
    if (room.step === "feld" && room.nextAt !== null && now >= room.nextAt) {
      const move = room.move;
      const typ = move ? activityFeldTyp(move.to) : null;
      if (room.modus === "blitz") return startBoardCard(room, now);
      if (typ === "zeichnen" || typ === "pantomime" || typ === "beschreiben" || typ === "doppel") {
        return startBoardCard(room, now);
      }
      if (typ === "ereignis" || typ === "pech" || typ === "bonus") {
        return startBoardEvent(room, now);
      }
      return finishBoardTurn(room, now);
    }
    if (room.step === "karte" && !room.buzzer && room.turnEndsAt !== null && now >= room.turnEndsAt) {
      // Klassik: Zeitablauf = 0 Punkte ohne Jury, Figur bleibt stehen; Begriff wird trotzdem enthüllt.
      if (room.modus === "klassik") return klassikZeitAufloesung(room, now);
      const presenterId = room.turnPlayerId ?? room.presenterId;
      if (presenterId && room.term) {
        return oeffneJury(room, presenterId, "zeit", now);
      }
      return finishBoardTurn(clearBoardCard(room), now);
    }
    if (
      room.step === "ereignis" &&
      room.nextAt !== null &&
      now >= room.nextAt
    ) {
      if (room.event?.action === "nochmal") {
        const nochmal: ActivityRoom = {
          ...room,
          step: room.modus === "klassik" ? "risiko" : "wurf",
          die: null,
          move: null,
          event: null,
          term: null,
          termPunkte: 0,
          risiko: null,
          offeneRunde: false,
          buzzer: null,
          buzzerSperreBis: null,
          buzzerGesperrt: [],
          buzzerRestMs: null,
          presenterId: null,
          currentTurn: null,
          turnStartedAt: null,
          turnEndsAt: null,
          termShownAt: null,
          nextAt: null,
          phaseAt: now,
          updatedAt: now,
        };
        return room.modus === "klassik" ? beginneKlassikZug(nochmal, now) : nochmal;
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
    if (room.party === true && room.term && room.presenterId) {
      return oeffneJury(room, room.presenterId, "zeit", now);
    }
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
/**
 * Stimmberechtigt sind nur gegnerische Teams mit aktivem Handy. Im 1v1 ist das
 * die andere Person. Der Darsteller, sein eigenes Team und Teams ohne aktives
 * Handy zählen nicht für das Quorum.
 */
export function activityJuryEligible(
  room: ActivityRoom,
  presenterId: string,
  now: number = Date.now(),
): string[] {
  const presenter = activityPlayer(room, presenterId);
  return room.players
    .filter((player) => {
      if (player.id === presenterId) return false;
      if (presenter?.teamId && player.teamId === presenter.teamId) return false;
      if (player.ohneHandy === true) return false;
      if (now - player.lastSeenAt > ACTIVITY_OFFLINE_MS) return false;
      return true;
    })
    .map((player) => player.id);
}

/**
 * Öffnet die Mehrheits-Jury: Timer stoppt, eligible sind nur gegnerische aktive
 * Handys. Gibt es niemanden, der abstimmen kann, gilt sofort OK.
 */
function oeffneJury(
  room: ActivityRoom,
  presenterId: string,
  cause: "erraten" | "zeit",
  now: number,
): ActivityRoom {
  if (room.jury) throw new Error("Die Jury entscheidet schon.");
  if (room.phase !== "spiel" || !room.term) throw new Error("Gerade läuft kein Begriff.");
  const art: ActivityJury["art"] = room.step === "karte" ? "brett" : "party";
  if (art === "brett" && room.step !== "karte") throw new Error("Gerade liegt keine Karte vor.");
  const presenter = activityPlayer(room, presenterId);
  if (!presenter) throw new Error("Die darstellende Person fehlt.");
  const eligible = activityJuryEligible(room, presenterId, now);
  const restMs = room.turnEndsAt !== null ? Math.max(0, room.turnEndsAt - now) : null;
  const jury: ActivityJury = {
    term: room.term,
    presenterId,
    cause,
    startedAt: now,
    endsAt: now + ACTIVITY_JURY_MS,
    eligible,
    votes: [],
    art,
    restMs,
    verlaengert: false,
  };
  const gestoppt: ActivityRoom = {
    ...room,
    jury,
    presenterId,
    turnEndsAt: now,
    updatedAt: now,
  };
  if (eligible.length === 0) return loeseJury(gestoppt, now);
  return gestoppt;
}

/** „Erraten“ am Handy: öffnet direkt die Mehrheits-Jury; nur Darsteller, nur aktuelle Karte. */
export function errateActivity(
  room: ActivityRoom,
  playerId: string,
  now: number = Date.now(),
  termId?: string,
): ActivityRoom {
  if (room.phase !== "spiel" || !room.term) throw new Error("Gerade läuft kein Zug.");
  if (room.step === "aufloesung") throw new Error("Die Karte ist vorbei.");
  const presenterId = room.step === "karte" ? room.turnPlayerId : room.presenterId;
  if (!presenterId || presenterId !== playerId) throw new Error("Nur die darstellende Person tippt.");
  if (termId !== undefined && termId !== room.term.id) throw new Error("Der Begriff hat gewechselt.");
  if (room.jury) throw new Error("Die Jury entscheidet schon.");
  if (room.turnEndsAt !== null && now > room.turnEndsAt && room.party !== true) {
    throw new Error("Die Zeit ist vorbei.");
  }
  return oeffneJury(room, playerId, "erraten", now);
}

/**
 * Stimme in der Jury: eine pro Person und Begriff, nur Stimmberechtigte, nie
 * nach Ablauf. Stimmen werden atomar im Apply-Lock gespeichert. Ein später
 * Verstoß in den letzten 2 s verlängert die Jury einmalig um 2 s.
 */
export function voteActivityJury(
  room: ActivityRoom,
  playerId: string,
  vote: ActivityJuryVote,
  now: number = Date.now(),
  termId?: string,
): ActivityRoom {
  const jury = room.jury;
  if (!jury) throw new Error("Gerade entscheidet keine Jury.");
  if (now >= jury.endsAt) throw new Error("Die Abstimmung ist vorbei.");
  if (termId !== undefined && termId !== jury.term.id) throw new Error("Der Begriff hat gewechselt.");
  if (!jury.eligible.includes(playerId)) throw new Error("Bei dieser Jury stimmst du nicht mit.");
  if (jury.votes.some((entry) => entry.playerId === playerId)) return room;
  const votes = [...jury.votes, { playerId, vote, at: now }];
  const E = jury.eligible.length;
  const gegen = votes.filter((entry) => entry.vote === "verstoss").length;
  const spaet =
    vote === "verstoss" &&
    !jury.verlaengert &&
    jury.endsAt - now <= ACTIVITY_JURY_SPAET_MS;
  const endsAt = spaet ? jury.endsAt + ACTIVITY_JURY_VERLAENGERUNG_MS : jury.endsAt;
  const mitStimmen: ActivityRoom = {
    ...room,
    jury: {
      ...jury,
      votes,
      endsAt,
      verlaengert: jury.verlaengert || spaet,
    },
    updatedAt: now,
  };
  // Strikte Mehrheit gegen den Darsteller steht fest, oder alle haben gestimmt.
  if (2 * gegen > E || votes.length === E) return loeseJury(mitStimmen, now);
  return mitStimmen;
}

/**
 * Wertet die Jury aus: Es zählen nur abgegebene Stimmen. Mehr Verstoß- als
 * OK-Stimmen bedeuten Verstoß; Gleichstand, 0 Stimmen und fehlende Stimmen
 * (Enthaltung) bedeuten OK. Ein TV-Override setzt das Ergebnis direkt.
 */
function loeseJury(
  room: ActivityRoom,
  now: number,
  override?: "ok" | "verstoss",
): ActivityRoom {
  const jury = room.jury;
  if (!jury) return room;
  const gegen = jury.votes.filter((entry) => entry.vote === "verstoss").length;
  const okStimmen = jury.votes.filter((entry) => entry.vote === "ok").length;
  const ok = override !== undefined ? override === "ok" : gegen <= okStimmen;
  const cleared: ActivityRoom = { ...room, jury: null };
  if (jury.art === "brett") {
    return wendeKarteAn(
      { ...cleared, presenterId: jury.presenterId },
      ok ? "richtig" : "weiter",
      now,
      { juryRestMs: jury.restMs },
    );
  }
  const turn = cleared.currentTurn ?? { points: 0, terms: 0 };
  const currentTurn: ActivityCurrentTurn = {
    points: turn.points + (ok ? 1 : 0),
    terms: turn.terms + 1,
  };
  const withScore: ActivityRoom = {
    ...cleared,
    teams:
      ok && cleared.teamId
        ? cleared.teams.map((team) =>
            team.id === cleared.teamId ? { ...team, score: team.score + 1 } : team,
          )
        : cleared.teams,
    currentTurn,
    updatedAt: now,
  };
  if (cleared.party === true && ok && cleared.teamId) {
    const scored = withScore.teams.find((team) => team.id === cleared.teamId);
    if (scored && scored.score >= (cleared.zielPunkte ?? ACTIVITY_PARTY_ZIEL)) {
      return endPartyWithWinner({ ...withScore, turnEndsAt: null }, now, scored.id);
    }
  }
  if (cleared.party === true) {
    const restMs = ok ? (jury.restMs ?? 0) : 0;
    if (restMs <= 0) {
      return endTurn({ ...withScore, phase: "spiel", jury: null, term: jury.term }, now);
    }
    const nextTerm = cleared.deck[cleared.deckIndex] ?? null;
    if (!nextTerm) {
      return endTurn({ ...withScore, phase: "spiel", jury: null, term: jury.term }, now);
    }
    return {
      ...withScore,
      term: nextTerm,
      deckIndex: cleared.deckIndex + 1,
      termShownAt: now,
      turnEndsAt: now + restMs,
      jury: null,
    };
  }
  const nextTerm = cleared.deck[cleared.deckIndex] ?? null;
  if (!nextTerm) return endTurn({ ...withScore, phase: "spiel", jury: null }, now);
  return {
    ...withScore,
    term: nextTerm,
    deckIndex: cleared.deckIndex + 1,
    termShownAt: now,
    turnEndsAt: now + cleared.turnMs,
    jury: null,
  };
}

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
  if (room.party === true && outcome === "richtig") {
    const scored = withScore.teams.find((team) => team.id === room.teamId);
    if (scored && scored.score >= (room.zielPunkte ?? ACTIVITY_PARTY_ZIEL)) {
      return endPartyWithWinner(withScore, now, scored.id);
    }
  }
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
    teams: room.teams.map((team) => ({ ...team, score: 0, feld: 0 })),
    phase: "lobby",
    round: 0,
    turnIndex: 0,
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
    schlusszug: null,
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
    feld: 0,
  }));
  const usedIds = room.usedIds.length >= BEGRIFF_TERMS.length ? [] : room.usedIds;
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
    step: room.modus === "klassik" ? "risiko" : "wurf",
    die: null,
    move: null,
    turnPlayerId: first.id,
    teamId: first.teamId,
    deck: room.modus === "klassik" ? begriffDeck(random, usedIds) : activityDeck(terms, random),
    deckIndex: 0,
    term: null,
    termPunkte: 0,
    risiko: null,
    offeneRunde: false,
    buzzer: null,
    buzzerSperreBis: null,
    buzzerGesperrt: [],
    buzzerRestMs: null,
    verstoesse: [],
    jokerUsedBy: [],
    usedIds,
    stats: emptyStats(),
    turnMs: room.modus === "blitz" ? ACTIVITY_BLITZ_TURN_MS : room.turnMs === ACTIVITY_BLITZ_TURN_MS ? ACTIVITY_TURN_MS : room.turnMs,
    event: null,
    presenterId: null,
    round: 1,
    turnIndex: 0,
    turnStartedAt: null,
    turnEndsAt: null,
    termShownAt: null,
    currentTurn: null,
    lastTurn: null,
    schlusszug: null,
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
    teams: room.teams.map((team) => ({ ...team, score: 0, feld: 0 })),
    players: room.players.map((player) => ({
      ...player,
      feld: 0,
      punkte: 0,
      bereit: true,
    })),
    phase: "lobby",
    round: 0,
    turnIndex: 0,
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
    schlusszug: null,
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
  const test = activityTestDueAt(room);
  const normal = (() => {
    if (room.jury) return room.jury.endsAt;
    if (room.phase === "spiel" && room.step !== null) {
      if (room.step === "laufen") return room.move?.endsAt ?? null;
      if (room.step === "aufloesung") return room.aufloesung?.endsAt ?? null;
      if (room.step === "feld" || room.step === "ereignis" || room.step === "offen") return room.nextAt;
      if (room.step === "karte") return room.buzzer ? null : room.turnEndsAt;
      return null;
    }
    if (room.phase === "lobby") return activityCanStart(room) ? room.nextAt : null;
    if (room.phase === "spiel") return room.turnEndsAt;
    if (room.phase === "zug_ende") return room.nextAt;
    return null;
  })();
  if (test === null) return normal;
  if (normal === null) return test;
  return Math.min(normal, test);
}

export interface PublicActivityTeam {
  id: string;
  name: string;
  score: number;
  /** 0-basierter Stand auf dem Brett (0 = Start). */
  feld?: number;
  color: ActivityTeamColor;
  symbol: ActivityTeamSymbol;
  /** Figur aus „Der Salon“ (wettmeister, kleine-flamme, talerhueter, mondwaechter). */
  figur: ActivitySalonFigur | null;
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
  /** Von der Testrunde automatisch gespielte Rolle (nie ein echtes Handy). */
  test: boolean;
  /** Gast ohne Handy (am TV hinzugefügt): kein Live-Punkt. */
  ohneHandy: boolean;
}

function alsPunktzahl(punkte: number): string {
  return punkte === 1 ? "1 Punkt" : `${punkte} Punkte`;
}

/**
 * Zielvorschau vor der Runde: Ziel, Siegpunkte und letzter Zug. Am TV und am
 * Handy gleich, ohne Begriff und ohne Countdown.
 */
export function activityVorschau(room: ActivityRoom): ActivityVorschau {
  // In der Lobby wird die Team-Partie vorbereitet (Zielpunkte); das Brett
  // zeigt seine Zielvorschau, sobald die Partie läuft.
  if (room.party === true) {
    const ziel = room.zielPunkte ?? ACTIVITY_PARTY_ZIEL;
    const zielText = `${ziel} Punkte`;
    const siegpunkte = "Wer zuerst die Zielpunkte holt";
    const letzterZug = room.teams[room.teams.length - 1]?.name ?? "Noch keiner";
    return {
      ziel: zielText,
      siegpunkte,
      letzterZug,
      text: `Ziel: ${zielText} · Sieg: ${siegpunkte} · Letzter Zug: ${letzterZug}`,
    };
  }
  const zielText = `Feld ${activityZielIndex(room) + 1}`;
  const siegpunkte = "Wer zuerst im Ziel steht";
  const letzterZug = room.teams[room.teams.length - 1]?.name ?? "Noch keiner";
  return {
    ziel: zielText,
    siegpunkte,
    letzterZug,
    text: `Ziel: ${zielText} · Sieg: ${siegpunkte} · Letzter Zug: ${letzterZug}`,
  };
}

/** Eine ruhige Zeile für die Schlussbühne, die den letzten Zug erklärt. */
/** Eine Zeile für die Pause: welcher Begriff gesucht war und wie er gezeigt wurde. */
export function activityPauseText(term: { term: string; category: ActivityCategory }): string {
  const art =
    term.category === "zeichnen"
      ? "gezeichnet, nicht gesprochen"
      : term.category === "pantomime"
        ? "ohne Worte gezeigt"
        : "mit Worten erklärt, ohne den Begriff zu nennen";
  return `Gesucht war „${term.term}“ – ${art}.`;
}

export function activitySchlusszugText(zug: ActivitySchlusszug): string {
  if (zug.art === "brett") {
    if (zug.die !== null && zug.feld !== null) {
      return `Letzter Zug: ${zug.name} würfelte ${zug.die} und erreichte Feld ${zug.feld + 1}.`;
    }
    if (zug.feld !== null) {
      return `Letzter Zug: ${zug.name} löste eine Karte und erreichte Feld ${zug.feld + 1}.`;
    }
    return `Letzter Zug: ${zug.name} erreichte das Ziel.`;
  }
  if (zug.art === "party") {
    return `Letzter Zug: ${zug.name} holte ${alsPunktzahl(zug.punkte ?? 0)}.`;
  }
  return "Letzter Zug: Die Partie wurde am TV beendet.";
}

export interface PublicActivityState {
  code: string;
  phase: ActivityPhase;
  round: number;
  turnIndex: number;
  /** Spielzeit in Minuten und Brettlänge in Feldern. */
  spielzeitMin: number;
  brettLaenge: number;
  now: number;
  hostId: string;
  /** Aktives Team im Zug; im Zwischenstand das Team, das gerade dran war. */
  teamId: string | null;
  /** Team, das im Zwischenstand als Nächstes dran ist. */
  nextTeamId: string | null;
  teams: Array<PublicActivityTeam & { feld: number }>;
  players: PublicActivityPlayer[];
  /** Kategorie des laufenden Begriffs – nie der Begriff selbst. */
  category: ActivityCategory | null;
  /** Themenkategorie für den Kartenrücken – nie der Begriff selbst. */
  thema: BegriffKategorie | null;
  /** Feldart des Felds, auf dem die Figur steht oder das sie angesteuert hat. */
  feldart: ActivityFeldTyp | null;
  /** Punkte, die der laufende Begriff bei „Richtig“ bringt (1, bei Doppel 2). */
  termPunkte: number;
  /** Sonderfeld-Ansage am TV; sonst null. */
  event: { art: ActivityFeldTyp; text: string } | null;
  presenter: { id: string; name: string } | null;
  /** Team-Partie mit Zielpunktzahl und Rad-Zuteilung. */
  party: boolean;
  /** Testrunde für eine Person: Gegenrolle wird automatisch gespielt. */
  testmodus: boolean;
  zielPunkte: number;
  teamDraw: ActivityTeamDraw | null;
  /** Erstes verbundenes Handy (Fallback für die Admin-Steuerleiste). */
  adminId: string | null;
  /** Während der Jury und der Auflösung für TV und Jury-Handys sichtbar; sonst nur Darsteller. */
  term: ActivityTerm | null;
  /** Klassik ohne Offene Runde: gegnerisches Team darf den Begriff am eigenen Handy einblenden, solange es wartet. */
  gegnerTerm: { id: string; term: string; category: ActivityCategory; thema: string | null } | null;
  /** Laufende Anti-Schummel-Jury: verdeckte Stimmpunkte, eigene Stimme; normalerweise ist der Begriff für TV und Jury sichtbar. */
  jury: {
    active: true;
    termId: string;
    category: ActivityCategory;
    cause: "erraten" | "zeit";
    startedAt: number;
    endsAt: number;
    restMs: number | null;
    verlaengert: boolean;
    art: "party" | "brett";
    voters: Array<{ id: string; name: string; hasVoted: boolean }>;
    /** Nur am eigenen Handy: darf ich abstimmen, habe ich schon, was habe ich gewählt. */
    canVote: boolean;
    eligible: boolean;
    hasVoted: boolean;
    myVote: ActivityJuryVote | null;
  } | null;
  /** Brett-Auflösung nach Jury/Buzzer/Zeit: Choreografie und Enthüllung, danach nächster Zug. */
  brettAufloesung: {
    art: "ok" | "verstoss";
    outcome: "richtig" | "weiter" | "fertig" | "zeit" | "falsch";
    actorId: string | null;
    teamId: string | null;
    presenterId: string | null;
    term: ActivityTerm;
    category: ActivityCategory;
    vonFeld: number;
    zielFeld: number;
    schritte: number;
    punkte: number;
    gold: boolean;
    sieg: boolean;
    gewinnerId: string | null;
    naechster: "weiter" | "ergebnis";
    startedAt: number;
    endsAt: number;
  } | null;
  reduziert: boolean;
  termShownAt: number | null;
  endsAt: number | null;
  nextAt: number | null;
  currentTurn: { points: number; terms: number } | null;
  lastTurn: ActivityTurnResult | null;
  /** Zielvorschau vor der Runde: Ziel, Siegpunkte und letzter Zug. */
  vorschau: ActivityVorschau;
  /** Schlussbühne: Sieger und eine Zeile zum letzten Zug; sonst null. */
  schlusszug: { sieger: string | null; text: string } | null;
  /** Pause: die Bühne löst den gesuchten Begriff auf (Schalter, Standard an). */
  pauseAufloesung: boolean;
  /** Nur in der Pause und mit Schalter an: gesuchter Begriff und eine Zeile. */
  aufloesung: { term: string; text: string } | null;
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
  modus: ActivityModus;
  zaehlung: ActivityZaehlung;
  offeneRunden: boolean;
  risiko: ActivityRisiko | null;
  offeneRunde: boolean;
  buzzer: ActivityBuzzer | null;
  buzzerSperreBis: number | null;
  buzzerGesperrt: string[];
  buzzerRestMs: number | null;
  verstoesse: ActivityVerstossLog[];
  stats: ActivityStats;
  zielIndex: number;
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
    jokerAvailable: boolean;
    darfBuzzern: boolean;
    kannBuzzerFallback: boolean;
    /** Darf die kompakte Admin-Steuerleiste am Handy bedienen. */
    isAdmin: boolean;
    /** Während der Partie dazugekommen: darf direkt ein Team wählen. */
    lateJoin: boolean;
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
  const juryAktiv = room.jury ?? null;
  const inAufloesung = room.phase === "spiel" && room.step === "aufloesung" && !!room.aufloesung;
  // Reveal-Matrix:
  // - Während der Karte: nur das Darsteller-Handy.
  // - Normale Jury: Begriff sofort für TV, Darsteller und Jury-Handys.
  // - Auflösung (Richtig/Falsch/Zeit/Fertig): Begriff für TV und alle Handys.
  // - Offene Runde ohne Jury: strikt verdeckt bis zur Auflösung.
  const presenterHandy =
    me !== undefined &&
    (room.presenterId === me.id || (boardCard && room.turnPlayerId === me.id));
  const juryBerechtigt =
    juryAktiv !== null && me !== undefined && juryAktiv.eligible.includes(me.id);
  const revealTerm =
    room.phase === "spiel" &&
    (audience === "tv"
      ? juryAktiv !== null || inAufloesung
      : me !== undefined &&
        (presenterHandy || inAufloesung || (juryAktiv !== null && (juryBerechtigt || room.presenterId === me.id))));
  const aktivesTeam =
    room.teamId ??
    (room.turnPlayerId ? (activityPlayer(room, room.turnPlayerId)?.teamId ?? null) : null);
  const gegnerTerm =
    audience === "play" &&
    me !== undefined &&
    me.teamId !== null &&
    room.phase === "spiel" &&
    room.step === "karte" &&
    room.modus === "klassik" &&
    room.offeneRunde !== true &&
    room.jury === null &&
    room.term !== null &&
    me.teamId !== aktivesTeam &&
    room.presenterId !== me.id
      ? {
          id: room.term.id,
          term: room.term.term,
          category: room.term.category,
          thema: room.term.thema ?? null,
        }
      : null;
  const nextTeamId =
    room.phase === "zug_ende"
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
  const thema: BegriffKategorie | null =
    room.phase === "spiel" && room.term?.thema
      ? (room.term.thema as BegriffKategorie)
      : null;
  const feldart: ActivityFeldTyp | null =
    !istBrett
      ? null
      : room.step === "ereignis"
        ? (room.event?.art ?? null)
        : room.move
          ? activityFeldTyp(room.move.to)
          : room.modus === "klassik" && room.turnPlayerId
            ? activityFeldTyp(
                activityTeamFeld(
                  room,
                  activityPlayer(room, room.turnPlayerId)?.teamId ?? room.teamId,
                ),
                activityBrettLaengeForRoom(room),
              )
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
  const aufloesung =
    audience === "play" &&
    meId !== null &&
    room.pausePresenterId === meId &&
    room.phase === "zug_ende" &&
    room.pauseAufloesung !== false &&
    room.pauseTerm
      ? { term: room.pauseTerm.term, text: activityPauseText(room.pauseTerm) }
      : null;
  const schlusszug = room.phase === "ergebnis" ? room.schlusszug ?? null : null;
  const juryVoters = juryAktiv
    ? juryAktiv.eligible.map((id) => ({
        id,
        name: activityPlayer(room, id)?.name ?? "",
        hasVoted: juryAktiv.votes.some((entry) => entry.playerId === id),
      }))
    : [];
  const meineJuryStimme =
    juryAktiv && audience === "play" && meId
      ? (juryAktiv.votes.find((entry) => entry.playerId === meId) ?? null)
      : null;
  const jury = juryAktiv
    ? {
        active: true as const,
        termId: juryAktiv.term.id,
        category: juryAktiv.term.category,
        cause: juryAktiv.cause,
        startedAt: juryAktiv.startedAt,
        endsAt: juryAktiv.endsAt,
        restMs: juryAktiv.restMs,
        verlaengert: juryAktiv.verlaengert === true,
        art: juryAktiv.art,
        voters: juryVoters,
        canVote:
          audience === "play" &&
          meId !== null &&
          juryAktiv.eligible.includes(meId) &&
          meineJuryStimme === null &&
          now < juryAktiv.endsAt,
        eligible: audience === "play" && meId !== null && juryAktiv.eligible.includes(meId),
        hasVoted: meineJuryStimme !== null,
        myVote: meineJuryStimme?.vote ?? null,
      }
    : null;
  const boardWinnerPlayer = boardWinner
    ? room.players.find((player) => player.id === room.winnerPlayerId)
    : undefined;
  const schlusszugSieger = boardWinner
    ? (room.teams.find((team) => team.id === boardWinnerPlayer?.teamId)?.name ??
        boardWinnerPlayer?.name ??
        null)
    : winnerTeams.length > 0
      ? winnerTeams.map((team) => team.name).join(" · ")
      : null;
  // Admin-Handy: erstes verbundenes Handy (nicht Testrolle, nicht Gast ohne
  // Handy). Die bestehende Admin-Rolle am Handy wird in der API zusätzlich
  // bevorzugt; ohne sie greift dieser ruhige Fallback.
  const adminId = activityAdminPlayerId(room);
  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    turnIndex: room.turnIndex,
    spielzeitMin: room.spielzeitMin ?? ACTIVITY_DEFAULT_SPIELZEIT,
    brettLaenge: activityBrettLaengeForRoom(room),
    now,
    hostId: room.hostId,
    teamId: room.teamId,
    nextTeamId,
    teams: room.teams.map((team) => ({
      id: team.id,
      name: team.name,
      score: team.score,
      feld: activityTeamFeld(room, team.id),
      color: team.color ?? "messing",
      symbol: activityTeamSymbol(team.color ?? "messing"),
      figur: team.figur ?? null,
    })),
    players: room.players.map((player) => ({
      id: player.id,
      name: player.name,
      teamId: player.teamId,
      online: player.ohneHandy === true ? false : now - player.lastSeenAt <= ACTIVITY_OFFLINE_MS,
      figur: player.figur,
      farbe: player.farbe,
      bereit: player.bereit === true,
      feld: Math.max(0, Math.min(activityZielIndex(room), Math.trunc(player.feld ?? 0))),
      punkte: player.punkte ?? 0,
      test: istTestName(player.id),
      ohneHandy: player.ohneHandy === true,
    })),
    category,
    thema,
    feldart,
    termPunkte: istBrett ? (room.termPunkte ?? 0) : 0,
    event,
    presenter: presenterPlayer ? { id: presenterPlayer.id, name: presenterPlayer.name } : null,
    party: room.party === true,
    testmodus: room.testmodus === true,
    adminId,
    zielPunkte: room.zielPunkte ?? ACTIVITY_PARTY_ZIEL,
    teamDraw: room.teamDraw
      ? { id: room.teamDraw.id, assignment: { ...room.teamDraw.assignment }, at: room.teamDraw.at }
      : null,
    term: revealTerm ? (room.term ? { ...room.term } : null) : null,
    gegnerTerm,
    jury,
    brettAufloesung:
      room.step === "aufloesung" && room.aufloesung
        ? { ...room.aufloesung, term: { ...room.aufloesung.term } }
        : null,
    reduziert: room.reduziert === true,
    termShownAt: revealTerm ? room.termShownAt : null,
    endsAt:
      room.phase === "spiel"
        ? room.buzzer && room.buzzerRestMs !== null
          ? now + room.buzzerRestMs
          : room.turnEndsAt
        : null,
    nextAt: room.nextAt,
    currentTurn: room.currentTurn ? { ...room.currentTurn } : null,
    lastTurn: room.lastTurn ? { ...room.lastTurn } : null,
    vorschau: activityVorschau(room),
    schlusszug: schlusszug
      ? { sieger: schlusszugSieger, text: activitySchlusszugText(schlusszug) }
      : null,
    pauseAufloesung: room.pauseAufloesung !== false,
    aufloesung,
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
    modus: room.modus,
    zaehlung: room.zaehlung,
    offeneRunden: room.offeneRunden === true,
    risiko: room.risiko ?? null,
    offeneRunde: room.offeneRunde === true,
    buzzer: room.buzzer
      ? {
          ...room.buzzer,
          teamName:
            room.buzzer.teamName ??
            room.teams.find((team) => team.id === room.buzzer?.teamId)?.name ??
            null,
        }
      : null,
    buzzerSperreBis: room.buzzerSperreBis ?? null,
    buzzerGesperrt: room.buzzerGesperrt ? [...room.buzzerGesperrt] : [],
    buzzerRestMs: room.buzzerRestMs ?? null,
    verstoesse: room.verstoesse ? room.verstoesse.map((entry) => ({ ...entry })) : [],
    stats: room.stats
      ? { ...room.stats, correctByPlayer: { ...room.stats.correctByPlayer } }
      : { correctByPlayer: {}, fastestTurnMs: null, fastestPlayerId: null, highestRisk: 0, highestRiskPlayerId: null },
    zielIndex: activityZielIndex(room),
    me: me
      ? {
          id: me.id,
          name: me.name,
          teamId: me.teamId,
          figur: me.figur,
          farbe: me.farbe,
          bereit: me.bereit === true,
          feld: activityTeamFeld(room, me.teamId ?? room.teamId),
          punkte: me.punkte ?? 0,
          isPresenter: room.presenterId === me.id && room.phase === "spiel",
          inCurrentTeam: room.phase === "spiel" && me.teamId === room.teamId,
          isTurn: istBrett && room.turnPlayerId === me.id,
          isAdmin: me.id === adminId,
          darfBuzzern:
            istBrett &&
            room.step === "karte" &&
            room.offeneRunde === true &&
            room.buzzer === null &&
            room.presenterId !== me.id &&
            room.turnPlayerId !== me.id &&
            !(me.teamId && (room.buzzerGesperrt ?? []).includes(me.teamId)),
          kannBuzzerFallback:
            istBrett &&
            room.step === "karte" &&
            room.offeneRunde === true &&
            room.buzzer === null &&
            me.id === adminId,
          lateJoin: room.phase === "spiel" && me.lateJoin === true,
          jokerAvailable:
            room.phase === "spiel" &&
            room.step === "karte" &&
            (room.jokerUsedBy ?? []).includes(
              room.modus === "klassik" ? `team:${me.teamId}` : `player:${me.id}`,
            ) === false,
        }
      : null,
  };
}
