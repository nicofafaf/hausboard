/**
 * TV-Ansicht „Offen“ (/tv/offen): was offen bleibt, vor allem lange
 * überfällige Aufgaben, und der ruhige Satz, was jetzt zu tun ist.
 *
 * Reine Funktion auf einem Snapshot. Dieselbe Sicht wie buildTvHouse:
 * nur sichtbare, gemeinsame Pflichtaufgaben der Haushaltsmitglieder – private
 * Bereiche, freiwillige Aufgaben und Gäste tauchen nicht auf.
 */
import { diffDays } from "../date";
import { buildTaskViews, type TaskView } from "./board";
import { buildTvHouse } from "./tvHouse";
import type { Snapshot } from "../types";

export interface TvOffenTask {
  id: string;
  /** Name der Aufgabe. */
  titel: string;
  /** Raum, z. B. „Küche“. */
  raum: string;
  /** Wer dran ist: Name eines Haushaltsmitglieds oder „Gemeinsam“. */
  wer: string;
  /** Kurzer Zustand: „seit 12 Tagen“ (überfällig) bzw. „diese Woche offen“. */
  zustand: string;
  /** Nur bei überfälligen Aufgaben: volle Tage über der Fälligkeit. */
  ueberfaelligTage: number | null;
}

export interface TvOffenView {
  /** Alle offenen Aufgaben (fällig und noch nicht erledigt). */
  offen: number;
  /** Davon überfällig. */
  ueberfaellig: number;
  /** Die überfälligsten Aufgaben, älteste zuerst, höchstens fünf. */
  aufgaben: TvOffenTask[];
  /** Wenn nichts überfällig ist: die nächsten fälligen Aufgaben, höchstens fünf. */
  naechste: TvOffenTask[];
  /** Ruhiger Satz, was jetzt zu tun ist. */
  satz: string;
  /** Klare Aussage für oben: „7 überfällig“ oder „Nichts überfällig“. */
  aussage: string;
}

/** Obergrenze der Liste am TV. */
export const TV_OFFEN_MAX = 5;

/** Wie viele Tage eine Aufgabe über ihre Fälligkeit hinaus offen ist. */
function overdueDays(task: TaskView, dayKey: string): number {
  const since = task.daysSince;
  const interval: Partial<Record<TaskView["rhythm"]["type"], number>> = {
    weekly: 7,
    weekly_rotation: 7,
    every_2_weeks: 14,
    every_4_weeks: 28,
    every_3_months: 90,
    yearly: 365,
    semiannual: 182,
    every_2_3_weeks: 21,
  };
  if (task.rhythm.type === "once") {
    const late = task.dueOn ? diffDays(task.dueOn, dayKey) : 1;
    return Math.max(1, late);
  }
  const days = interval[task.rhythm.type];
  if (days === undefined) return 1;
  return Math.max(1, (since ?? days + 1) - days);
}

/**
 * Wie bald eine offene, noch nicht überfällige Aufgabe überfällig wird:
 * kleiner Wert = eher dran. „Noch nie erledigt“ steht vorn, tägliche
 * Aufgaben (nie überfällig) zuletzt.
 */
function nextSlack(task: TaskView): number {
  const since = task.daysSince;
  const slack: Partial<Record<TaskView["rhythm"]["type"], number>> = {
    once: 0,
    weekly: 14,
    weekly_rotation: 14,
    every_2_weeks: 21,
    every_4_weeks: 35,
    every_3_months: 97,
    yearly: 372,
    semiannual: 189,
    every_2_3_weeks: 21,
  };
  if (task.rhythm.type === "daily") return 1000;
  const dueAt = slack[task.rhythm.type];
  if (dueAt === undefined) return 500;
  if (since === null) return -1;
  return Math.max(0, dueAt - since);
}

function tagText(tage: number): string {
  return `seit ${tage} ${tage === 1 ? "Tag" : "Tagen"}`;
}

function werText(task: TaskView): string {
  return task.assigneeName ?? "Gemeinsam";
}

export function buildTvOffen(snapshot: Snapshot): TvOffenView {
  const house = buildTvHouse(snapshot);
  // Sichtbare, nicht-private Räume: dieselbe Grundlage wie die Hauszahlen am TV.
  const sichtbar = new Set(
    house.floors.flatMap((floor) => floor.rooms).filter((room) => !room.private).map((room) => room.areaId),
  );

  const open = buildTaskViews(snapshot).filter(
    (task) =>
      sichtbar.has(task.areaId) &&
      task.scope === "SHARED" &&
      !task.voluntary &&
      task.due &&
      !task.completedInPeriod,
  );

  const overdue = open
    .filter((task) => task.overdue)
    .map((task) => ({ task, tage: overdueDays(task, snapshot.dayKey) }))
    .sort(
      (a, b) =>
        b.tage - a.tage ||
        a.task.title.localeCompare(b.task.title, "de") ||
        a.task.id.localeCompare(b.task.id),
    );

  const aufgaben: TvOffenTask[] = overdue.slice(0, TV_OFFEN_MAX).map(({ task, tage }) => ({
    id: task.id,
    titel: task.title,
    raum: task.areaName,
    wer: werText(task),
    zustand: tagText(tage),
    ueberfaelligTage: tage,
  }));

  const naechste: TvOffenTask[] = open
    .filter((task) => !task.overdue)
    .sort(
      (a, b) =>
        nextSlack(a) - nextSlack(b) ||
        b.points - a.points ||
        a.title.localeCompare(b.title, "de") ||
        a.id.localeCompare(b.id),
    )
    .slice(0, TV_OFFEN_MAX)
    .map((task) => ({
      id: task.id,
      titel: task.title,
      raum: task.areaName,
      wer: werText(task),
      zustand: task.statusReason,
      ueberfaelligTage: null,
    }));

  const ueberfaellig = overdue.length;
  const offen = house.openCount;

  const satz =
    ueberfaellig > 0
      ? `Zuerst die älteste erledigen: „${aufgaben[0].titel}“.`
      : naechste.length > 0
        ? `Nichts überfällig. Als Nächstes dran: „${naechste[0].titel}“.`
        : "Nichts überfällig. Alles ist erledigt.";

  const aussage = ueberfaellig === 0 ? "Nichts überfällig" : `${ueberfaellig} überfällig`;

  return { offen, ueberfaellig, aufgaben, naechste, satz, aussage };
}

/** Die Aufgaben, die die TV-Ansicht zeigt: überfällige oder die nächsten fälligen. */
export function tvOffenListe(view: TvOffenView): TvOffenTask[] {
  return view.ueberfaellig > 0 ? view.aufgaben : view.naechste;
}
