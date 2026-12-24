/**
 * Speichern des Wochenzugs. Der Ablauf ist als reine Regel über eine kleine
 * Ablage-Schnittstelle geschrieben (WeekDrawStore), damit Rechte, Läufe und
 * Alt-Ergebnisse ohne Datenbank prüfbar sind. Die Postgres-Umsetzung steht in
 * lib/zug/server.ts.
 */
import { isHousehold, type Viewer } from "../access";
import { weekKeyOf, type DayKey } from "../date";
import type { PersonRecord, TaskRecord } from "../types";
import {
  DRAW_RUN_LIMIT,
  computeWeekDraw,
  previousWeekKeys,
  sortAssignments,
  type DrawHistoryWeek,
} from "./fairness";
import type { WeekDrawRecord } from "./view";

export interface WeekDrawRun {
  id: string;
  run: number;
  createdAt: string;
}

export interface WeekDrawStore {
  /** Alle Läufe dieser Woche (mindestens mit Nummer). */
  runsForWeek(weekKey: string): Promise<WeekDrawRun[]>;
  /** Gespeicherte Läufe der genannten Wochen (für fairness über Wochen). */
  historyForWeeks(weekKeys: string[]): Promise<WeekDrawRecord[]>;
  /** Legt einen neuen Lauf mit allen Zuteilungen an; alte Läufe bleiben. */
  saveDraw(input: {
    weekKey: string;
    run: number;
    seed: string;
    createdBy: string | null;
    createdAt: string;
    assignments: WeekDrawRecord["assignments"];
  }): Promise<WeekDrawRecord>;
}

export interface StartDrawInput {
  store: WeekDrawStore;
  viewer: Viewer | null;
  confirm: boolean;
  dayKey: DayKey;
  people: PersonRecord[];
  tasks: TaskRecord[];
  now?: () => string;
}

export type StartDrawResult =
  | { ok: true; record: WeekDrawRecord; runsUsed: number }
  | { ok: false; status: 400 | 403 | 409; error: string };

/** Start und Neustart darf nur ein Bewohner (Haushalt, Rolle ADMIN). */
export function canStartWeekDraw(viewer: Viewer | null): boolean {
  return isHousehold(viewer);
}

/** Aus den vorhandenen Läufen den nächsten: 1, 2 oder gesperrt. */
export function nextDrawRun(runs: { run: number }[]): { ok: true; run: number } | { ok: false } {
  const highest = runs.reduce((max, entry) => Math.max(max, entry.run), 0);
  if (highest >= DRAW_RUN_LIMIT) return { ok: false };
  return { ok: true, run: highest + 1 };
}

/** Der gültige Lauf einer Woche: der höchste gespeicherte. */
export function activeRun(records: WeekDrawRecord[]): WeekDrawRecord | null {
  return records.reduce<WeekDrawRecord | null>(
    (best, record) => (!best || record.run > best.run ? record : best),
    null,
  );
}

/**
 * Startet den Zug für eine Woche: prüft Rechte und Bestätigung, berechnet die
 * Verteilung aus der Historie der letzten zwei Wochen und speichert einen
 * neuen Lauf. Ein alter Lauf wird nie überschrieben.
 */
export async function startWeekDraw(input: StartDrawInput): Promise<StartDrawResult> {
  if (!canStartWeekDraw(input.viewer) || input.viewer?.kind !== "family") {
    return { ok: false, status: 403, error: "Den Wochenzug startet ein Bewohner. Frag eine Bewohner-Person." };
  }
  if (input.confirm !== true) {
    return { ok: false, status: 400, error: "Der Zug ist noch nicht bestätigt. Bestätige ihn zuerst." };
  }

  const weekKey = weekKeyOf(input.dayKey);
  const runs = await input.store.runsForWeek(weekKey);
  const next = nextDrawRun(runs);
  if (!next.ok) {
    return {
      ok: false,
      status: 409,
      error: "Diese Woche wurde schon einmal neu gezogen.",
    };
  }

  const { prevWeekKey, prevTwoWeekKeys } = previousWeekKeys(input.dayKey);
  const historyRecords = await input.store.historyForWeeks(prevTwoWeekKeys);
  // Je Woche zählt der gültige (höchste) Lauf, nicht ein verworfener Entwurf.
  const byWeek = new Map<string, WeekDrawRecord>();
  for (const record of historyRecords) {
    const current = byWeek.get(record.weekKey);
    if (!current || record.run > current.run) byWeek.set(record.weekKey, record);
  }
  const history: DrawHistoryWeek[] = [...byWeek.values()].map((record) => ({
    weekKey: record.weekKey,
    assignments: record.assignments.map((entry) => ({
      taskId: entry.taskId,
      personId: entry.personId,
      points: entry.points,
      scope: entry.scope,
    })),
  }));

  const computed = computeWeekDraw({
    weekKey,
    run: next.run,
    people: input.people,
    tasks: input.tasks,
    history,
    prevWeekKey,
    prevTwoWeekKeys,
  });

  const sorted = sortAssignments(computed.assignments);
  const createdAt = (input.now ?? (() => new Date().toISOString()))();
  const saveInput = {
    weekKey,
    run: next.run,
    seed: computed.seed,
    createdBy: input.viewer.personId,
    createdAt,
    assignments: sorted.map((entry, index) => ({
      taskId: entry.taskId,
      personId: entry.personId,
      title: entry.title,
      points: entry.points,
      scope: entry.scope,
      sortOrder: index,
    })),
  };

  // Ein gleichzeitiger zweiter Start mit derselben Laufnummer verliert am
  // eindeutigen Schlüssel (weekKey, run); der Fehler wird als „schon gezogen“ gemeldet.
  let record: WeekDrawRecord;
  try {
    record = await input.store.saveDraw(saveInput);
  } catch (error) {
    if (isUniqueConflict(error)) {
      return { ok: false, status: 409, error: "Diese Woche wurde schon einmal neu gezogen." };
    }
    throw error;
  }

  return { ok: true, record, runsUsed: next.run };
}

function isUniqueConflict(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return code === "P2002";
}

/** Ablage im Speicher – für Tests und als Vorbild für die Postgres-Umsetzung. */
export function createMemoryWeekDrawStore(): WeekDrawStore & {
  records: WeekDrawRecord[];
} {
  const records: WeekDrawRecord[] = [];
  let counter = 0;
  return {
    records,
    async runsForWeek(weekKey) {
      return records
        .filter((record) => record.weekKey === weekKey)
        .map((record) => ({ id: record.id, run: record.run, createdAt: record.createdAt }));
    },
    async historyForWeeks(weekKeys) {
      return records
        .filter((record) => weekKeys.includes(record.weekKey))
        .map((record) => ({ ...record, assignments: record.assignments.map((entry) => ({ ...entry })) }));
    },
    async saveDraw(input) {
      if (records.some((record) => record.weekKey === input.weekKey && record.run === input.run)) {
        const conflict = new Error("Lauf existiert bereits") as Error & { code?: string };
        conflict.code = "P2002";
        throw conflict;
      }
      counter += 1;
      const record: WeekDrawRecord = {
        id: `draw-${counter}`,
        weekKey: input.weekKey,
        run: input.run,
        seed: input.seed,
        createdBy: input.createdBy,
        createdAt: input.createdAt,
        assignments: input.assignments.map((entry) => ({ ...entry })),
      };
      records.push(record);
      return { ...record, assignments: record.assignments.map((entry) => ({ ...entry })) };
    },
  };
}
