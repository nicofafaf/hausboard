/**
 * Wochenrückblick: was in dieser Woche schon geschafft wurde – freundlich,
 * ohne Ranking, ohne Abzüge. Private Einträge kommen nur an, wenn der
 * Datenzugriff sie für die betrachtende Person freigegeben hat.
 */
import { startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { HistoryEntry } from "./history";
import type { PersonRecord } from "../types";

export interface ReviewPerson {
  personId: string;
  name: string;
  count: number;
  points: number;
}

export interface ReviewHighlight {
  title: string;
  areaName: string;
  count: number;
}

export interface WeekReview {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  totalCount: number;
  totalPoints: number;
  activeDays: number;
  people: ReviewPerson[];
  highlights: ReviewHighlight[];
  message: string;
}

export function buildWeekReview(
  entries: HistoryEntry[],
  people: PersonRecord[],
  dayKey: DayKey,
): WeekReview {
  const from = startOfIsoWeek(dayKey);
  const activeIds = new Set(
    people
      .filter((person) => person.active && person.role !== "GUEST" && person.role !== "TV")
      .map((person) => person.id),
  );
  const selected = entries.filter(
    (entry) =>
      entry.completedOn >= from &&
      entry.completedOn <= dayKey &&
      activeIds.has(entry.personId),
  );

  const peopleRows: ReviewPerson[] = people
    .filter((person) => person.active)
    .map((person) => {
      const own = selected.filter((entry) => entry.personId === person.id);
      return {
        personId: person.id,
        name: person.name,
        count: own.length,
        points: own.reduce((sum, entry) => sum + entry.points, 0),
      };
    })
    .filter((person) => person.count > 0)
    .sort((a, b) => b.count - a.count || b.points - a.points || a.name.localeCompare(b.name, "de"));

  const byTask = new Map<string, ReviewHighlight>();
  for (const entry of selected) {
    const current = byTask.get(entry.taskId);
    if (current) {
      current.count += 1;
    } else {
      byTask.set(entry.taskId, {
        title: entry.taskTitle,
        areaName: entry.areaName,
        count: 1,
      });
    }
  }

  const highlights = [...byTask.values()]
    .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title, "de"))
    .slice(0, 3);

  const totalCount = selected.length;
  const totalPoints = selected.reduce((sum, entry) => sum + entry.points, 0);
  const activeDays = new Set(selected.map((entry) => entry.completedOn)).size;

  let message: string;
  if (totalCount === 0) {
    message = "Diese Woche ist noch nichts eingetragen – kein Muss, das Haus läuft auch so.";
  } else if (totalCount < 5) {
    message = "Ein paar kleine Dinge sind schon geschafft. Das zählt.";
  } else {
    message = `${totalCount} Dinge sind diese Woche schon erledigt. Danke fürs Dranbleiben.`;
  }

  return {
    weekKey: weekKeyOf(dayKey),
    from,
    to: dayKey,
    totalCount,
    totalPoints,
    activeDays,
    people: peopleRows,
    highlights,
    message,
  };
}
