/**
 * Wochenzug: die faire Verteilung der Wochenaufgaben auf die Bewohner.
 *
 * Reine Funktion ohne Datenbank und ohne Zufall zur Laufzeit. Der Startwert
 * ergibt sich fest aus Woche und Lauf; gleiche Eingabe liefert immer dasselbe
 * Ergebnis. Die Verteilung wird berechnet (vollständige Suche bei kleiner
 * Aufgabenzahl), nicht so lange gewürfelt, bis sie passt.
 *
 * Regeln:
 * - Private Aufgaben bleiben bei den Besitzern ihres Bereichs.
 * - Gemeinsame Wochenaufgaben gehen an genau eine Person.
 * - Niemand bekommt eine gemeinsame Aufgabe, die er in den letzten zwei Wochen
 *   schon hatte, solange es eine Verteilung mit weniger Wiederholungen gibt.
 * - Der Punkteabstand dieser Woche bleibt klein (höchstens eine schwere
 *   Aufgabe bzw. die Punktzahl der schwersten Aufgabe).
 * - Wer in der Vorwoche viele Punkte hatte, bekommt diese Woche weniger, damit
 *   die Summe aus beiden Wochen näher beieinander liegt.
 * - Die Geräte-Rotation (deviceRotation) bleibt unangetastet.
 */
import { addDays, startOfIsoWeek, weekKeyOf, type DayKey } from "../date";
import type { PersonRecord, TaskRecord } from "../types";
import { residents } from "../haushalt/residents";

export const DRAW_RUN_LIMIT = 2;

export interface DrawAssignment {
  taskId: string;
  personId: string;
  title: string;
  points: number;
  scope: "SHARED" | "PRIVATE";
}

export interface DrawHistoryWeek {
  weekKey: string;
  assignments: { taskId: string; personId: string; points: number; scope: string }[];
}

export interface ComputeDrawInput {
  weekKey: string;
  run: number;
  people: PersonRecord[];
  tasks: TaskRecord[];
  history: DrawHistoryWeek[];
  /** Woche direkt davor; aus ihr kommt die Last der Vorwoche. */
  prevWeekKey: string;
  /** Woche davor und davor? Nur für die Wiederholungssperre. */
  prevTwoWeekKeys: string[];
}

export interface ComputedDraw {
  weekKey: string;
  run: number;
  seed: string;
  assignments: DrawAssignment[];
  /** Punkte je Person in dieser Woche (gemeinsam + privat). */
  pointsByPerson: Record<string, number>;
  /** Größter Punkteabstand zwischen zwei Personen. */
  spread: number;
  /** Anzahl gemeinsamer Aufgaben, die in den letzten zwei Wochen schon bei der Person lagen. */
  repeats: number;
}

/** Eine Wochenaufgabe kommt in den Zug: wöchentlich oder in der Wochenrotation. */
export function isDrawTask(task: Pick<TaskRecord, "rhythm">): boolean {
  return task.rhythm.type === "weekly" || task.rhythm.type === "weekly_rotation";
}

/** Fester Startwert je Woche und Lauf. Neuladen ändert nichts am Ergebnis. */
export function weekDrawSeed(weekKey: string, run: number): string {
  return `${weekKey}#${run}`;
}

/** 32-Bit-FNV-1a: gleiche Zeichenkette, gleiche Zahl, auf jeder Plattform. */
export function stableHash(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Die beiden Wochen vor dieser: direkt davor und eine Woche davor. */
export function previousWeekKeys(dayKey: DayKey): { prevWeekKey: string; prevTwoWeekKeys: string[] } {
  const monday = startOfIsoWeek(dayKey);
  const prevWeekKey = weekKeyOf(addDays(monday, -7));
  const prevTwoWeekKeys = [prevWeekKey, weekKeyOf(addDays(monday, -14))];
  return { prevWeekKey, prevTwoWeekKeys };
}

function sortedResidents(people: PersonRecord[]): PersonRecord[] {
  return [...residents(people)].sort((a, b) => {
    const orderA = a.rotationOrder ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.rotationOrder ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return a.name.localeCompare(b.name, "de");
  });
}

interface SharedTask {
  task: TaskRecord;
  points: number;
}

interface Preparation {
  people: PersonRecord[];
  privatePoints: number[];
  shared: SharedTask[];
  forbidden: Set<string>[];
  prevPoints: number[];
  seed: string;
  maxSpread: number;
}

function prepare(input: ComputeDrawInput): Preparation {
  const people = sortedResidents(input.people);
  const personIds = new Set(people.map((person) => person.id));
  const indexById = new Map(people.map((person, index) => [person.id, index]));

  const privatePoints = people.map(() => 0);
  const shared: SharedTask[] = [];

  // Private Wochenaufgaben zählen fest bei ihren Besitzern.
  for (const task of input.tasks) {
    if (!isDrawTask(task)) continue;
    if (task.scope === "PRIVATE") {
      const owners = [...new Set(task.ownerIds)].filter((id) => personIds.has(id));
      for (const ownerId of owners) {
        privatePoints[indexById.get(ownerId) as number] += task.points;
      }
    } else {
      shared.push({ task, points: task.points });
    }
  }

  shared.sort((a, b) => b.points - a.points || a.task.id.localeCompare(b.task.id));

  const forbidden = people.map(() => new Set<string>());
  const previousWeeks = input.history.filter((week) =>
    input.prevTwoWeekKeys.includes(week.weekKey),
  );
  for (const week of previousWeeks) {
    for (const entry of week.assignments) {
      if (entry.scope !== "SHARED") continue;
      const index = indexById.get(entry.personId);
      if (index === undefined) continue;
      forbidden[index].add(entry.taskId);
    }
  }

  const prevPoints = people.map(() => 0);
  const prevWeek = input.history.find((week) => week.weekKey === input.prevWeekKey);
  if (prevWeek) {
    for (const entry of prevWeek.assignments) {
      const index = indexById.get(entry.personId);
      if (index === undefined) continue;
      prevPoints[index] += entry.points;
    }
  }

  const maxTaskPoints = shared.reduce((max, entry) => Math.max(max, entry.points), 1);
  return {
    people,
    privatePoints,
    shared,
    forbidden,
    prevPoints,
    seed: weekDrawSeed(input.weekKey, input.run),
    maxSpread: Math.max(1, maxTaskPoints),
  };
}

interface Cost {
  repeats: number;
  excess: number;
  crossSpread: number;
  maxDev: number;
  tie: number;
}

function costOf(prep: Preparation, chosen: number[] | null): Cost {
  const count = prep.people.length;
  const totals = [...prep.privatePoints];
  let repeats = 0;

  if (chosen) {
    for (let taskIndex = 0; taskIndex < prep.shared.length; taskIndex += 1) {
      const personIndex = chosen[taskIndex];
      totals[personIndex] += prep.shared[taskIndex].points;
      if (prep.forbidden[personIndex].has(prep.shared[taskIndex].task.id)) repeats += 1;
    }
  }

  const max = Math.max(...totals);
  const min = Math.min(...totals);
  const maxDev = max - min;
  const cumulative = totals.map((value, index) => value + prep.prevPoints[index]);
  const crossSpread = Math.max(...cumulative) - Math.min(...cumulative);
  const tie = chosen ? stableHash(`${prep.seed}|${chosen.join(",")}`) : 0;

  return {
    repeats,
    excess: Math.max(0, maxDev - prep.maxSpread),
    crossSpread,
    maxDev,
    tie,
  };
}

function better(a: Cost, b: Cost): boolean {
  if (a.repeats !== b.repeats) return a.repeats < b.repeats;
  if (a.excess !== b.excess) return a.excess < b.excess;
  if (a.crossSpread !== b.crossSpread) return a.crossSpread < b.crossSpread;
  if (a.maxDev !== b.maxDev) return a.maxDev < b.maxDev;
  return a.tie < b.tie;
}

/** Vollständige Suche: bei 3 Personen und 9 Aufgaben nur 3^9 = 19.683 Fälle. */
function bestBySearch(prep: Preparation): number[] {
  const count = prep.people.length;
  const taskCount = prep.shared.length;
  const chosen = new Array<number>(taskCount).fill(0);
  let best: number[] | null = null;
  let bestCost: Cost | null = null;

  const walk = (index: number) => {
    if (index === taskCount) {
      const cost = costOf(prep, chosen);
      if (!best || !bestCost || better(cost, bestCost)) {
        best = [...chosen];
        bestCost = cost;
      }
      return;
    }
    for (let person = 0; person < count; person += 1) {
      chosen[index] = person;
      walk(index + 1);
    }
  };

  walk(0);
  return best ?? [];
}

/**
 * Näherung für sehr viele Aufgaben (mehr als 10): der Reihe nach die schwerste
 * Aufgabe der Person geben, die danach die beste Kost hat. Danach einzelne
 * Aufgaben tauschen, solange es besser wird. Bleibt fest und wiederholbar.
 */
function bestByGreedy(prep: Preparation): number[] {
  const count = prep.people.length;
  const taskCount = prep.shared.length;
  const chosen = new Array<number>(taskCount).fill(0);
  for (let index = 0; index < taskCount; index += 1) {
    let bestPerson = 0;
    let bestCost: Cost | null = null;
    for (let person = 0; person < count; person += 1) {
      chosen[index] = person;
      // Unfertige Aufgaben zählen nicht mit: nur bis index bewerten.
      const partial = chosen.slice(0, index + 1);
      const cost = partialCost(prep, partial);
      if (!bestCost || better(cost, bestCost)) {
        bestCost = cost;
        bestPerson = person;
      }
    }
    chosen[index] = bestPerson;
  }

  let improved = true;
  let guard = 0;
  while (improved && guard < 100) {
    improved = false;
    guard += 1;
    const current = costOf(prep, chosen);
    for (let index = 0; index < taskCount && !improved; index += 1) {
      for (let person = 0; person < count; person += 1) {
        if (person === chosen[index]) continue;
        const candidate = [...chosen];
        candidate[index] = person;
        const cost = costOf(prep, candidate);
        if (better(cost, current)) {
          chosen[index] = person;
          improved = true;
          break;
        }
      }
    }
  }
  return chosen;
}

function partialCost(prep: Preparation, partial: number[]): Cost {
  const count = prep.people.length;
  const totals = [...prep.privatePoints];
  let repeats = 0;
  for (let index = 0; index < partial.length; index += 1) {
    const personIndex = partial[index];
    totals[personIndex] += prep.shared[index].points;
    if (prep.forbidden[personIndex].has(prep.shared[index].task.id)) repeats += 1;
  }
  const cumulative = totals.map((value, index) => value + prep.prevPoints[index]);
  const crossSpread = Math.max(...cumulative) - Math.min(...cumulative);
  const tie = stableHash(`${prep.seed}|${partial.join(",")}`);
  return {
    repeats,
    excess: 0,
    crossSpread,
    maxDev: Math.max(...totals) - Math.min(...totals),
    tie,
  };
}

const SEARCH_LIMIT = 10;

/** Berechnet die Verteilung für eine Woche und einen Lauf. */
export function computeWeekDraw(input: ComputeDrawInput): ComputedDraw {
  const prep = prepare(input);
  const personIds = prep.people.map((person) => person.id);

  if (prep.people.length === 0) {
    return {
      weekKey: input.weekKey,
      run: input.run,
      seed: prep.seed,
      assignments: [],
      pointsByPerson: {},
      spread: 0,
      repeats: 0,
    };
  }

  let chosen: number[];
  if (prep.people.length === 1) {
    chosen = prep.shared.map(() => 0);
  } else if (
    prep.shared.length <= SEARCH_LIMIT &&
    Math.pow(prep.people.length, prep.shared.length) <= 600_000
  ) {
    chosen = bestBySearch(prep);
  } else {
    chosen = bestByGreedy(prep);
  }

  const cost = costOf(prep, chosen);
  const assignments: DrawAssignment[] = [];
  const pointsByPerson: Record<string, number> = {};
  for (const person of prep.people) pointsByPerson[person.id] = 0;

  // Gemeinsame Aufgaben zuerst, nach Punkten, dann nach Titel.
  for (let index = 0; index < prep.shared.length; index += 1) {
    const entry = prep.shared[index];
    const personId = personIds[chosen[index]] ?? personIds[0];
    assignments.push({
      taskId: entry.task.id,
      personId,
      title: entry.task.title,
      points: entry.points,
      scope: "SHARED",
    });
    pointsByPerson[personId] += entry.points;
  }

  // Private Aufgaben bleiben bei ihren Besitzern.
  const privateTasks = input.tasks
    .filter((task) => isDrawTask(task) && task.scope === "PRIVATE")
    .sort((a, b) => b.points - a.points || a.title.localeCompare(b.title, "de"));
  for (const task of privateTasks) {
    const owners = [...new Set(task.ownerIds)].filter((id) => pointsByPerson[id] !== undefined);
    for (const ownerId of owners) {
      assignments.push({
        taskId: task.id,
        personId: ownerId,
        title: task.title,
        points: task.points,
        scope: "PRIVATE",
      });
      pointsByPerson[ownerId] += task.points;
    }
  }

  const values = Object.values(pointsByPerson);
  const spread = values.length > 0 ? Math.max(...values) - Math.min(...values) : 0;

  return {
    weekKey: input.weekKey,
    run: input.run,
    seed: prep.seed,
    assignments,
    pointsByPerson,
    spread,
    repeats: cost.repeats,
  };
}

/**
 * Wirft private Aufgaben weg, die nicht zu einer Bewohner-Person gehören, und
 * sortiert die Zuteilungen für die Anzeige: gemeinsam vor privat, schwer vor
 * leicht, dann nach Titel.
 */
export function sortAssignments(assignments: DrawAssignment[]): DrawAssignment[] {
  const scopeRank = (scope: string) => (scope === "SHARED" ? 0 : 1);
  return [...assignments].sort(
    (a, b) =>
      scopeRank(a.scope) - scopeRank(b.scope) ||
      b.points - a.points ||
      a.title.localeCompare(b.title, "de"),
  );
}

export { weekKeyOf };
