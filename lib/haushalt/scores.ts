/**
 * Punkte-Stand: Wochenpunkte je Person plus laufendes Gesamt.
 * Reine Aggregation, keine Abzüge, kein Verfall.
 */
import { endOfIsoWeek, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { PersonRecord } from "../types";
import { buildWahrheit } from "./wahrheit";
import { residents } from "./residents";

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
  people = residents(people);

  // Wochenpunkte und „heute“ kommen aus der einen Wahrheit; das laufende
  // Gesamt zählt hier alle Einträge.
  const wahrheit = buildWahrheit({ people, completions: entries, tasks: [], dayKey });
  const weekById = new Map(wahrheit.people.map((person) => [person.personId, person]));

  const rows: PersonScore[] = people.map((person) => {
    const truth = weekById.get(person.id);
    return {
      personId: person.id,
      name: person.name,
      week: truth?.points ?? 0,
      total: 0,
      today: truth?.today ?? 0,
    };
  });
  const byId = new Map(rows.map((row) => [row.personId, row]));

  for (const entry of entries) {
    const row = byId.get(entry.personId);
    if (!row) continue;
    row.total += entry.points;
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
