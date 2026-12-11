/**
 * Sonntagscheck: derselbe Wochenstart für TV und /woche.
 *
 * Das Fenster rechnet in Europe/Berlin: Sonntag ab 18:00 bis Montag 06:00.
 * Die Zahlen kommen aus denselben Bausteinen wie Sieger und Rückblick
 * (`startOfIsoWeek`, `buildWeekSummary`, `wastePickupsBetween`), damit es
 * keine zweite Wochenrechnung gibt.
 */
import {
  addDays,
  formatWeekRange,
  weekKeyOf,
  weekdayIndex,
  weekdayShort,
  type DayKey,
} from "../date";
import type { TaskView } from "./board";
import type { WeekSummary } from "./weekSummary";
import type { WastePickup } from "./waste";
import { headline, nextOccurrence, type SpecialDayRecord } from "../tage/days";

export const WEEK_START_EVENING_MINUTE = 18 * 60;
export const WEEK_START_MORNING_MINUTE = 6 * 60;

/** Montag der Woche, die der Sonntagscheck zeigt – oder null. */
export function weekStartMonday(dayKey: DayKey, minuteOfDay: number): DayKey | null {
  if (weekdayIndex(dayKey) === 6 && minuteOfDay >= WEEK_START_EVENING_MINUTE) {
    return addDays(dayKey, 1);
  }
  if (weekdayIndex(dayKey) === 0 && minuteOfDay < WEEK_START_MORNING_MINUTE) {
    return dayKey;
  }
  return null;
}

export interface WeekStartTask {
  title: string;
  areaName: string;
}

export interface WeekStartPerson {
  personId: string;
  name: string;
  tasks: WeekStartTask[];
  taskCount: number;
  /** Punkte der letzten Woche – aus dem Rückblick, nicht neu gerechnet. */
  points: number;
}

export interface WeekStartLeft {
  title: string;
  areaName: string;
  /** Tage seit der letzten Erledigung; null = noch nie erledigt. */
  days: number | null;
}

export interface WeekStartWaste {
  date: DayKey;
  day: string;
  label: string;
}

export interface WeekStartDay {
  date: DayKey;
  day: string;
  headline: string;
}

export interface WeekStartScreen {
  monday: DayKey;
  sunday: DayKey;
  weekKey: string;
  rangeLabel: string;
  people: WeekStartPerson[];
  left: WeekStartLeft[];
  waste: WeekStartWaste[];
  days: WeekStartDay[];
  /** Ein Satz für den TV-Melder – oder null, wenn nichts auffällt. */
  soundLine: string | null;
}

const FEMININE = new Set(["küche", "waschküche", "garage", "treppe", "terrasse"]);
const NEUTER = new Set([
  "bad",
  "gäste-wc",
  "wc",
  "büro",
  "wohnzimmer",
  "schlafzimmer",
  "kinderzimmer",
  "gästezimmer",
  "esszimmer",
  "hobbyraum",
  "treppenhaus",
]);

function withArticle(name: string): string {
  const key = name.toLowerCase();
  if (FEMININE.has(key)) return `die ${name}`;
  if (NEUTER.has(key)) return `das ${name}`;
  return `der ${name}`;
}

const COUNT_WORDS = [
  "zwei",
  "drei",
  "vier",
  "fünf",
  "sechs",
  "sieben",
  "acht",
  "neun",
];

function countWord(count: number): string {
  return COUNT_WORDS[count - 2] ?? String(count);
}

/** Meistgenannter Bereich: „Diese Woche ist drei Mal die Küche dran.“ */
export function weekStartSoundLine(tasks: WeekStartTask[]): string | null {
  const counts = new Map<string, number>();
  for (const task of tasks) {
    counts.set(task.areaName, (counts.get(task.areaName) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort(
    (left, right) => right[1] - left[1] || left[0].localeCompare(right[0], "de"),
  )[0];
  if (!top || top[1] < 2) return null;
  return `Diese Woche ist ${countWord(top[1])} Mal ${withArticle(top[0])} dran.`;
}

export function buildWeekStartScreen(input: {
  monday: DayKey;
  people: { id: string; name: string; rotationOrder: number | null; role: string; active: boolean }[];
  nextTasks: TaskView[];
  currentTasks: TaskView[];
  lastWeek: WeekSummary;
  waste: WastePickup[];
  specialDays: SpecialDayRecord[];
}): WeekStartScreen {
  const { monday, nextTasks, currentTasks, lastWeek, waste, specialDays } = input;
  const sunday = addDays(monday, 6);
  const people = input.people
    .filter(
      (person) =>
        person.active && person.role !== "GUEST" && person.role !== "TV",
    )
    .sort(
      (left, right) =>
        (left.rotationOrder ?? 99) - (right.rotationOrder ?? 99) ||
        left.name.localeCompare(right.name, "de"),
    );

  const pointsById = new Map(lastWeek.people.map((row) => [row.personId, row.points]));
  const rows: WeekStartPerson[] = people.map((person) => {
    const tasks = nextTasks
      .filter((task) => task.assigneeId === person.id)
      .map((task) => ({ title: task.title, areaName: task.areaName }));
    return {
      personId: person.id,
      name: person.name,
      tasks,
      taskCount: tasks.length,
      points: pointsById.get(person.id) ?? 0,
    };
  });

  // Gemeinsame Aufgaben ohne feste Person hängen unten als eigene Zeile.
  const shared = nextTasks
    .filter((task) => !task.assigneeId)
    .map((task) => ({ title: task.title, areaName: task.areaName }));
  if (shared.length > 0) {
    rows.push({
      personId: "shared",
      name: "Gemeinsam",
      tasks: shared,
      taskCount: shared.length,
      points: 0,
    });
  }

  const left = currentTasks
    .filter(
      (task) =>
        task.scope === "SHARED" &&
        !task.voluntary &&
        task.due &&
        !task.completedInPeriod &&
        task.status === "open",
    )
    .sort((a, b) => {
      const aDays = a.daysSince ?? -1;
      const bDays = b.daysSince ?? -1;
      if (aDays !== bDays) return bDays - aDays;
      return a.title.localeCompare(b.title, "de");
    })
    .slice(0, 3)
    .map((task) => ({
      title: task.title,
      areaName: task.areaName,
      days: task.daysSince,
    }));

  const wasteRows = [...waste]
    .filter((pickup) => pickup.date >= monday && pickup.date <= sunday)
    .sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, "de"))
    .map((pickup) => ({
      date: pickup.date,
      day: weekdayShort(pickup.date),
      label: pickup.label,
    }));

  const dayRows = specialDays
    .map((record) => ({ record, date: nextOccurrence(record, monday) }))
    .filter((entry) => entry.date >= monday && entry.date <= sunday)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => ({
      date: entry.date,
      day: weekdayShort(entry.date),
      headline: headline(entry.record),
    }));

  return {
    monday,
    sunday,
    weekKey: weekKeyOf(monday),
    rangeLabel: formatWeekRange(monday),
    people: rows,
    left,
    waste: wasteRows,
    days: dayRows,
    soundLine: weekStartSoundLine(
      nextTasks.map((task) => ({ title: task.title, areaName: task.areaName })),
    ),
  };
}

/** Nur für die Anzeige: „seit 9 Tagen“ / „noch nie erledigt“. */
export function leftDaysLabel(days: number | null): string {
  if (days === null) return "noch nie erledigt";
  if (days === 0) return "heute";
  if (days === 1) return "seit 1 Tag";
  return `seit ${days} Tagen`;
}

/** Die vier Bilder am TV – als Konstante, damit die Grenze sichtbar bleibt. */
export const WEEK_START_PAGES = 4;
