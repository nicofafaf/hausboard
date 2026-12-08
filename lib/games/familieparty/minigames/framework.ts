/**
 * Gemeinsames Gerüst für die acht FamilieParty-Minispiele.
 *
 * Der Rahmen besitzt die Zeitfenster (Wetten, Countdown, Aufgabe, Auswertung),
 * prüft jede Eingabe gegen die Serverzeit und ruft nur registrierte Module auf.
 * Neue Spiele werden in `games.ts` ergänzt; Auswahl und Ablauf bleiben gleich.
 */
import { FAMILY_MINIGAME_MODULES } from "./games";
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigameModule,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
  FamilyMinigameTvView,
} from "./types";

export const FAMILY_MINIGAME_IDS: FamilyMinigameId[] = [
  "blitzreaktion",
  "zahlenjagd",
  "merkfolge",
  "schieber",
  "schaetzen",
  "sortieren",
  "duelltipp",
  "gedaechtniswette",
];

export const FAMILY_MINIGAME_BETTING_MS = 5_000;
export const FAMILY_MINIGAME_COUNTDOWN_MS = 3_000;
export const FAMILY_MINIGAME_MAX_PER_SECOND = 12;

type AnyModule = FamilyMinigameModule<unknown>;

const MODULES = FAMILY_MINIGAME_MODULES as unknown as Record<FamilyMinigameId, AnyModule>;

export function familyMinigameModule(id: FamilyMinigameId): AnyModule {
  return MODULES[id];
}

export function familyMinigameTitle(id: FamilyMinigameId): string {
  return MODULES[id].title;
}

export function familyMinigameDescription(id: FamilyMinigameId): string {
  return MODULES[id].description;
}

export function familyMinigameCatalog(): {
  id: FamilyMinigameId;
  title: string;
  description: string;
  durationMs: number;
}[] {
  return FAMILY_MINIGAME_IDS.map((id) => ({
    id,
    title: MODULES[id].title,
    description: MODULES[id].description,
    durationMs: MODULES[id].durationMs,
  }));
}

/** Wählt ein noch nicht gespieltes Spiel; nach acht Spielen beginnt ein Zyklus. */
export function pickFamilyMinigame(
  history: FamilyMinigameId[],
  random: () => number = Math.random,
): FamilyMinigameId {
  const used = new Set(history);
  const available = FAMILY_MINIGAME_IDS.filter((id) => !used.has(id));
  const pool = available.length > 0 ? available : FAMILY_MINIGAME_IDS;
  return pool[Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)))];
}

export function startFamilyMinigameRun(
  id: FamilyMinigameId,
  players: FamilyMinigamePlayer[],
  now: number,
  random: () => number = Math.random,
  round = 1,
): { run: FamilyMinigameRun; bettingEndsAt: number; countdownEndsAt: number; endsAt: number } {
  const module = MODULES[id];
  const bettingEndsAt = now + FAMILY_MINIGAME_BETTING_MS;
  const countdownEndsAt = bettingEndsAt + FAMILY_MINIGAME_COUNTDOWN_MS;
  const endsAt = countdownEndsAt + module.durationMs;
  const run: FamilyMinigameRun = {
    gameId: id,
    title: module.title,
    players: players.map((player) => ({ id: player.id, name: player.name })),
    startedAt: now,
    countdownEndsAt,
    endsAt,
    state: module.start({
      players: players.map((player) => ({ id: player.id, name: player.name })),
      playAt: countdownEndsAt,
      endsAt,
      random,
      round,
    }),
    accepted: 0,
  };
  return { run, bettingEndsAt, countdownEndsAt, endsAt };
}

export function familyMinigamePhase(run: FamilyMinigameRun, now: number): FamilyMinigamePhase {
  if (now < run.countdownEndsAt) return "countdown";
  if (now < run.endsAt) return "task";
  return "result";
}

/** Jede Eingabe kommt mit Serverzeit; vor dem Countdown und nach der Grenze zählt sie nicht. */
export function applyFamilyMinigameInput(
  run: FamilyMinigameRun,
  playerId: string,
  input: FamilyMinigameInput,
  at: number,
): FamilyMinigameRun {
  if (!run.players.some((player) => player.id === playerId)) {
    throw new Error("Du bist nicht in diesem Minispiel.");
  }
  if (at < run.countdownEndsAt) throw new Error("Das Minispiel startet erst nach dem Countdown.");
  if (at > run.endsAt) throw new Error("Die Zeit für dieses Minispiel ist vorbei.");

  const second = String(Math.floor((at - run.startedAt) / 1000));
  const bucket = (run as unknown as { buckets?: Record<string, Record<string, number>> }).buckets ?? {};
  const used = bucket[playerId]?.[second] ?? 0;
  if (used >= FAMILY_MINIGAME_MAX_PER_SECOND) return run;

  const next: FamilyMinigameRun = structuredClone(run);
  const nextBuckets = (next as unknown as { buckets?: Record<string, Record<string, number>> }).buckets ?? {};
  nextBuckets[playerId] = { ...(nextBuckets[playerId] ?? {}), [second]: used + 1 };
  (next as unknown as { buckets?: Record<string, Record<string, number>> }).buckets = nextBuckets;
  next.accepted += 1;
  const module = MODULES[next.gameId];
  next.state = module.input(next.state, playerId, input, at);
  return next;
}

export function evaluateFamilyMinigame(
  run: FamilyMinigameRun,
  now: number,
): FamilyMinigameEvaluation {
  return MODULES[run.gameId].evaluate(run.state, run.players, now);
}

export function familyMinigameTv(
  run: FamilyMinigameRun,
  now: number,
  evaluation: FamilyMinigameEvaluation | null = null,
): FamilyMinigameTvView {
  return MODULES[run.gameId].tv(
    run.state,
    run.players,
    now,
    familyMinigamePhase(run, now),
    evaluation,
  );
}

export function familyMinigamePhone(
  run: FamilyMinigameRun,
  playerId: string,
  now: number,
  evaluation: FamilyMinigameEvaluation | null = null,
): FamilyMinigamePhoneTask | null {
  if (!run.players.some((player) => player.id === playerId)) return null;
  return MODULES[run.gameId].phone(
    run.state,
    playerId,
    run.players,
    now,
    familyMinigamePhase(run, now),
    evaluation,
  );
}

export type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameInput,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRun,
  FamilyMinigameTvView,
} from "./types";
