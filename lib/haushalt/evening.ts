/**
 * Der Abend: ab 19:00 zeigen, was heute noch offen ist. Die offenen Aufgaben
 * und ihre Punkte kommen aus `wahrheit.ts`; hier steht nur die Uhr und der
 * Satz. Reine Rechnung, damit der Test sie stellen kann.
 */
import type { DayKey } from "../date";
import type { TaskView } from "./board";
import { openTruth, type WahrheitOpenRow } from "./wahrheit";

export const EVENING_HOUR = 19;

/** Ab 19:00 gilt der Abend. */
export function eveningStarted(now: Date): boolean {
  return now.getHours() >= EVENING_HOUR;
}

export type EveningRow = WahrheitOpenRow;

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
  return openTruth(tasks).rows;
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
  const open = openTruth(tasks);
  const started = eveningStarted(now);
  return {
    started,
    rows: open.rows,
    openCount: open.count,
    mustCount: open.mustToday,
    points: open.points,
    sentence: eveningSentence(open.count, open.mustToday, started),
  };
}

/** Nur für Aufrufer, die den Tag brauchen: der Tag der offenen Liste. */
export type EveningDay = DayKey;
