/**
 * TV-Ansicht „Offen“ (/tv/offen): was offen bleibt, vor allem lange
 * überfällige Aufgaben, und der ruhige Satz, was jetzt zu tun ist.
 *
 * Reine Funktion auf einem Snapshot. Dieselbe Sicht wie buildTvHouse:
 * nur sichtbare, gemeinsame Pflichtaufgaben der Haushaltsmitglieder – private
 * Bereiche, freiwillige Aufgaben und Gäste tauchen nicht auf.
 *
 * Jede überfällige Aufgabe trägt Raum, zuständige Person, Dauer („seit 3 Tagen
 * offen“) und einen kurzen Handlungssatz („Selina: Müll rausbringen, heute
 * noch erledigen.“). Die dringendste steht vorn. Für die Kopfzeile von /tv
 * gibt es den Hinweis nur, wenn mindestens eine Aufgabe überfällig ist.
 */
import { diffDays } from "../date";
import { everyDaysOf } from "../rhythm";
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
  /** Kurzer Zustand: „seit 12 Tagen offen“ (überfällig) bzw. „diese Woche offen“. */
  zustand: string;
  /** Nur bei überfälligen Aufgaben: volle Tage über der Fälligkeit. */
  ueberfaelligTage: number | null;
  /** Nur bei überfälligen Aufgaben: kurzer Satz zur Handlung, z. B. „Selina: Müll rausbringen, heute noch erledigen.“ */
  handlung: string | null;
}

export interface TvOffenView {
  /** Alle offenen Aufgaben (fällig und noch nicht erledigt). */
  offen: number;
  /** Davon überfällig. */
  ueberfaellig: number;
  /** Die überfälligsten Aufgaben, dringendste zuerst, höchstens fünf. */
  aufgaben: TvOffenTask[];
  /** Wenn nichts überfällig ist: die nächsten fälligen Aufgaben, höchstens fünf. */
  naechste: TvOffenTask[];
  /** Ruhiger Satz, was jetzt zu tun ist: Handlungssatz der dringendsten Aufgabe bzw. „Nichts überfällig. …“. */
  satz: string;
  /** Klare Aussage für oben: „7 überfällig“ oder „Nichts überfällig“. */
  aussage: string;
}

/** Dezenter Hinweis für die Kopfzeile von /tv (/tv/offen als Ziel). */
export interface TvOffenHinweis {
  /** Anzahl der überfälligen Aufgaben, immer mindestens 1. */
  anzahl: number;
  /** Kurzer Text: „3 überfällig“. */
  text: string;
  /** Die dringendste überfällige Aufgabe (Titel) – dieselbe wie die Ansage auf /tv/offen. */
  aufgabe: string;
  /** Drückbare Aktion: „Offen ansehen“. */
  aktion: string;
  /** Ziel der Aktion: „/tv/offen“. */
  href: string;
}

/** Obergrenze der Liste am TV (Ansage + weitere Reihen). */
export const TV_OFFEN_MAX = 5;
export const TV_OFFEN_HINWEIS_HREF = "/tv/offen";
export const TV_OFFEN_HINWEIS_AKTION = "Offen ansehen";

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
  if (task.rhythm.type === "every_x_days") {
    const x = everyDaysOf(task.rhythm);
    return Math.max(1, (since ?? x + 1) - x);
  }
  if (task.rhythm.type === "monthly") {
    return Math.max(1, (since ?? 31) - 30);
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
  if (task.rhythm.type === "every_x_days") {
    const x = everyDaysOf(task.rhythm);
    if (since === null) return -1;
    return Math.max(0, x + 7 - since);
  }
  if (task.rhythm.type === "monthly") {
    if (since === null) return -1;
    return Math.max(0, 60 - since);
  }
  const dueAt = slack[task.rhythm.type];
  if (dueAt === undefined) return 500;
  if (since === null) return -1;
  return Math.max(0, dueAt - since);
}

/** „seit 1 Tag offen“ / „seit 3 Tagen offen“ – aus den echten Tagen über der Fälligkeit. */
export function dauerText(tage: number): string {
  return `seit ${tage} ${tage === 1 ? "Tag" : "Tagen"} offen`;
}

/** Schluss des Handlungssatzes (bleibt fest, damit die Ansage und die Liste gleich klingen). */
export const HANDLUNG_ENDE = ", heute noch erledigen.";

/** Kurzer Satz zur Handlung: „Selina: Müll rausbringen, heute noch erledigen.“ */
export function handlungText(wer: string, titel: string): string {
  return `${wer}: ${titel}${HANDLUNG_ENDE}`;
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

  // Dringendste zuerst: die am längsten überfällige Aufgabe steht vorn.
  const overdue = open
    .filter((task) => task.overdue)
    .map((task) => ({ task, tage: overdueDays(task, snapshot.dayKey) }))
    .sort(
      (a, b) =>
        b.tage - a.tage ||
        a.task.title.localeCompare(b.task.title, "de") ||
        a.task.id.localeCompare(b.task.id),
    );

  const aufgaben: TvOffenTask[] = overdue.slice(0, TV_OFFEN_MAX).map(({ task, tage }) => {
    const wer = werText(task);
    return {
      id: task.id,
      titel: task.title,
      raum: task.areaName,
      wer,
      zustand: dauerText(tage),
      ueberfaelligTage: tage,
      handlung: handlungText(wer, task.title),
    };
  });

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
      handlung: null,
    }));

  const ueberfaellig = overdue.length;
  const offen = house.openCount;

  const satz =
    ueberfaellig > 0
      ? (aufgaben[0].handlung ?? handlungText(aufgaben[0].wer, aufgaben[0].titel))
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

/**
 * Hinweis für die Kopfzeile von /tv: nur wenn mindestens eine Aufgabe
 * überfällig ist, sonst null (dann bleibt die Kopfzeile ruhig). Er nennt die
 * dringendste Aufgabe – dieselbe, die auf /tv/offen oben angesagt wird.
 */
export function tvOffenHinweis(view: Pick<TvOffenView, "ueberfaellig" | "aufgaben">): TvOffenHinweis | null {
  const anzahl = Number.isFinite(view.ueberfaellig) ? Math.max(0, Math.floor(view.ueberfaellig)) : 0;
  if (anzahl === 0) return null;
  return {
    anzahl,
    text: `${anzahl} überfällig`,
    aufgabe: view.aufgaben[0]?.titel ?? "",
    aktion: TV_OFFEN_HINWEIS_AKTION,
    href: TV_OFFEN_HINWEIS_HREF,
  };
}
