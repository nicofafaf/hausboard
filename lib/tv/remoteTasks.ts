/**
 * Aufgabenliste der Handy-Fernbedienung: reine Regeln für Suche, Filter,
 * Sortierung und Seiten. Die Daten kommen aus buildTaskViews – dieselben
 * Regeln für Fälligkeit, Zuständigkeit und Erledigung wie am TV.
 */
import type { TaskView } from "../haushalt/board";

export const REMOTE_TASK_LIMIT = 8;
export const REMOTE_TASK_LIMIT_MAX = 50;

export type RemoteTaskScope = "open" | "all";

export interface RemoteTaskPerson {
  id: string;
  name: string;
}

export interface RemoteTaskArea {
  id: string;
  name: string;
}

/** Eine Aufgabe, wie das Handy sie in der Liste zeigt. */
export interface RemoteTaskItem {
  id: string;
  title: string;
  /** Kurzzeile wie am TV: „Küche · 5 Punkte“. */
  meta: string;
  areaId: string;
  areaName: string;
  points: number;
  rhythmLabel: string;
  /** open | pending | done | rejected */
  status: TaskView["status"];
  /** Erledigt, Wartet auf Bestätigung, Überfällig, Heute fällig, Offen, Nicht fällig */
  stateLabel: string;
  /** Wortlaut aus der Quelle (erledigt, offen, nicht fällig, …). */
  statusLabel: string;
  due: boolean;
  overdue: boolean;
  completed: boolean;
  voluntary: boolean;
  assigneeId: string | null;
  assigneeName: string | null;
  ownerNames: string[];
  dueOn: string | null;
  /** Darf die Aufgabe am TV groß gezeigt werden? (offene, fällige Aufgabe) */
  canShowOnTv: boolean;
}

export interface RemoteTaskQuery {
  q?: string | null;
  person?: string | null;
  area?: string | null;
  scope?: RemoteTaskScope | string | null;
  offset?: number | string | null;
  limit?: number | string | null;
}

export interface RemoteTaskPage {
  items: RemoteTaskItem[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  scope: RemoteTaskScope;
  q: string;
  person: string;
  area: string;
  filters: {
    people: RemoteTaskPerson[];
    areas: RemoteTaskArea[];
  };
}

function cleanText(value: unknown, max = 80): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === "number" ? value : Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/** Liest die Abfrageparameter für die Aufgabenliste. */
export function parseRemoteTaskQuery(input: RemoteTaskQuery = {}): {
  q: string;
  person: string;
  area: string;
  scope: RemoteTaskScope;
  offset: number;
  limit: number;
} {
  return {
    q: cleanText(input.q, 80),
    person: cleanText(input.person, 80),
    area: cleanText(input.area, 80),
    scope: input.scope === "all" ? "all" : "open",
    offset: clampInt(input.offset, 0, 0, 100000),
    limit: clampInt(input.limit, REMOTE_TASK_LIMIT, 1, REMOTE_TASK_LIMIT_MAX),
  };
}

/** Dieselbe Regel wie die offene Liste am TV: fällig, offen, keine freiwillige Aufgabe. */
export function isOpenTask(task: {
  due: boolean;
  voluntary: boolean;
  completedInPeriod?: boolean;
  completed?: boolean;
}): boolean {
  const completed = task.completedInPeriod ?? task.completed ?? false;
  return task.due && !completed && !task.voluntary;
}

export function taskStateLabel(task: TaskView): string {
  if (task.completedInPeriod) {
    return task.statusLabel === "ohne Bestätigung" ? "Erledigt (ohne Bestätigung)" : "Erledigt";
  }
  if (task.status === "pending" || task.statusLabel === "wartet auf Bestätigung") {
    return "Wartet auf Bestätigung";
  }
  if (task.overdue) return "Überfällig";
  if (task.due) return "Heute fällig";
  return "Nicht fällig";
}

function toItem(task: TaskView, nameById: Map<string, string>): RemoteTaskItem {
  const ownerNames = task.ownerIds.map((id) => nameById.get(id) ?? id);
  return {
    id: task.id,
    title: task.title,
    meta: [task.areaName, task.points > 0 ? `${task.points} Punkte` : null].filter(Boolean).join(" · "),
    areaId: task.areaId,
    areaName: task.areaName,
    points: task.points,
    rhythmLabel: task.rhythmLabel,
    status: task.status,
    stateLabel: taskStateLabel(task),
    statusLabel: task.statusLabel,
    due: task.due,
    overdue: task.overdue,
    completed: task.completedInPeriod,
    voluntary: task.voluntary,
    assigneeId: task.assigneeId,
    assigneeName: task.assigneeName,
    ownerNames,
    dueOn: task.dueOn,
    canShowOnTv: task.due && !task.completedInPeriod && !task.voluntary,
  };
}

function sortItems(a: RemoteTaskItem, b: RemoteTaskItem): number {
  const aOpen = isOpenTask(a) ? 0 : 1;
  const bOpen = isOpenTask(b) ? 0 : 1;
  if (aOpen !== bOpen) return aOpen - bOpen;
  if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
  if (a.points !== b.points) return b.points - a.points;
  return a.title.localeCompare(b.title, "de");
}

function matchesQuery(item: RemoteTaskItem, q: string): boolean {
  if (!q) return true;
  const needle = q.toLocaleLowerCase("de");
  const haystack = [
    item.title,
    item.areaName,
    item.assigneeName ?? "",
    ...item.ownerNames,
    item.rhythmLabel,
    item.stateLabel,
  ]
    .join(" ")
    .toLocaleLowerCase("de");
  return haystack.includes(needle);
}

/**
 * Baut die gefilterte, sortierte und seitenweise Liste. Filteroptionen kommen
 * aus allen Aufgaben, damit die Auswahl auch bei leerer Suche stabil bleibt.
 */
export function buildRemoteTaskPage(
  tasks: TaskView[],
  people: RemoteTaskPerson[],
  query: RemoteTaskQuery = {},
): RemoteTaskPage {
  const params = parseRemoteTaskQuery(query);
  const nameById = new Map(people.map((person) => [person.id, person.name]));
  const all = tasks
    .map((task) => toItem(task, nameById))
    .sort(sortItems);

  const peopleOptions = new Map<string, string>();
  const areaOptions = new Map<string, string>();
  for (const item of all) {
    if (item.assigneeId && item.assigneeName) peopleOptions.set(item.assigneeId, item.assigneeName);
    for (const ownerId of tasks.find((t) => t.id === item.id)?.ownerIds ?? []) {
      const name = nameById.get(ownerId);
      if (name && !peopleOptions.has(ownerId)) peopleOptions.set(ownerId, name);
    }
    areaOptions.set(item.areaId, item.areaName);
  }

  const scoped = params.scope === "all" ? all : all.filter((item) => isOpenTask(item));
  const filtered = scoped.filter((item) => {
    if (!matchesQuery(item, params.q)) return false;
    if (params.person === "none") {
      if (item.assigneeId !== null) return false;
    } else if (params.person && item.assigneeId !== params.person && !item.ownerNames.includes(peopleOptions.get(params.person) ?? "\u0000")) {
      return false;
    }
    if (params.area && item.areaId !== params.area) return false;
    return true;
  });

  const items = filtered.slice(params.offset, params.offset + params.limit);
  return {
    items,
    total: filtered.length,
    offset: params.offset,
    limit: params.limit,
    hasMore: params.offset + items.length < filtered.length,
    scope: params.scope,
    q: params.q,
    person: params.person,
    area: params.area,
    filters: {
      people: [...peopleOptions.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "de")),
      areas: [...areaOptions.entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name, "de")),
    },
  };
}
