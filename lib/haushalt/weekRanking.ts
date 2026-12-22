/**
 * Wochen-Sieger: die laufende Woche als kurze Rangliste. Punkte und erledigte
 * Aufgaben zählen nur bestätigte Einträge; Bestätigungen sind die, die jemand
 * für andere gegeben hat. Bei Punktgleichstand teilen sich alle den Sieg.
 */
import { endOfIsoWeek, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { CompletionRecord, PersonRecord } from "../types";
import { buildWahrheit, settled } from "./wahrheit";
import { residents } from "./residents";

export interface WeekRankPerson {
  personId: string;
  name: string;
  points: number;
  done: number;
  confirmed: number;
  jokers: number;
}

export interface WeekRanking {
  weekKey: string;
  from: DayKey;
  to: DayKey;
  rows: WeekRankPerson[];
  winners: WeekRankPerson[];
  tie: boolean;
  totalPoints: number;
  hasData: boolean;
}

export interface RankingJoker {
  personId: string;
  usedOn: DayKey | null;
}

/** Rangliste der Woche, die `dayKey` enthält. Ab Montag 00:00 ist es eine neue. */
export function buildWeekRanking(
  people: PersonRecord[],
  completions: CompletionRecord[],
  jokers: RankingJoker[],
  dayKey: DayKey,
): WeekRanking {
  const from = startOfIsoWeek(dayKey);
  const to = endOfIsoWeek(dayKey);
  const active = residents(people);
  const activeIds = new Set(active.map((person) => person.id));

  // Punkte und Erledigungen kommen aus der einen Wahrheit; hier kommen nur
  // Bestätigungen und Joker dazu.
  const wahrheit = buildWahrheit({ people: active, completions, tasks: [], dayKey });
  const rows: WeekRankPerson[] = wahrheit.people.map((person) => ({
    personId: person.personId,
    name: person.name,
    points: person.points,
    done: person.done,
    confirmed: 0,
    jokers: 0,
  }));
  const byId = new Map(rows.map((row) => [row.personId, row]));

  for (const completion of completions) {
    if (!settled(completion.status)) continue;
    if (completion.completedOn < from || completion.completedOn > to) continue;
    if (!activeIds.has(completion.personId)) continue;
    const confirmedBy = completion.confirmedByPersonId;
    if (confirmedBy && confirmedBy !== completion.personId) {
      const helper = byId.get(confirmedBy);
      if (helper) helper.confirmed += 1;
    }
  }

  for (const joker of jokers) {
    if (!joker.usedOn || joker.usedOn < from || joker.usedOn > to) continue;
    const row = byId.get(joker.personId);
    if (row) row.jokers += 1;
  }

  rows.sort(
    (left, right) =>
      right.points - left.points ||
      right.done - left.done ||
      right.confirmed - left.confirmed ||
      left.name.localeCompare(right.name, "de"),
  );

  const totalPoints = rows.reduce((sum, row) => sum + row.points, 0);
  const best = rows[0]?.points ?? 0;
  const winners = best > 0 ? rows.filter((row) => row.points === best) : [];

  return {
    weekKey: weekKeyOf(dayKey),
    from,
    to,
    rows,
    winners,
    tie: winners.length > 1,
    totalPoints,
    hasData: rows.some((row) => row.done > 0),
  };
}

/** „Nico", „Nico und Selina", „Nico, Selina und Lukas" – ruhig, ohne Zusatz. */
export function winnerNames(winners: WeekRankPerson[]): string {
  const names = winners.map((winner) => winner.name);
  if (names.length === 0) return "Noch offen";
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} und ${names[names.length - 1]}`;
}
