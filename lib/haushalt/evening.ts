/**
 * Der Abend: ab 19:00 zeigen, was heute noch offen ist. Reine Rechnung aus
 * den Aufgaben; die Uhr kommt von außen, damit der Test sie stellen kann.
 */
import type { DayKey } from "../date";
import type { TaskView } from "./board";

export const EVENING_HOUR = 19;

/** Ab 19:00 gilt der Abend. */
export function eveningStarted(now: Date): boolean {
  return now.getHours() >= EVENING_HOUR;
}

export interface EveningRow {
  id: string;
  title: string;
  areaName: string;
  points: number;
  overdue: boolean;
  /** Muss heute weg: überfällig, täglich oder einmalig fällig. */
  mustToday: boolean;
  lastCompletedByName: string | null;
  lastCompletedOn: DayKey | null;
}

export interface EveningView {
  started: boolean;
  rows: EveningRow[];
  openCount: number;
  mustCount: number;
  points: number;
  sentence: string;
}

/** Heute offen: fällig, nicht erledigt, nicht freiwillig. */
export function openEveningRows(tasks: TaskView[]): EveningRow[] {
  return tasks
    .filter((task) => task.due && !task.completedInPeriod && !task.voluntary)
    .map((task) => ({
      id: task.id,
      title: task.title,
      areaName: task.areaName,
      points: task.points,
      overdue: task.overdue,
      mustToday: task.overdue || task.rhythm.type === "daily" || task.rhythm.type === "once",
      lastCompletedByName: task.lastCompletedByName,
      lastCompletedOn: task.lastCompletedOn,
    }))
    .sort(
      (left, right) =>
        Number(right.mustToday) - Number(left.mustToday) ||
        Number(right.overdue) - Number(left.overdue) ||
        right.points - left.points ||
        left.title.localeCompare(right.title, "de"),
    );
}

/** „Noch 4 offen. 2 davon müssen heute weg.“ / vor 19:00 der Startsatz. */
export function eveningSentence(openCount: number, mustCount: number, started: boolean): string {
  if (!started) return "Der Abend startet um 19:00.";
  if (openCount === 0) return "Heute ist alles weg.";
  if (mustCount === 0) return `Noch ${openCount} offen. Keine muss heute weg.`;
  return `Noch ${openCount} offen. ${mustCount} davon ${
    mustCount === 1 ? "muss" : "müssen"
  } heute weg.`;
}

export function buildEvening(tasks: TaskView[], now: Date): EveningView {
  const rows = openEveningRows(tasks);
  const started = eveningStarted(now);
  const mustCount = rows.filter((row) => row.mustToday).length;
  return {
    started,
    rows,
    openCount: rows.length,
    mustCount,
    points: rows.reduce((sum, row) => sum + row.points, 0),
    sentence: eveningSentence(rows.length, mustCount, started),
  };
}
