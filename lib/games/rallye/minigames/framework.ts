/**
 * Gemeinsamer Rahmen für Rallye-Minispiele.
 *
 * Ein Minispiel ist ein kleines Modul mit `start`, `aktion` und `auswerten`.
 * Der Rahmen kümmert sich um alles, was für alle gilt: Spielzeitfenster,
 * Rate-Limit, serverseitige Auswertung und die Punktevergabe (2 für Platz 1,
 * 1 für Platz 2). Clients schicken nur Eingaben – nie Punkte.
 */
import { farbfolge } from "./farbfolge";
import { schaetzung } from "./schaetzung";
import { schnelltippen } from "./schnelltippen";
import { wippe } from "./wippe";
import { zeiger } from "./zeiger";

export type MinigameId = "schnelltippen" | "wippe" | "zeiger" | "schaetzung" | "farbfolge";

export interface MinigamePlayer {
  id: string;
  name: string;
}

export type MinigameInput =
  | { kind: "tap" }
  | { kind: "left" }
  | { kind: "right" }
  | { kind: "tilt"; value: number }
  | { kind: "stop" }
  | { kind: "schaetzung"; value: number }
  | { kind: "farbe"; value: number };

export interface MinigameResultRow {
  playerId: string;
  name: string;
  score: number;
  label: string;
  /** false = keine gültige Eingabe; zählt weder für Punkte noch für Gleichstand. */
  valid?: boolean;
}

export interface MinigameResult {
  id: MinigameId;
  title: string;
  rows: MinigameResultRow[];
  tiedTop: boolean;
  /** Auflösung bei Spielen mit fester Antwort (Schätzfrage). */
  loesung?: string;
}

export interface MinigameAnzeigeRow {
  playerId: string;
  name: string;
  score: number;
  label: string;
  /** Nur für Spiele mit sichtbarer Bewegung (Wippe, Zeiger): -1 … 1. */
  position?: number;
  velocity?: number;
  /** Zeiger steht still, weil die Person gestoppt hat. */
  stopped?: boolean;
  /** Eigene Eingabe bereits abgegeben. */
  done?: boolean;
}

export interface MinigameModule<S> {
  id: MinigameId;
  title: string;
  auftrag: string;
  durationMs: number;
  start(players: MinigamePlayer[], random: () => number, now: number): S;
  aktion(state: S, playerId: string, input: MinigameInput, at: number): S;
  auswerten(state: S, players: MinigamePlayer[], now: number): MinigameResult;
  /** Live-Anzeige für TV und Controller – reine Ableitung, keine Punkte. */
  anzeige(state: S, players: MinigamePlayer[], now: number): MinigameAnzeigeRow[];
  /** Zusatztext für die Anzeige (z. B. die Frage der Schätzrunde). */
  detail?(state: S, now: number): string | null;
  /** Öffentlich sichtbarer Anfang einer Reihe (Farbfolge). */
  reihe?(state: S, now: number): number[] | null;
}

export interface MinigameRun {
  id: MinigameId;
  players: MinigamePlayer[];
  startedAt: number;
  endsAt: number;
  state: unknown;
  /** Angenommene Eingaben (nur zur Diagnose, keine Punkte). */
  accepted: number;
  /** Vom Rate-Limit verworfene Eingaben. */
  rejected: number;
  /** playerId → Sekunde → Anzahl, für das Limit. */
  buckets: Record<string, Record<string, number>>;
}

export const MINIGAME_MAX_PER_SECOND = 15;
export const MINIGAME_ANNOUNCE_MS = 3_000;
export const MINIGAME_RESULT_MS = 4_000;

const MODULES: Record<MinigameId, MinigameModule<never>> = {
  schnelltippen: schnelltippen as unknown as MinigameModule<never>,
  wippe: wippe as unknown as MinigameModule<never>,
  zeiger: zeiger as unknown as MinigameModule<never>,
  schaetzung: schaetzung as unknown as MinigameModule<never>,
  farbfolge: farbfolge as unknown as MinigameModule<never>,
};

export const MINIGAME_IDS: MinigameId[] = [
  "schnelltippen",
  "wippe",
  "zeiger",
  "schaetzung",
  "farbfolge",
];

export function isMinigameId(value: string): value is MinigameId {
  return (MINIGAME_IDS as string[]).includes(value);
}

export function minigameModule(id: MinigameId): MinigameModule<never> {
  return MODULES[id];
}

export function minigameTitle(id: MinigameId): string {
  return MODULES[id].title;
}

/** Wählt abwechselnd ein Minispiel, damit eine Partie nicht immer dasselbe zeigt. */
export function pickMinigame(index: number): MinigameId {
  return MINIGAME_IDS[index % MINIGAME_IDS.length];
}

export function beginMinigame(
  id: MinigameId,
  players: MinigamePlayer[],
  random: () => number,
  now: number,
): MinigameRun {
  const module = MODULES[id];
  const endsAt = now + module.durationMs;
  return {
    id,
    players: players.map((player) => ({ id: player.id, name: player.name })),
    startedAt: now,
    endsAt,
    state: module.start(players, random, now),
    accepted: 0,
    rejected: 0,
    buckets: {},
  };
}

/**
 * Wendet eine Eingabe an. Zeitpunkt kommt immer vom Server; zu frühe, zu späte
 * oder zu häufige Eingaben zählen nicht.
 */
export function applyMinigameInput(
  run: MinigameRun,
  playerId: string,
  input: MinigameInput,
  at: number,
): MinigameRun {
  if (at < run.startedAt || at > run.endsAt) throw new Error("Außerhalb der Spielzeit.");
  if (!run.players.some((player) => player.id === playerId)) {
    throw new Error("Nicht in diesem Minispiel.");
  }

  const next: MinigameRun = structuredClone(run);
  const second = String(Math.floor((at - run.startedAt) / 1000));
  const bucket = next.buckets[playerId] ?? {};
  const used = bucket[second] ?? 0;
  if (used >= MINIGAME_MAX_PER_SECOND) {
    next.rejected += 1;
    return next;
  }
  bucket[second] = used + 1;
  next.buckets[playerId] = bucket;
  next.accepted += 1;

  const module = MODULES[next.id];
  next.state = (module.aktion as unknown as (
    state: unknown,
    playerId: string,
    input: MinigameInput,
    at: number,
  ) => unknown)(next.state, playerId, input, at);
  return next;
}

export function minigameAnzeige(run: MinigameRun, now: number): MinigameAnzeigeRow[] {
  const module = MODULES[run.id];
  return (module.anzeige as unknown as (
    state: unknown,
    players: MinigamePlayer[],
    now: number,
  ) => MinigameAnzeigeRow[])(run.state, run.players, now);
}

export function minigameDetail(run: MinigameRun, now: number): string | null {
  const module = MODULES[run.id];
  if (!module.detail) return null;
  return (module.detail as unknown as (state: unknown, now: number) => string | null)(
    run.state,
    now,
  );
}

export function minigameReihe(run: MinigameRun, now: number): number[] | null {
  const module = MODULES[run.id];
  if (!module.reihe) return null;
  return (module.reihe as unknown as (state: unknown, now: number) => number[] | null)(
    run.state,
    now,
  );
}

export function evaluateMinigame(run: MinigameRun, now: number): MinigameResult {
  const module = MODULES[run.id];
  return (module.auswerten as unknown as (
    state: unknown,
    players: MinigamePlayer[],
    now: number,
  ) => MinigameResult)(run.state, run.players, now);
}

/** 2 Punkte für Platz 1, 1 Punkt für Platz 2 – Gleichstand teilt die Punkte. */
export function pointsForValues(rows: { playerId: string; value: number }[]): Record<string, number> {
  const points: Record<string, number> = {};
  const scores = [...new Set(rows.map((row) => row.value))].sort((a, b) => b - a);
  const first = scores[0];
  const second = scores[1];

  for (const row of rows) {
    if (first === undefined) break;
    if (row.value === first) points[row.playerId] = 2;
    else if (second !== undefined && row.value === second) points[row.playerId] = 1;
  }
  return points;
}

export function pointsForResult(result: MinigameResult): Record<string, number> {
  return pointsForValues(
    result.rows
      .filter((row) => row.valid !== false)
      .map((row) => ({ playerId: row.playerId, value: row.score })),
  );
}

export function minigameAuftrag(id: MinigameId): string {
  return MODULES[id].auftrag;
}
