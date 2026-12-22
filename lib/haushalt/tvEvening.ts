/**
 * Die Bühne „Haushalt“ am Abend: dieselbe Zählung wie /abend, drei Personen
 * mit Punkten und höchstens fünf offene Aufgaben. Reine Rechnung, damit die
 * Zahlen und die Auswahl prüfbar bleiben.
 */
import { keyToUtc, type DayKey } from "../date";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "./board";
import { settled } from "./wahrheit";
import { residents } from "./residents";
import { buildEvening, type EveningRow } from "./evening";
import { buildWahrheit, type WahrheitPerson } from "./wahrheit";
import { buildWeekCard, weekCardFor, type ClosePerson, type WeekCard } from "./abschluss";
import { nextForPeople, type PersonNext } from "./naechste";
import type { CloseMark } from "../tv/closeMark";

/** Höchstens so viele Aufgaben stehen auf der Bühne. */
export const STAGE_TASKS = 5;
/** Im Vollbild: vier Aufgaben je Seite. */
export const STAGE_PAGE_SIZE = 4;
/** Alle 8 Sekunden rückt die Liste eine Aufgabe weiter. */
export const STAGE_ROTATE_MS = 8000;
/** Nach 30 Sekunden ohne Eingabe wird es Vollbild. */
export const STAGE_FULLSCREEN_AFTER_MS = 30_000;
/** Im Vollbild wechselt die Seite alle 10 Sekunden. */
export const STAGE_PAGE_MS = 10_000;

export interface StageTask {
  id: string;
  title: string;
  points: number;
  areaName: string;
  overdue: boolean;
  /** Wer zuletzt dran war. */
  lastByName: string | null;
  lastDays: number | null;
  /** Zuständige Person, sonst null (gemeinsam). */
  personName: string | null;
}

export interface TvLastDone extends ClosePerson {
  points: number;
}

export interface TvHouseView {
  openCount: number;
  mustCount: number;
  points: number;
  sentence: string;
  started: boolean;
  people: WahrheitPerson[];
  /** Überfällig zuerst, höchstens fünf. */
  tasks: StageTask[];
  /** Dieselben Aufgaben in Seiten zu vier (für das Vollbild). */
  pages: StageTask[][];
  /** Wer heute zuletzt erledigt hat – für den Abschluss. */
  lastDone: TvLastDone | null;
  /** Wochenkarte: nur Sonntag ab 18:00, sonst null. */
  weekCard: WeekCard | null;
  /** Dieselbe Karte ohne Datumsgrenze – für den Rückblick. */
  weekReview: WeekCard | null;
  /** Wann „muss heute weg“ heute auf 0 fiel; null, wenn nicht heute. */
  clearedAt: string | null;
  /** Wer was macht: je Person bis zu zwei Aufgaben, linke Spalte zuerst. */
  stage: PersonNext[];
}

/** Die neueste bestätigte Erledigung von heute, mit Person und Aufgabe. */
export function lastDoneToday(
  completions: CompletionRecord[],
  tasks: TaskView[],
  people: PersonRecord[],
  dayKey: DayKey,
): TvLastDone | null {
  const settledToday = completions
    .filter((completion) => settled(completion.status) && completion.completedOn === dayKey)
    .sort((left, right) => (left.createdAt < right.createdAt ? 1 : left.createdAt > right.createdAt ? -1 : 0))[0];
  if (!settledToday) return null;
  // Nur Bewohner erscheinen in „wer hat was gemacht“ – nie ein Gast.
  const person = residents(people).find((entry) => entry.id === settledToday.personId);
  const task = tasks.find((entry) => entry.id === settledToday.taskId);
  if (!person) return null;
  return {
    personId: person.id,
    personName: person.name,
    title: task?.title ?? "Aufgabe",
    points: settledToday.points,
  };
}

/** Ganze Tage zwischen zwei Tagen; negativ wird zu 0. */
export function daysBetween(from: DayKey, to: DayKey): number {
  const diff = Math.round((keyToUtc(to).getTime() - keyToUtc(from).getTime()) / 86_400_000);
  return Math.max(0, diff);
}

/** „heute“, „gestern“, „vor 6 Tagen“. */
export function daysAgoLabel(days: number | null): string {
  if (days === null) return "noch nie erledigt";
  if (days <= 0) return "heute";
  if (days === 1) return "gestern";
  return `vor ${days} Tagen`;
}

function toStageTask(row: EveningRow, personName: string | null, dayKey: DayKey): StageTask {
  return {
    id: row.id,
    title: row.title,
    points: row.points,
    areaName: row.areaName,
    overdue: row.overdue,
    lastByName: row.lastCompletedByName,
    lastDays: row.lastCompletedOn ? daysBetween(row.lastCompletedOn, dayKey) : null,
    personName,
  };
}

/** Überfällig zuerst, dann die dicken Aufgaben; höchstens fünf. */
export function stageTasks(rows: EveningRow[], views: TaskView[], dayKey: DayKey): StageTask[] {
  const byId = new Map(views.map((task) => [task.id, task]));
  return [...rows]
    .sort(
      (left, right) =>
        Number(right.overdue) - Number(left.overdue) ||
        right.points - left.points ||
        left.title.localeCompare(right.title, "de"),
    )
    .slice(0, STAGE_TASKS)
    .map((row) => toStageTask(row, byId.get(row.id)?.assigneeName ?? null, dayKey));
}

/** Dreht die Liste: ab `offset`, mit Umlauf. */
export function rotateList<T>(list: T[], offset: number): T[] {
  if (list.length === 0) return [];
  const start = ((offset % list.length) + list.length) % list.length;
  return [...list.slice(start), ...list.slice(0, start)];
}

/** Seiten zu vier Aufgaben. */
export function pageList<T>(list: T[], size = STAGE_PAGE_SIZE): T[][] {
  const pages: T[][] = [];
  for (let index = 0; index < list.length; index += size) {
    pages.push(list.slice(index, index + size));
  }
  return pages;
}

/** Ab 19:00 und nach 30 Sekunden Ruhe im Zustand haushalt: Vollbild. */
export function shouldGoFullscreen(input: {
  stage: string;
  started: boolean;
  idleMs: number;
}): boolean {
  return input.stage === "haushalt" && input.started && input.idleMs >= STAGE_FULLSCREEN_AFTER_MS;
}

export function buildTvHouseView(input: {
  tasks: TaskView[];
  people: PersonRecord[];
  completions: CompletionRecord[];
  dayKey: DayKey;
  now: Date;
  /** Marke des Tagesabschlusses aus der Datenbank; null ohne Marke. */
  closeMark?: CloseMark | null;
}): TvHouseView {
  const evening = buildEvening(input.tasks, input.now);
  const wahrheit = buildWahrheit({
    people: input.people,
    completions: input.completions,
    tasks: input.tasks,
    dayKey: input.dayKey,
  });
  const tasks = stageTasks(evening.rows, input.tasks, input.dayKey);

  return {
    openCount: evening.openCount,
    mustCount: evening.mustCount,
    points: evening.points,
    sentence: evening.sentence,
    started: evening.started,
    people: wahrheit.people,
    tasks,
    pages: pageList(tasks),
    lastDone: lastDoneToday(input.completions, input.tasks, input.people, input.dayKey),
    weekCard: buildWeekCard(wahrheit.people, input.now, input.dayKey),
    weekReview: weekCardFor(wahrheit.people),
    clearedAt:
      input.closeMark && input.closeMark.day === input.dayKey ? input.closeMark.at : null,
    // Runde AO: Am TV steht nur, wer im Haus wohnt (role ADMIN) und diese
    // Woche mindestens eine offene Aufgabe hat. Freunde, Gäste und Familie
    // bekommen keine Zeile, auch nicht mit rotationOrder.
    stage: nextForPeople({
      rows: evening.rows,
      tasks: input.tasks,
      people: residents(input.people),
    }).filter((column) => column.tasks.length > 0),
  };
}

/**
 * Runde AN: Der Ausschnitt, der gerade auf der Bühne steht. Passen alle,
 * steht alles still; sonst rückt das Fenster um eine Zeile weiter.
 */
export function visiblePeople<T>(list: T[], limit: number, offset: number): T[] {
  if (limit <= 0 || list.length <= limit) return list;
  return rotateList(list, offset).slice(0, limit);
}

/**
 * Runde AP: So viele ganze Listenzeilen passen in die Höhe. Mindestens eine,
 * höchstens so viele, wie Aufgaben da sind. Keine halbe Zeile.
 */
export function fitRows(available: number, rowHeight: number, max: number): number {
  if (!Number.isFinite(available) || !Number.isFinite(rowHeight) || rowHeight <= 0) return 1;
  return Math.max(1, Math.min(Math.max(1, max), Math.floor(available / rowHeight)));
}

/**
 * Kurzer Stempel für die Live-Abfrage: gleiche Zahlen und Aufgaben ergeben
 * denselben Stempel. Der TV fragt nur, was sich ändern kann, und baut nichts
 * neu, wenn der Stempel gleich bleibt.
 */
export function tvHaushaltStamp(view: TvHouseView): string {
  const parts = [
    view.started ? "1" : "0",
    view.openCount,
    view.mustCount,
    view.points,
    view.people
      .map(
        (person) =>
          `${person.personId}:${person.points}:${Math.round(person.expectation)}:${person.today}:${person.doneToday}`,
      )
      .join(","),
    view.tasks
      .map((task) => `${task.id}:${task.points}:${Number(task.overdue)}:${task.personName ?? ""}`)
      .join(","),
    view.sentence,
    view.lastDone ? `${view.lastDone.personId}:${view.lastDone.title}` : "",
    view.weekCard ? view.weekCard.people.map((person) => person.points).join(",") : "none",
    view.clearedAt ?? "",
    view.stage
      .map((column) => `${column.personId}:${column.must}:${column.tasks.map((task) => task.id).join(".")}`)
      .join(","),
  ];
  let hash = 5381;
  for (const char of parts.join("|")) hash = ((hash * 33) ^ char.charCodeAt(0)) >>> 0;
  return hash.toString(36);
}

/** Für Tests und den Kopf: „Samstag, 12. Dezember“. */
export function stageDateLabel(dayKey: DayKey): string {
  return new Intl.DateTimeFormat("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(keyToUtc(dayKey));
}
