/**
 * Gemeinsame Last über mehrere Wochen: nur Gemeinschaftsaufgaben, keine
 * privaten Bereiche, kein Ranking. Die Übersicht zeigt, wie sich die Arbeit
 * verteilt – als Anlass für einen Tausch, nicht als Wettbewerb.
 */
import { addDays, startOfIsoWeek, type DayKey } from "./date";
import type { HistoryEntry } from "./haushalt/history";
import type { PersonRecord } from "./types";
import { residents } from "./haushalt/residents";

export interface LoadPerson {
  personId: string;
  name: string;
  count: number;
  points: number;
  /** Anteil an allen gemeinsamen Erledigungen, 0–1. */
  share: number;
}

export interface LoadBalance {
  weeks: number;
  from: DayKey;
  to: DayKey;
  totalCount: number;
  totalPoints: number;
  spread: number;
  people: LoadPerson[];
  message: string;
}

export function buildLoadBalance(
  entries: HistoryEntry[],
  people: PersonRecord[],
  dayKey: DayKey,
  weeks = 4,
): LoadBalance {
  const weekStart = startOfIsoWeek(dayKey);
  const safeWeeks = Math.max(1, Math.floor(weeks));
  const from = addDays(weekStart, -7 * (safeWeeks - 1));

  const active = residents(people);
  const activeIds = new Set(active.map((person) => person.id));
  const selected = entries.filter(
    (entry) =>
      entry.completedOn >= from &&
      entry.completedOn <= dayKey &&
      activeIds.has(entry.personId) &&
      entry.scope !== "PRIVATE",
  );

  const totalCount = selected.length;
  const totalPoints = selected.reduce((sum, entry) => sum + entry.points, 0);

  const rows: LoadPerson[] = active
    .map((person) => {
      const own = selected.filter((entry) => entry.personId === person.id);
      return {
        personId: person.id,
        name: person.name,
        count: own.length,
        points: own.reduce((sum, entry) => sum + entry.points, 0),
        share: totalCount > 0 ? own.length / totalCount : 0,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "de"));

  const counts = rows.map((row) => row.count);
  const spread = counts.length > 0 ? Math.max(...counts) - Math.min(...counts) : 0;

  let message: string;
  if (totalCount === 0) {
    message = "Noch nichts Gemeinsames in vier Wochen.";
  } else if (totalCount < 4) {
    message = "Wenige gemeinsame Aufgaben in vier Wochen.";
  } else if (spread <= 2) {
    message = "Gut verteilt.";
  } else {
    const top = rows[0];
    message = `Mehr lag zuletzt bei ${top.name}.`;
  }

  return {
    weeks: safeWeeks,
    from,
    to: dayKey,
    totalCount,
    totalPoints,
    spread,
    people: rows,
    message,
  };
}
