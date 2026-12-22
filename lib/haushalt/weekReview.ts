/**
 * Wochenrückblick: letzte Woche in Punkten je Person, wer am häufigsten dran
 * war und was liegen blieb. Dazu die letzten vier Wochen als Balken.
 *
 * Reine Rechnung aus dem Verlauf und den offenen Aufgaben.
 */
import { addDays, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { PersonRecord } from "../types";
import type { TaskView } from "./board";
import type { HistoryEntry } from "./history";
import { residents } from "./residents";

export interface ReviewPerson {
  personId: string;
  name: string;
  points: number;
  done: number;
}

export interface ReviewOldest {
  taskId: string;
  title: string;
  daysSince: number | null;
}

export interface WeekReview {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  people: ReviewPerson[];
  totalPoints: number;
  /** Wer am häufigsten dran war; null bei leerer Woche. */
  topName: string | null;
  topDone: number;
  openCount: number;
  oldest: ReviewOldest[];
}

export interface ReviewWeek {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  people: ReviewPerson[];
  totalPoints: number;
}

function sumWeek(
  entries: HistoryEntry[],
  people: PersonRecord[],
  from: DayKey,
  to: DayKey,
): ReviewPerson[] {
  const active = residents(people);
  const rows = active.map((person) => ({
    personId: person.id,
    name: person.name,
    points: 0,
    done: 0,
  }));
  const byId = new Map(rows.map((row) => [row.personId, row]));
  for (const entry of entries) {
    if (entry.completedOn < from || entry.completedOn > to) continue;
    const row = byId.get(entry.personId);
    if (!row) continue;
    row.points += entry.points;
    row.done += 1;
  }
  return rows;
}

/** Die zwei ältesten offenen Aufgaben: größte Zahl Tage zuerst. */
export function oldestOpen(tasks: TaskView[], count = 2): ReviewOldest[] {
  return [...tasks]
    .filter((task) => !task.completedInPeriod && !task.voluntary)
    .sort(
      (left, right) =>
        (right.daysSince ?? -1) - (left.daysSince ?? -1) ||
        left.title.localeCompare(right.title, "de"),
    )
    .slice(0, count)
    .map((task) => ({ taskId: task.id, title: task.title, daysSince: task.daysSince }));
}

export function buildWeekReview(
  entries: HistoryEntry[],
  people: PersonRecord[],
  openTasks: TaskView[],
  dayKey: DayKey,
): WeekReview {
  const thisMonday = startOfIsoWeek(dayKey);
  const from = addDays(thisMonday, -7);
  const to = addDays(thisMonday, -1);
  const rows = sumWeek(entries, people, from, to);
  const totalPoints = rows.reduce((sum, row) => sum + row.points, 0);
  const top = [...rows].sort(
    (left, right) => right.done - left.done || right.points - left.points || left.name.localeCompare(right.name, "de"),
  )[0];
  const open = openTasks.filter((task) => !task.completedInPeriod && !task.voluntary);

  return {
    weekKey: weekKeyOf(from),
    from,
    to,
    people: rows,
    totalPoints,
    topName: top && top.done > 0 ? top.name : null,
    topDone: top?.done ?? 0,
    openCount: open.length,
    oldest: oldestOpen(openTasks),
  };
}

/** Die letzten vier Wochen, älteste zuerst, die laufende Woche zuletzt. */
export function buildFourWeeks(
  entries: HistoryEntry[],
  people: PersonRecord[],
  dayKey: DayKey,
): ReviewWeek[] {
  const thisMonday = startOfIsoWeek(dayKey);
  return [3, 2, 1, 0].map((back) => {
    const from = addDays(thisMonday, -7 * back);
    const to = addDays(from, 6);
    const rows = sumWeek(entries, people, from, to);
    return {
      weekKey: weekKeyOf(from),
      from,
      to,
      people: rows,
      totalPoints: rows.reduce((sum, row) => sum + row.points, 0),
    };
  });
}
