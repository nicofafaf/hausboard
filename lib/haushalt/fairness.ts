/**
 * Fairness im Haushalt: Punkte der Woche je Person, die eigene Erwartung und
 * die offenen Aufgaben in der Reihenfolge, in der sie dran sind.
 *
 * Reine Rechnung, keine Datenbank. Erwartung = (Punkte diese Woche + offene
 * Punkte der Aufgaben, die diese Woche fällig sind) / Anzahl der Personen.
 * Die Punkte kommen aus den Aufgaben, kein Festwert.
 */
import { addDays, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "./board";

export interface FairnessPerson {
  personId: string;
  name: string;
  points: number;
  done: number;
  /** Gleichmäßiger Anteil an der Wochenarbeit. */
  expectation: number;
  /** points / expectation; 0 bei leerer Woche. */
  percent: number;
  /** Hat den eigenen Anteil erreicht. */
  above: boolean;
}

export interface Fairness {
  weekKey: string;
  people: FairnessPerson[];
  totalPoints: number;
  expectation: number;
  /** Person mit den meisten Punkten; null, wenn niemand Punkte hat. */
  topId: string | null;
  sentence: string;
}

function settled(status: string | undefined): boolean {
  return status === "CONFIRMED" || status === "AUTO" || status === undefined;
}

/** Ein Satz ohne Fachwort: was ist als Nächstes zu tun. */
export function fairnessSentence(rows: FairnessPerson[]): string {
  if (rows.length === 0) return "Noch niemand im Haushalt.";
  if (rows.every((row) => row.percent >= 1)) return "Alle haben ihren Anteil geschafft.";
  const lowest = [...rows].sort(
    (left, right) => left.percent - right.percent || left.name.localeCompare(right.name, "de"),
  )[0];
  if (lowest.points === 0) return `${lowest.name} hat diese Woche noch nichts gemacht.`;
  const missing = Math.max(1, Math.ceil(lowest.expectation - lowest.points));
  return `${lowest.name} hat noch ${missing} ${missing === 1 ? "Punkt" : "Punkte"} vor sich.`;
}

export function buildFairness(
  people: PersonRecord[],
  completions: CompletionRecord[],
  weekTasks: TaskView[],
  dayKey: DayKey,
): Fairness {
  const from = startOfIsoWeek(dayKey);
  const to = addDays(from, 6);
  const active = people.filter((person) => person.active);
  const rows = active.map((person) => ({
    personId: person.id,
    name: person.name,
    points: 0,
    done: 0,
  }));
  const byId = new Map(rows.map((row) => [row.personId, row]));

  for (const completion of completions) {
    if (!settled(completion.status)) continue;
    if (completion.completedOn < from || completion.completedOn > to) continue;
    const row = byId.get(completion.personId);
    if (!row) continue;
    row.points += completion.points;
    row.done += 1;
  }

  // Nur Aufgaben, die diese Woche fällig sind – mit genau ihren Punkten.
  const openPoints = weekTasks
    .filter((task) => task.due && !task.completedInPeriod && !task.voluntary)
    .reduce((sum, task) => sum + Math.max(0, task.points), 0);

  const earned = rows.reduce((sum, row) => sum + row.points, 0);
  const totalPoints = earned + openPoints;
  const expectation = rows.length > 0 ? totalPoints / rows.length : 0;
  const peopleRows: FairnessPerson[] = rows.map((row) => ({
    ...row,
    expectation,
    percent: expectation > 0 ? row.points / expectation : 0,
    above: expectation > 0 && row.points >= expectation,
  }));
  const top = [...peopleRows].sort((left, right) => right.points - left.points)[0] ?? null;

  return {
    weekKey: weekKeyOf(dayKey),
    people: peopleRows,
    totalPoints,
    expectation,
    topId: top && top.points > 0 ? top.personId : null,
    sentence: fairnessSentence(peopleRows),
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

/** „seit 3 Tagen“, „seit gestern“, „neu“. */
export function openSinceLabel(daysSince: number | null): string {
  if (daysSince === null) return "neu";
  if (daysSince <= 0) return "seit heute";
  if (daysSince === 1) return "seit gestern";
  return `seit ${daysSince} Tagen`;
}
