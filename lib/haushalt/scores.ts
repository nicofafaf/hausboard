/**
 * Punkte-Stand: Wochenpunkte je Person plus laufendes Gesamt.
 * Reine Aggregation, keine Abzüge, kein Verfall.
 */
import { endOfIsoWeek, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { PersonRecord } from "../types";

export interface ScoreEntry {
  personId: string;
  points: number;
  completedOn: DayKey;
}

export interface PersonScore {
  personId: string;
  name: string;
  week: number;
  total: number;
  today: number;
}

export interface ScoreBoard {
  weekKey: string;
  weekStart: DayKey;
  weekEnd: DayKey;
  rows: PersonScore[];
  weekTotal: number;
  totalPoints: number;
}

export function buildScoreBoard(
  people: PersonRecord[],
  entries: ScoreEntry[],
  dayKey: DayKey,
): ScoreBoard {
  const weekStart = startOfIsoWeek(dayKey);
  const weekEnd = endOfIsoWeek(dayKey);

  const rows: PersonScore[] = people.map((person) => ({
    personId: person.id,
    name: person.name,
    week: 0,
    total: 0,
    today: 0,
  }));
  const byId = new Map(rows.map((row) => [row.personId, row]));

  for (const entry of entries) {
    const row = byId.get(entry.personId);
    if (!row) continue;
    row.total += entry.points;
    if (entry.completedOn >= weekStart && entry.completedOn <= weekEnd) row.week += entry.points;
    if (entry.completedOn === dayKey) row.today += entry.points;
  }

  return {
    weekKey: weekKeyOf(dayKey),
    weekStart,
    weekEnd,
    rows,
    weekTotal: rows.reduce((sum, row) => sum + row.week, 0),
    totalPoints: rows.reduce((sum, row) => sum + row.total, 0),
  };
}
