/**
 * Fairness im Haushalt: die Zahlen kommen aus `wahrheit.ts`, hier stehen nur
 * die Listen für die Oberfläche (offene Aufgaben, Reihenfolge, Text).
 */
import { addDays, endOfIsoWeek, type DayKey } from "../date";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "./board";
import {
  buildWahrheit,
  wahrheitSentence,
  type WahrheitPerson,
} from "./wahrheit";

export type FairnessPerson = WahrheitPerson;

export interface Fairness {
  weekKey: string;
  people: FairnessPerson[];
  totalPoints: number;
  expectation: number;
  /** Person mit den meisten Punkten; null, wenn niemand Punkte hat. */
  topId: string | null;
  sentence: string;
}

/** Ein Satz ohne Fachwort: was ist als Nächstes zu tun. */
export const fairnessSentence = wahrheitSentence;

/** Die Zahlen der Woche – dieselbe Quelle wie überall. */
export function buildFairness(
  people: PersonRecord[],
  completions: CompletionRecord[],
  weekTasks: TaskView[],
  dayKey: DayKey,
): Fairness {
  const wahrheit = buildWahrheit({ people, completions, tasks: weekTasks, dayKey });
  return {
    weekKey: wahrheit.weekKey,
    people: wahrheit.people,
    totalPoints: wahrheit.totalPoints,
    expectation: wahrheit.expectation,
    topId: wahrheit.topId,
    sentence: wahrheit.sentence,
  };
}

export interface OpenTaskRow {
  task: TaskView;
  /** 0 überfällig, 1 heute, 2 morgen, 3 später. */
  rank: number;
}

/** Überfällig zuerst, dann heute, dann morgen. */
export function dueRank(task: TaskView, dayKey: DayKey): number {
  if (task.overdue) return 0;
  if (task.due) return 1;
  if (task.dueOn !== null && task.dueOn === addDays(dayKey, 1)) return 2;
  return 3;
}

/** Offene Aufgaben in der Reihenfolge, in der sie dran sind. */
export function openTaskRows(tasks: TaskView[], dayKey: DayKey): OpenTaskRow[] {
  const tomorrow = addDays(dayKey, 1);
  return tasks
    .filter(
      (task) =>
        !task.completedInPeriod &&
        !task.voluntary &&
        (task.due || task.overdue || (task.dueOn !== null && task.dueOn <= tomorrow)),
    )
    .map((task) => ({ task, rank: dueRank(task, dayKey) }))
    .sort(
      (left, right) =>
        left.rank - right.rank ||
        (right.task.daysSince ?? -1) - (left.task.daysSince ?? -1) ||
        left.task.title.localeCompare(right.task.title, "de"),
    );
}

/**
 * Zwei Listen: mit Punkten für die offene Liste, ohne Punkte für die eigene
 * Zeile „Ohne Punkte“ darunter.
 */
export function splitByPoints(rows: OpenTaskRow[]): { scored: OpenTaskRow[]; zero: OpenTaskRow[] } {
  return {
    scored: rows.filter((row) => row.task.points > 0),
    zero: rows.filter((row) => row.task.points <= 0),
  };
}

export interface OpenGroups {
  /** Überfällig, heute fällig oder jetzt fällig (nicht Wochenrhythmus). */
  today: OpenTaskRow[];
  /** Wochenaufgaben und Aufgaben mit Datum bis Sonntag. */
  week: OpenTaskRow[];
  /** Noch nicht fällig, aber mit Punkten. */
  later: OpenTaskRow[];
  /** Offene Aufgaben ohne Punkte. */
  zero: OpenTaskRow[];
}

/**
 * Offene Aufgaben in die vier Gruppen der Haus-Seite teilen:
 * heute fällig, diese Woche, später, ohne Punkte.
 *
 * - Heute fällig: überfällig oder jetzt fällig (Intervalle, Einmaliges,
 *   nach Bedarf).
 * - Diese Woche: wöchentliche Aufgaben (auch Rotation/Saison) und feste
 *   Termine bis Sonntag.
 * - Später: noch nicht fällige Aufgaben mit Punkten.
 * - Ohne Punkte: offene Aufgaben mit 0 Punkten (selbst angelegte Aufgaben).
 */
export function groupOpenTasks(tasks: TaskView[], dayKey: DayKey): OpenGroups {
  const dueRows = openTaskRows(tasks, dayKey);
  const { scored, zero } = splitByPoints(dueRows);
  const weekEnd = endOfIsoWeek(dayKey);
  const today: OpenTaskRow[] = [];
  const week: OpenTaskRow[] = [];

  for (const row of scored) {
    const type = row.task.rhythm.type;
    const dueThisWeek =
      row.task.dueOn !== null && row.task.dueOn > dayKey && row.task.dueOn <= weekEnd;
    const weeklyRhythm =
      type === "weekly" || type === "weekly_rotation" || type === "seasonal";
    if (!row.task.overdue && (weeklyRhythm || dueThisWeek)) {
      week.push(row);
    } else {
      today.push(row);
    }
  }

  const dueIds = new Set(dueRows.map((row) => row.task.id));
  const later: OpenTaskRow[] = tasks
    .filter(
      (task) =>
        task.points > 0 &&
        !task.completedInPeriod &&
        !task.voluntary &&
        task.status === "open" &&
        !dueIds.has(task.id),
    )
    .map((task) => ({ task, rank: 3 }))
    .sort((left, right) => left.task.title.localeCompare(right.task.title, "de"));

  return { today, week, later, zero };
}

/** „seit 3 Tagen“, „seit gestern“, „neu“. */
export function openSinceLabel(daysSince: number | null): string {
  if (daysSince === null) return "neu";
  if (daysSince <= 0) return "seit heute";
  if (daysSince === 1) return "seit gestern";
  return `seit ${daysSince} Tagen`;
}
