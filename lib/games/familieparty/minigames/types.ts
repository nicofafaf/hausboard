/**
 * Gemeinsame Typen für FamilieParty-Minispiele.
 *
 * Ein Modul bekommt nur den Serverzustand und liefert getrennte Sichten für
 * TV und Handy. Die Handy-Sicht enthält nie die Lösung oder fremde Eingaben.
 */

export type FamilyMinigameId =
  | "blitzreaktion"
  | "zahlenjagd"
  | "merkfolge"
  | "schieber"
  | "schaetzen"
  | "sortieren"
  | "duelltipp"
  | "gedaechtniswette"
  | "schleusenwaerter"
  | "glockentakt"
  | "basstakt"
  | "blitzduell"
  | "blindstopp";

export type FamilyMinigameMode = "ffa" | "team" | "duel";

export interface FamilyMinigameTeam {
  id: string;
  name: string;
  playerIds: string[];
}

export type FamilyMinigamePhase = "countdown" | "task" | "result";

export interface FamilyMinigamePlayer {
  id: string;
  name: string;
}

export interface FamilyMinigameInput {
  kind:
    | "tap"
    | "hold"
    | "release"
    | "open"
    | "number"
    | "cell"
    | "slider"
    | "estimate"
    | "move"
    | "submit"
    | "choice"
    | "bet"
    | "pick";
  value?: number | string;
  index?: number;
  direction?: "up" | "down";
}

export interface FamilyMinigameRow {
  playerId: string;
  name: string;
  score: number;
  label: string;
  valid: boolean;
}

export interface FamilyMinigameEvaluation {
  rows: FamilyMinigameRow[];
  ranking: string[];
  awards: Record<string, number>;
  winnerIds: string[];
  tiedTop: boolean;
  solution: string;
}

export interface FamilyMinigameTvCell {
  label: string;
  tone?: "idle" | "active" | "good" | "bad" | "hidden";
}

export interface FamilyMinigameTvPlayer {
  playerId: string;
  name: string;
  status: string;
  value?: string;
  tone?: "idle" | "good" | "bad" | "done" | "waiting";
}

export interface FamilyMinigameTvView {
  gameId: FamilyMinigameId;
  phase: FamilyMinigamePhase;
  kicker: string;
  headline: string;
  instruction: string;
  detail: string | null;
  cells: FamilyMinigameTvCell[];
  columns: number;
  players: FamilyMinigameTvPlayer[];
  footer: string | null;
  solution: string | null;
}

export interface FamilyMinigameOption {
  id: string;
  label: string;
}

export interface FamilyMinigamePhoneTask {
  gameId: FamilyMinigameId;
  phase: FamilyMinigamePhase;
  title: string;
  instruction: string;
  detail: string | null;
  mode: "tap" | "number" | "sequence" | "slider" | "estimate" | "sort" | "choice" | "memory";
  /** Optionale Zweitsteuerung; bleibt am Handy, nie am TV. */
  controls?: ("hold" | "release" | "open")[];
  /** Beschriftete Hand für die Übung, z. B. „Daumen halten“. */
  hand?: string;
  options?: FamilyMinigameOption[];
  cards?: FamilyMinigameOption[];
  min?: number;
  max?: number;
  step?: number;
  sequenceLength?: number;
  progress?: number;
  bet?: number | null;
  memoryStep?: "bet" | "pick";
  /** Ab wann die Handy-Eingabe geöffnet ist (Countdown oder Merkfenster). */
  availableAt?: number;
  disabled: boolean;
  submitted: boolean;
  status: string;
}

export interface FamilyMinigameContext {
  players: FamilyMinigamePlayer[];
  /** Beginn der sichtbaren Aufgabe nach dem Countdown. */
  playAt: number;
  endsAt: number;
  random: () => number;
  round: number;
  mode: FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
}

export interface FamilyMinigameModule<S> {
  id: FamilyMinigameId;
  title: string;
  description: string;
  durationMs: number;
  start(context: FamilyMinigameContext): S;
  input(state: S, playerId: string, input: FamilyMinigameInput, at: number): S;
  evaluate(state: S, players: FamilyMinigamePlayer[], now: number): FamilyMinigameEvaluation;
  tv(
    state: S,
    players: FamilyMinigamePlayer[],
    now: number,
    phase: FamilyMinigamePhase,
    evaluation: FamilyMinigameEvaluation | null,
  ): FamilyMinigameTvView;
  phone(
    state: S,
    playerId: string,
    players: FamilyMinigamePlayer[],
    now: number,
    phase: FamilyMinigamePhase,
    evaluation: FamilyMinigameEvaluation | null,
  ): FamilyMinigamePhoneTask;
}

export interface FamilyMinigameRun {
  gameId: FamilyMinigameId;
  title: string;
  players: FamilyMinigamePlayer[];
  startedAt: number;
  countdownEndsAt: number;
  endsAt: number;
  state: unknown;
  accepted: number;
  mode: FamilyMinigameMode;
  teams: Record<string, string>;
  teamDefinitions: FamilyMinigameTeam[];
}
