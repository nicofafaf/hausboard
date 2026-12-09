/**
 * Erinnerungen aus Anhang G: Wochenstart (Sonntag 18:00) und Tagesabschluss
 * (täglich 19:30). Reine Funktionen auf einem Snapshot; die Uhr wird
 * hereingereicht, damit Zeitzonen-Grenzen testbar bleiben.
 *
 * Keine Punkte, keine Abzüge, keine Mahnung. Private Aufgaben erscheinen
 * ausschließlich in der Erinnerung der zugehörigen Person.
 */
import { buildTaskViews, type TaskView } from "./board";
import { now } from "../clock";
import {
  addDays,
  formatDate,
  startOfIsoWeek,
  TIME_ZONE,
  weekKeyOf,
  weekdayShort,
  type DayKey,
} from "../date";
import { awardedPoints, rhythmLabel } from "../rhythm";
import { assigneeForWeek, isPausedOn } from "./rotation";
import type { Snapshot } from "../types";

export type ReminderKind = "wochenstart" | "tagesabschluss";

export interface ReminderWindow {
  kind: ReminderKind;
  dayKey: DayKey;
  /** Minuten seit Mitternacht in Europe/Berlin. */
  minuteOfDay: number;
}

/** Sonntag 18:00 bis Mitternacht. */
export const WEEKSTART_START_MINUTE = 18 * 60;
/** Täglich 19:30, Ende vor der Ruhezeit ab 21:00. */
export const DAILY_START_MINUTE = 19 * 60 + 30;
export const DAILY_END_MINUTE = 21 * 60;


/** Kalendertag und Minuten seit Mitternacht in Europe/Berlin. */
export function berlinTime(nowDate: Date = now()): { dayKey: DayKey; minuteOfDay: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(nowDate);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const dayKey = `${pick("year")}-${pick("month")}-${pick("day")}`;
  const minuteOfDay = Number(pick("hour")) * 60 + Number(pick("minute"));
  return { dayKey, minuteOfDay };
}

/** Welche Erinnerung ist zu diesem Zeitpunkt fällig – oder keine. */
export function reminderWindow(nowDate: Date = now()): ReminderWindow | null {
  const { dayKey, minuteOfDay } = berlinTime(nowDate);

  // Sonntag: Wochenstart hat Vorrang, auch über den Tagesabschluss.
  if (weekdayShort(dayKey) === "So" && minuteOfDay >= WEEKSTART_START_MINUTE) {
    return { kind: "wochenstart", dayKey, minuteOfDay };
  }

  if (minuteOfDay >= DAILY_START_MINUTE && minuteOfDay < DAILY_END_MINUTE) {
    return { kind: "tagesabschluss", dayKey, minuteOfDay };
  }

  return null;
}

/**
 * Am TV nur erlaubt, wenn niemand aktiv spielt. Eine laufende Spielrunde
 * (Lobby ausgenommen) unterdrückt die Erinnerung vollständig.
 */
export function reminderForTv(
  nowDate: Date = now(),
  gameActive = false,
): ReminderWindow | null {
  if (gameActive) return null;
  return reminderWindow(nowDate);
}

export interface ReminderTask {
  id: string;
  title: string;
  areaName: string;
  points: number;
}

export interface UpcomingTask extends ReminderTask {
  rhythmLabel: string;
  dueOn: DayKey;
  dueLabel: string;
}

export interface WeekStartView {
  weekKey: string;
  nextWeekKey: string;
  nextWeekLabel: string;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneePaused: boolean;
  tasks: ReminderTask[];
  leftover: ReminderTask[];
  /** Noch offene Rotationsaufgaben der laufenden Woche (ohne Dopplung der Titel). */
  rotationOpenCount: number;
  upcoming: UpcomingTask[];
}

function reminderTask(task: TaskView): ReminderTask {
  return {
    id: task.id,
    title: task.title,
    areaName: task.areaName,
    points: task.points,
  };
}

const UPCOMING_RHYTHMS = new Set([
  "once",
  "every_4_weeks",
  "every_3_months",
  "semiannual",
  "yearly",
]);

/** Was als "offen geblieben" zählt: die laufende Woche, nicht Monats-/Jahreskram. */
const LEFTOVER_RHYTHMS = new Set([
  "weekly",
  "weekly_rotation",
  "every_2_weeks",
  "every_2_3_weeks",
  "seasonal",
]);

/**
 * Wochenstart: Aufgaben der neuen Rotation (ab morgen), was aus der laufenden
 * Woche offen blieb und was in der kommenden Woche an Monats-/Halbjahres-/
 * Jahresaufgaben fällig wird.
 */
export function buildWeekStart(snapshot: Snapshot, dayKey: DayKey = snapshot.dayKey): WeekStartView {
  const nextMonday = startOfIsoWeek(addDays(dayKey, 1));
  const nextWeekKey = weekKeyOf(nextMonday);
  const areaById = new Map(snapshot.areas.map((area) => [area.id, area]));
  const assignee = assigneeForWeek(nextMonday, snapshot.people, snapshot.pauses);

  const tasks = snapshot.tasks
    .filter((task) => task.scope === "SHARED" && task.rhythm.type === "weekly_rotation")
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "de"))
    .map((task) => ({
      id: task.id,
      title: task.title,
      areaName: areaById.get(task.areaId)?.name ?? "Unbekannter Bereich",
      points: awardedPoints(task, task.rhythm),
    }));

  const current = buildTaskViews({ ...snapshot, dayKey });
  const rotationOpenCount = current.filter(
    (task) =>
      task.scope === "SHARED" &&
      task.rhythm.type === "weekly_rotation" &&
      task.due &&
      !task.completedInPeriod,
  ).length;
  const leftover = current
    .filter(
      (task) =>
        task.scope === "SHARED" &&
        !task.voluntary &&
        task.due &&
        !task.completedInPeriod &&
        task.rhythm.type !== "weekly_rotation" &&
        LEFTOVER_RHYTHMS.has(task.rhythm.type),
    )
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      if (a.points !== b.points) return b.points - a.points;
      return a.title.localeCompare(b.title, "de");
    })
    .map(reminderTask);

  const upcomingById = new Map<string, UpcomingTask>();
  for (let offset = 0; offset < 7; offset += 1) {
    const date = addDays(nextMonday, offset);
    const views = buildTaskViews({ ...snapshot, dayKey: date });
    for (const task of views) {
      if (
        task.scope !== "SHARED" ||
        task.voluntary ||
        !UPCOMING_RHYTHMS.has(task.rhythm.type) ||
        !task.due ||
        task.completedInPeriod ||
        upcomingById.has(task.id) ||
        (task.rhythm.type === "once" && (!task.dueOn || task.dueOn < nextMonday))
      ) {
        continue;
      }
      upcomingById.set(task.id, {
        ...reminderTask(task),
        rhythmLabel: rhythmLabel(task.rhythm),
        dueOn: date,
        dueLabel: formatDate(date),
      });
    }
  }

  return {
    weekKey: weekKeyOf(dayKey),
    nextWeekKey,
    nextWeekLabel: `${formatDate(nextMonday)} – ${formatDate(addDays(nextMonday, 6))}`,
    assigneeId: assignee?.id ?? null,
    assigneeName: assignee?.name ?? null,
    assigneePaused: assignee ? isPausedOn(assignee.id, snapshot.pauses, nextMonday) : false,
    tasks,
    leftover,
    rotationOpenCount,
    upcoming: Array.from(upcomingById.values()).sort(
      (a, b) => a.dueOn.localeCompare(b.dueOn) || a.title.localeCompare(b.title, "de"),
    ),
  };
}

export interface DailyCloseGroup {
  personId: string | null;
  name: string;
  tasks: ReminderTask[];
}

export interface DailyCloseView {
  dayKey: DayKey;
  groups: DailyCloseGroup[];
  total: number;
}

/**
 * Tagesabschluss: nur heute fällige Tagesaufgaben.
 * - Gemeinsame Aufgaben für alle.
 * - Private Aufgaben ausschließlich für die zugehörige Person (`viewerId`);
 *   am TV (viewerId = null) tauchen sie nie auf.
 */
export function buildDailyClose(
  snapshot: Snapshot,
  viewerId: string | null = null,
): DailyCloseView {
  const tasks = buildTaskViews(snapshot).filter(
    (task) => task.rhythm.type === "daily" && task.due && !task.completedInPeriod,
  );

  const groups: DailyCloseGroup[] = [];
  const shared = tasks.filter((task) => task.scope === "SHARED");
  if (shared.length > 0) {
    groups.push({ personId: null, name: "Gemeinsam", tasks: shared.map(reminderTask) });
  }

  if (viewerId) {
    const own = tasks.filter(
      (task) => task.scope === "PRIVATE" && task.ownerIds.includes(viewerId),
    );
    if (own.length > 0) {
      const person = snapshot.people.find((entry) => entry.id === viewerId);
      groups.push({
        personId: viewerId,
        name: person?.name ?? "Du",
        tasks: own.map(reminderTask),
      });
    }
  }

  return {
    dayKey: snapshot.dayKey,
    groups,
    total: groups.reduce((sum, group) => sum + group.tasks.length, 0),
  };
}
