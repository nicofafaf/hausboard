/**
 * Wer macht was: je Person bis zu zwei konkrete Aufgaben für heute.
 *
 * Reine Rechnung, damit die Bühne nur zeichnet. Die offenen Aufgaben und ihre
 * Pflicht kommen aus `wahrheit.ts`. Regeln:
 * - Überfällige zuerst, dann heute fällige, dann der Rest nach Alter: die
 *   älteste zuerst, „noch nie erledigt“ gilt als am ältesten.
 * - Fest zugeordnete Aufgaben bleiben bei ihrer Person. Gemeinsame Aufgaben
 *   verteilen sich der Reihe nach auf die Personen, damit niemand leer dasteht.
 * - Höchstens zwei je Person. Die Spalte mit den meisten Pflicht-Aufgaben
 *   steht links; bei Gleichstand bleibt die feste Reihenfolge.
 */
import type { PersonRecord } from "../types";
import type { TaskView } from "./board";
import type { WahrheitOpenRow } from "./wahrheit";

/** So viele Aufgaben stehen je Person. */
export const NEXT_MAX = 2;

export interface NextTask {
  id: string;
  title: string;
  overdue: boolean;
}

export interface PersonNext {
  personId: string;
  name: string;
  /** Pflicht-Aufgaben dieser Person – entscheidet über die Spaltenreihenfolge. */
  must: number;
  tasks: NextTask[];
}

interface Open {
  row: WahrheitOpenRow;
  view: TaskView;
  /** 0 überfällig, 1 heute fällig, 2 der Rest. */
  bucket: number;
  /** Alter in Tagen; nie erledigt zählt als unendlich alt. */
  age: number;
}

function bucketOf(row: WahrheitOpenRow): number {
  if (row.overdue) return 0;
  if (row.mustToday) return 1;
  return 2;
}

/** Älter heißt weiter vorn: mehr Tage seit der letzten Erledigung. */
function ageOf(view: TaskView): number {
  if (view.daysSince === null) return Number.POSITIVE_INFINITY;
  return view.daysSince;
}

function before(left: Open, right: Open): number {
  return (
    left.bucket - right.bucket ||
    right.age - left.age ||
    left.row.title.localeCompare(right.row.title, "de")
  );
}

/** Die feste Person einer Aufgabe: feste Zuordnung oder genau ein Besitzer. */
function fixedOwner(view: TaskView, peopleById: Map<string, PersonRecord>): string | null {
  if (view.assigneeId && peopleById.has(view.assigneeId)) return view.assigneeId;
  if (view.ownerIds.length === 1 && peopleById.has(view.ownerIds[0])) return view.ownerIds[0];
  return null;
}

export function nextForPeople(input: {
  rows: WahrheitOpenRow[];
  tasks: TaskView[];
  people: PersonRecord[];
}): PersonNext[] {
  const people = input.people;
  if (people.length === 0) return [];

  const byId = new Map(input.tasks.map((task) => [task.id, task]));
  const peopleById = new Map(people.map((person) => [person.id, person]));
  const order = new Map(people.map((person, index) => [person.id, index]));

  const open: Open[] = [];
  for (const row of input.rows) {
    const view = byId.get(row.id);
    if (!view) continue;
    open.push({ row, view, bucket: bucketOf(row), age: ageOf(view) });
  }
  open.sort(before);

  const assigned = new Map<string, Open[]>(people.map((person) => [person.id, []]));
  const mustOf = new Map<string, number>(people.map((person) => [person.id, 0]));
  const pool: Open[] = [];

  for (const entry of open) {
    const owner = fixedOwner(entry.view, peopleById);
    if (owner) {
      assigned.get(owner)!.push(entry);
      if (entry.bucket < 2) mustOf.set(owner, (mustOf.get(owner) ?? 0) + 1);
    } else {
      pool.push(entry);
    }
  }

  // Gemeinsame Aufgaben: die Person mit den wenigsten Pflicht-Aufgaben bekommt
  // die nächste, bei Gleichstand die mit weniger Aufgaben, dann die feste
  // Reihenfolge. So bleibt die Last verteilt.
  for (const entry of pool) {
    let best = people[0].id;
    for (const person of people) {
      const must = mustOf.get(person.id) ?? 0;
      const bestMust = mustOf.get(best) ?? 0;
      if (must < bestMust) {
        best = person.id;
        continue;
      }
      if (must > bestMust) continue;
      const count = assigned.get(person.id)!.length;
      const bestCount = assigned.get(best)!.length;
      if (count < bestCount) best = person.id;
    }
    assigned.get(best)!.push(entry);
    if (entry.bucket < 2) mustOf.set(best, (mustOf.get(best) ?? 0) + 1);
  }

  const columns: PersonNext[] = people.map((person) => {
    const own = [...assigned.get(person.id)!].sort(before).slice(0, NEXT_MAX);
    return {
      personId: person.id,
      name: person.name,
      must: mustOf.get(person.id) ?? 0,
      tasks: own.map((entry) => ({
        id: entry.row.id,
        title: entry.row.title,
        overdue: entry.row.overdue,
      })),
    };
  });

  return columns.sort(
    (left, right) =>
      right.must - left.must ||
      (order.get(left.personId) ?? 0) - (order.get(right.personId) ?? 0),
  );
}
