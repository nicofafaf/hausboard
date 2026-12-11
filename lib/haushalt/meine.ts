/**
 * „Meine Aufgaben“: was heute dran ist, was diese Woche noch kommt, was
 * überfällig ist und was auf meine Bestätigung wartet. Reine Auswahl aus dem
 * Snapshot, damit die Seite kurz bleibt und die Regeln testbar sind.
 */
import { endOfIsoWeek, startOfIsoWeek, type DayKey } from "../date";
import type { Snapshot } from "../types";
import { buildTaskViews, type TaskView } from "./board";

export interface MyTasksView {
  today: TaskView[];
  week: TaskView[];
  overdue: TaskView[];
  /** Selbst fertig gemeldet, wartet auf eine andere Person. */
  waiting: TaskView[];
  /** Frei und von mir übernehmbar. */
  free: TaskView[];
  openCount: number;
  doneToday: number;
}

function isMine(task: TaskView, viewerId: string): boolean {
  if (task.scope === "PRIVATE") return task.ownerIds.includes(viewerId);
  return task.assigneeId === viewerId;
}

function isOpen(task: TaskView): boolean {
  return task.status === "open" && task.due;
}

/** Aufgaben, die diese Person heute oder in dieser Woche zu tun hat. */
export function buildMyTasks(
  snapshot: Snapshot,
  viewerId: string,
  dayKey: DayKey = snapshot.dayKey,
): MyTasksView {
  const tasks = buildTaskViews(snapshot).filter((task) => isMine(task, viewerId));
  const weekStart = startOfIsoWeek(dayKey);
  const weekEnd = endOfIsoWeek(dayKey);

  const open = tasks.filter(isOpen);
  const today = open.filter((task) => task.dueOn === dayKey || task.due);
  const overdue = open.filter((task) => task.overdue);
  const week = open.filter(
    (task) =>
      !today.includes(task) &&
      (task.dueOn ? task.dueOn >= weekStart && task.dueOn <= weekEnd : true),
  );

  const waiting = tasks.filter(
    (task) => task.status === "pending" && task.pendingById === viewerId,
  );

  const free = buildTaskViews(snapshot).filter(
    (task) =>
      task.scope === "SHARED" &&
      task.status === "open" &&
      task.due &&
      !task.assigneeId &&
      !task.voluntary,
  );

  return {
    today,
    week,
    overdue,
    waiting,
    free,
    openCount: open.length,
    doneToday: tasks.filter((task) => task.completedInPeriod).length,
  };
}

/** Wie viele eigene Meldungen warten? Für die ruhige Zeile auf /heute. */
export function waitingCount(snapshot: Snapshot, viewerId: string): number {
  return buildTaskViews(snapshot).filter(
    (task) => task.status === "pending" && task.pendingById === viewerId,
  ).length;
}
