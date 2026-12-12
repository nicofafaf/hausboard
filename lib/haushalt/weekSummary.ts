/**
 * Zahlen für den Wochenrückblick: Punkte je Person, bester Tag, was am
 * häufigsten liegen blieb und eingelöste Joker. Ein Satz Fazit, keine
 * Belehrung. Nur bestätigte Einträge zählen.
 */
import {
  startOfIsoWeek,
  weekKeyOf,
  weekdayShort,
  type DayKey,
} from "../date";
import type { TaskView } from "./board";
import type { CompletionRecord, PersonRecord } from "../types";
import type { RankingJoker } from "./weekRanking";
import { buildWahrheit } from "./wahrheit";

export interface SummaryPerson {
  personId: string;
  name: string;
  points: number;
  count: number;
}

export interface SummaryLeft {
  title: string;
  count: number;
}

export interface WeekSummary {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  people: SummaryPerson[];
  totalPoints: number;
  totalCount: number;
  activeDays: number;
  bestDay: { dayKey: DayKey; label: string; count: number } | null;
  left: SummaryLeft[];
  jokers: number;
  message: string;
}

function dayLabel(dayKey: DayKey): string {
  return `${weekdayShort(dayKey)}, ${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
}

export function buildWeekSummary(input: {
  dayKey: DayKey;
  people: PersonRecord[];
  tasks: TaskView[];
  completions: CompletionRecord[];
  jokers: RankingJoker[];
}): WeekSummary {
  const { dayKey, people, tasks, completions, jokers } = input;
  const from = startOfIsoWeek(dayKey);
  const to = dayKey;
  const active = people.filter(
    (person) => person.active && person.role !== "GUEST" && person.role !== "TV",
  );
  const activeIds = new Set(active.map((person) => person.id));

  const selected = completions.filter(
    (completion) =>
      (completion.status === "CONFIRMED" ||
        completion.status === "AUTO" ||
        completion.status === undefined) &&
      completion.completedOn >= from &&
      completion.completedOn <= to &&
      activeIds.has(completion.personId),
  );

  // Punkte und Erledigungen je Person kommen aus der einen Wahrheit.
  const wahrheit = buildWahrheit({ people: active, completions, tasks, dayKey });
  const rows: SummaryPerson[] = wahrheit.people
    .map((person) => ({
      personId: person.personId,
      name: person.name,
      points: person.points,
      count: person.done,
    }))
    .sort((left, right) => right.points - left.points || left.name.localeCompare(right.name, "de"));

  const byDay = new Map<DayKey, number>();
  for (const completion of selected) {
    byDay.set(completion.completedOn, (byDay.get(completion.completedOn) ?? 0) + 1);
  }
  const bestEntry = [...byDay.entries()].sort(
    (left, right) => right[1] - left[1] || left[0].localeCompare(right[0]),
  )[0];
  const bestDay = bestEntry
    ? { dayKey: bestEntry[0], label: dayLabel(bestEntry[0]), count: bestEntry[1] }
    : null;

  const leftMap = new Map<string, SummaryLeft>();
  for (const task of tasks) {
    if (task.scope !== "SHARED" || task.voluntary) continue;
    if (!task.due || task.completedInPeriod) continue;
    const current = leftMap.get(task.title);
    if (current) current.count += 1;
    else leftMap.set(task.title, { title: task.title, count: 1 });
  }
  const left = [...leftMap.values()]
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, "de"))
    .slice(0, 3);

  const jokerCount = jokers.filter(
    (joker) => joker.usedOn && joker.usedOn >= from && joker.usedOn <= to,
  ).length;

  const totalPoints = rows.reduce((sum, row) => sum + row.points, 0);
  const totalCount = rows.reduce((sum, row) => sum + row.count, 0);
  const activeDays = byDay.size;

  const doneLabel = totalCount === 1 ? "1 erledigtes Ding" : `${totalCount} erledigte Dinge`;

  let message: string;
  if (totalCount === 0) {
    message = "Diese Woche ist noch nichts eingetragen.";
  } else if (bestDay) {
    message = `${totalPoints} Punkte und ${doneLabel}, am meisten am ${bestDay.label}`;
  } else {
    message = `${totalPoints} Punkte und ${doneLabel}.`;
  }

  return {
    weekKey: weekKeyOf(dayKey),
    from,
    to,
    people: rows,
    totalPoints,
    totalCount,
    activeDays,
    bestDay,
    left,
    jokers: jokerCount,
    message,
  };
}
