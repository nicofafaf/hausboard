/**
 * Filter für „Heute“: reduzieren nur die sichtbaren Aufgaben, verändern keine
 * Daten und keine Punkte. Die Filter kommen aus der URL, damit ein gefilterter
 * Stand teilbar und nach einem Neuladen stabil ist.
 */
import {
  splitFocus,
  type PersonGroup,
  type TaskView,
  type TodayView,
} from "./board";

export type TodayStatus = "all" | "open" | "done";

export interface TodayFilter {
  q: string;
  personId: string | null;
  areaId: string | null;
  status: TodayStatus;
  active: boolean;
}

export interface TodayFilterParams {
  q?: string;
  person?: string;
  area?: string;
  status?: string;
}

function clean(value: string | undefined): string {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** „mine“ wird zur angemeldeten Person; unbekannte Werte fallen still auf „alle“. */
export function parseTodayFilter(
  params: TodayFilterParams,
  viewerId: string,
): TodayFilter {
  const q = clean(params.q).slice(0, 80);
  const person = clean(params.person);
  const personId = person === "mine" ? viewerId : person || null;
  const areaId = clean(params.area) || null;
  const status: TodayStatus =
    params.status === "open" || params.status === "done" ? params.status : "all";

  return {
    q,
    personId,
    areaId,
    status,
    active: q.length > 0 || personId !== null || areaId !== null || status !== "all",
  };
}

function matchesTask(task: TaskView, filter: TodayFilter): boolean {
  if (filter.areaId && task.areaId !== filter.areaId) return false;
  if (filter.status === "open" && !(task.due && !task.completedInPeriod)) return false;
  if (filter.status === "done" && !task.completedInPeriod) return false;
  if (filter.q) {
    const haystack = [
      task.title,
      task.details,
      task.areaName,
      task.assigneeName,
      task.rhythmLabel,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("de");
    if (!haystack.includes(filter.q.toLocaleLowerCase("de"))) return false;
  }
  return true;
}

function filterGroup(group: PersonGroup, filter: TodayFilter): PersonGroup {
  const tasks = group.tasks.filter((task) => matchesTask(task, filter));
  const assignedTasks = tasks.filter((task) => !task.voluntary);
  const voluntaryTasks = tasks.filter((task) => task.voluntary);
  const split = splitFocus(assignedTasks);
  const open = assignedTasks.filter((task) => task.due && !task.completedInPeriod);

  return {
    ...group,
    tasks,
    assignedTasks,
    voluntaryTasks,
    voluntaryOpenCount: voluntaryTasks.filter(
      (task) => task.due && !task.completedInPeriod,
    ).length,
    openCount: open.length,
    doneCount: assignedTasks.length - open.length,
    openPoints: open.reduce((sum, task) => sum + task.points, 0),
    focusTasks: split.focus,
    restTasks: split.rest,
  };
}

/**
 * Filtert eine fertige TodayView. Die Gruppen bleiben nur stehen, wenn sie
 * Treffer haben; bei „nur mir“ verschwindet der gemeinsame Pool.
 */
export function filterTodayView(view: TodayView, filter: TodayFilter): TodayView {
  if (!filter.active) return view;

  const groups = view.groups
    .filter((group) => !filter.personId || group.personId === filter.personId)
    .map((group) => filterGroup(group, filter))
    .filter((group) => group.tasks.length > 0);

  const pool = filter.personId
    ? []
    : view.pool.filter((task) => matchesTask(task, filter));
  const poolSplit = splitFocus(pool);
  const poolOpen = pool.filter((task) => task.due && !task.completedInPeriod);

  return {
    ...view,
    groups,
    pool,
    poolFocus: poolSplit.focus,
    poolRest: poolSplit.rest,
    poolOpenCount: poolOpen.length,
    poolOpenPoints: poolOpen.reduce((sum, task) => sum + task.points, 0),
    totalOpen: groups.reduce((sum, group) => sum + group.openCount, 0) + poolOpen.length,
    totalDone:
      groups.reduce((sum, group) => sum + group.doneCount, 0) +
      (pool.length - poolOpen.length),
  };
}
