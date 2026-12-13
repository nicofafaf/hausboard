/**
 * Gemeinsames Gerüst für die FamilieParty-Minispiele.
 *
 * Der Rahmen besitzt die Zeitfenster (Wetten, Countdown, Aufgabe, Auswertung),
 * prüft jede Eingabe gegen die Serverzeit und ruft nur registrierte Module auf.
 * Neue Spiele werden in `games.ts` ergänzt; Auswahl und Ablauf bleiben gleich.
 */
import { FAMILY_MINIGAME_MODULES } from "./games";
import {
  familyMinigameMeta,
  familyMinigamePracticeDuration,
  type FamilyMinigameMeta,
} from "./catalog";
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
  // Runde BD: die fünf Spiele der Bibliothek.
  "spurfolge",
  "gleichklang",
  "halteband",
  "signalwechsel",
  "saatkorb",
  "blitzreaktion",
  "zahlenjagd",
  "merkfolge",
  "schieber",
  "schaetzen",
  "sortieren",
  "duelltipp",
  "gedaechtniswette",
  "schleusenwaerter",
  "glockentakt",
  "basstakt",
  "blitzduell",
  "blindstopp",
  "hafenlauf",
  "hafenlauf-nord",
  "hafenlauf-sued",
  "hafenlauf-west",
  "hafenlauf-ost",
  "hafenlauf-nacht",
  "hafenlauf-regen",
  "hafenlauf-binnen",
  "blitzreaktion-hoch",
  "blitzreaktion-tief",
  "blitzreaktion-nacht",
  "blitzreaktion-regen",
  "blitzreaktion-wind",
  "blitzreaktion-eng",
  "blindstopp-fein",
  "blindstopp-grob",
  "schaetzen-nah",
  "gedaechtniswette-kurz",
  "karte-01-hafen-blitz",
  "karte-02-zahlenjagd-campus",
  "karte-03-merkfolge-kilianskirche",
  "karte-04-neckarturm-wie-weit",
  "karte-05-altstadt-wo-war-das",
  "karte-06-rathaus-sortieren",
  "karte-07-stadtgalerie-farbcode",
  "karte-08-neckarsteg-pegel",
  "karte-09-deutschhof-was-passt-nicht",
  "karte-10-wartberg-hoehenblick",
  "karte-11-theresienwiese-lueckenlauf",
  "karte-12-schleuse-torpuzzle",
  "karte-13-neckarsteg-doppelpass",
  "karte-14-nsu-museum-zwillingsblick",
  "karte-15-stadtgalerie-team-tresor",
  "karte-16-hafen-lotsen",
  "karte-17-marktplatz-marktstand",
  "karte-18-kilianskirche-glockenfolge",
  "karte-19-audi-forum-taktstrasse",
  "karte-20-experimenta-forschungsteam",
  "karte-21-deutschhof-bildergeschichte",
  "karte-22-boeckingen-kurierfahrt",
  "karte-23-marktplatz-duell-tipp",
  "karte-24-schleuse-zweikampf",
  "karte-25-deutschhof-reizbild",
  "karte-26-neckarturm-turmduell",
  "karte-27-altstadt-brezelduell",
  "karte-28-bukowski-nachtduell",
  "karte-29-neckarsteg-pegelduell",
  "karte-30-wartberg-gipfelduell",
  "schleuse-horkheim",
  "zweirad-gang",
  "schleuse-waerter",
  "glocken-takt",
  "boot-parcours",
  "turm-blick",
  "labor-mix",
];

/**
 * Die sechs Heilbronn-Spiele und sechs Katalogkarten ersetzen die allgemeinen
 * Platzhalter in der Auswahl. Die alten acht und die fünf Flaggschiffe bleiben
 * im Code und sind weiterhin über ihre IDs erreichbar; sie werden nur nicht
 * mehr gezogen.
 */
export const FAMILY_MINIGAME_ACTIVE_IDS: FamilyMinigameId[] = [
  "zweirad-gang",
  "schleuse-waerter",
  "glocken-takt",
  "boot-parcours",
  "turm-blick",
  "labor-mix",
  "karte-01-hafen-blitz",
  "karte-02-zahlenjagd-campus",
  "karte-04-neckarturm-wie-weit",
  "karte-05-altstadt-wo-war-das",
  "karte-06-rathaus-sortieren",
  "karte-09-deutschhof-was-passt-nicht",
  "karte-03-merkfolge-kilianskirche",
  "karte-07-stadtgalerie-farbcode",
  "karte-08-neckarsteg-pegel",
  "karte-10-wartberg-hoehenblick",
  // Runde BE: die zehn Spiele mit eigener TV-Bühne stehen der Auswahl zur Verfügung.
  "schleusenwaerter",
  "glockentakt",
  "basstakt",
  "blitzduell",
  "blindstopp",
  "spurfolge",
  "gleichklang",
  "halteband",
  "signalwechsel",
  "saatkorb",
];

export const FAMILY_MINIGAME_CHOICE_MS = 8_000;
export const FAMILY_MINIGAME_OFFER_MS = 6_000;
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

export function familyMinigameCatalog(): ({
  id: FamilyMinigameId;
  title: string;
  description: string;
  durationMs: number;
} & FamilyMinigameMeta)[] {
  return FAMILY_MINIGAME_IDS.map((id) => ({
    id,
    title: MODULES[id].title,
    description: MODULES[id].description,
    durationMs: MODULES[id].durationMs,
    ...familyMinigameMeta(id),
  }));
}

export function familyMinigameMetaFor(id: FamilyMinigameId): FamilyMinigameMeta {
  return familyMinigameMeta(id);
}

export function familyMinigamePracticeMs(id: FamilyMinigameId): number {
  return familyMinigamePracticeDuration(id, MODULES[id].durationMs);
}

/**
 * Drei Karten für die Wahl. Solange der Katalog drei Formen hergibt, sind
 * alle drei Formen verschieden; sonst bleiben nur zwei übrig.
 */
export function pickFamilyMinigameChoices(
  history: FamilyMinigameId[],
  random: () => number = Math.random,
  poolIds: FamilyMinigameId[] = FAMILY_MINIGAME_IDS,
): FamilyMinigameId[] {
  const byForm = new Map<string, FamilyMinigameId[]>();
  for (const id of poolIds) {
    const form = familyMinigameMeta(id).form;
    byForm.set(form, [...(byForm.get(form) ?? []), id]);
  }
  const forms = [...byForm.keys()].sort();
  for (let index = forms.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [forms[index], forms[swap]] = [forms[swap], forms[index]];
  }
  const picked: FamilyMinigameId[] = [];
  for (const form of forms.slice(0, 3)) {
    const pool = (byForm.get(form) ?? []).filter((id) => !history.includes(id));
    const candidates = pool.length > 0 ? pool : (byForm.get(form) ?? []);
    const id = candidates[Math.floor(random() * candidates.length)];
    if (id) picked.push(id);
  }
  // Die sechs Heilbronn-Spiele haben alle dieselbe Form. Dann füllt die Wahl
  // mit weiteren noch nicht gezeigten Karten auf, statt nur eine anzubieten.
  const limit = Math.min(3, poolIds.length);
  if (picked.length < limit) {
    const fresh = poolIds.filter((id) => !picked.includes(id) && !history.includes(id));
    const fallback = fresh.length > 0 ? fresh : poolIds.filter((id) => !picked.includes(id));
    while (picked.length < limit && fallback.length > 0) {
      const index = Math.floor(random() * fallback.length);
      const [id] = fallback.splice(Math.min(fallback.length - 1, Math.max(0, index)), 1);
      if (id) picked.push(id);
    }
  }
  return picked.slice(0, limit);
}

/** Wählt ein noch nicht gespieltes Spiel; der Pool kann nach Modus gefiltert sein. */
export function pickFamilyMinigame(
  history: FamilyMinigameId[],
  random: () => number = Math.random,
  poolIds: FamilyMinigameId[] = FAMILY_MINIGAME_ACTIVE_IDS,
): FamilyMinigameId {
  const pool = poolIds.length > 0 ? poolIds : FAMILY_MINIGAME_ACTIVE_IDS;
  const used = new Set(history);
  const available = pool.filter((id) => !used.has(id));
  const candidates = available.length > 0 ? available : pool;
  return candidates[Math.min(candidates.length - 1, Math.max(0, Math.floor(random() * candidates.length)))];
}

export function startFamilyMinigameRun(
  id: FamilyMinigameId,
  players: FamilyMinigamePlayer[],
  now: number,
  random: () => number = Math.random,
  round = 1,
  options: {
    mode?: import("./types").FamilyMinigameMode;
    teams?: Record<string, string>;
    teamDefinitions?: import("./types").FamilyMinigameTeam[];
    durationMs?: number;
    practice?: boolean;
  } = {},
): { run: FamilyMinigameRun; bettingEndsAt: number; countdownEndsAt: number; endsAt: number } {
  const module = MODULES[id];
  const meta = familyMinigameMeta(id);
  const durationMs = Math.min(45_000, Math.max(1_000, options.durationMs ?? module.durationMs));
  const bettingEndsAt = now + FAMILY_MINIGAME_BETTING_MS;
  const countdownEndsAt = bettingEndsAt + FAMILY_MINIGAME_COUNTDOWN_MS;
  const endsAt = countdownEndsAt + durationMs;
  const mode = options.mode ?? "ffa";
  const teams = options.teams ?? {};
  const teamDefinitions = options.teamDefinitions ?? [];
  const runPlayers = players.map((player) => ({ id: player.id, name: player.name }));
  const run: FamilyMinigameRun = {
    gameId: id,
    title: module.title,
    players: runPlayers,
    startedAt: now,
    countdownEndsAt,
    endsAt,
    state: module.start({
      players: runPlayers,
      playAt: countdownEndsAt,
      endsAt,
      random,
      round,
      mode,
      teams,
      teamDefinitions,
    }),
    accepted: 0,
    mode,
    teams,
    teamDefinitions,
    form: meta.form,
    metric: meta.metric,
    practice: options.practice ?? false,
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
  const earlyEnd = module.endsAt?.(next.state, at);
  if (earlyEnd !== null && earlyEnd !== undefined) next.endsAt = Math.min(next.endsAt, earlyEnd);
  return next;
}

export function evaluateFamilyMinigame(
  run: FamilyMinigameRun,
  now: number,
): FamilyMinigameEvaluation {
  const meta = familyMinigameMeta(run.gameId);
  const evaluation = MODULES[run.gameId].evaluate(run.state, run.players, now);
  if (meta.form === "estimate" && !evaluation.hitRate) {
    const hits = evaluation.rows.filter((row) => row.valid).length;
    evaluation.hitRate = `${hits} von ${evaluation.rows.length} nah dran`;
  }
  if (!evaluation.coreValues) {
    evaluation.coreValues = Object.fromEntries(
      evaluation.rows.map((row) => [
        row.playerId,
        {
          value: row.score,
          display: row.label,
          unit: meta.metric.unit,
          better: meta.metric.better,
        },
      ]),
    );
  }
  return evaluation;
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
