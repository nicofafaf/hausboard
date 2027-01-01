/**
 * Lese-Modelle für die drei Ansichten. Reine Funktionen auf einem Snapshot –
 * kein DB-Zugriff, dadurch testbar und später unabhängig von der Datenquelle.
 */
import { formatWeekRange, isoWeekNumber, weekKeyOf, type DayKey } from "../date";
import {
  awardedPoints,
  evaluateRhythm,
  rhythmLabel,
  type RhythmSpec,
} from "../rhythm";
import { assigneeForWeek, isPausedOn } from "./rotation";
import { buildWahrheit } from "./wahrheit";
import { isPending, isSettled } from "./confirm";
import { residents } from "./residents";
import type {
  AreaRecord,
  CompletionRecord,
  OnUseRecord,
  PersonRecord,
  Scope,
  Snapshot,
} from "../types";

export const FLOOR_LABELS: Record<string, string> = {
  "3": "Oberste Etage",
  "2": "Zweite Etage",
  "1": "Erste Etage",
  "0": "Unterste Etage",
  // Alte Schlüssel bleiben lesbar, falls noch ein Bereich nicht migriert ist.
  EG: "Erdgeschoss",
  UG: "Untergeschoss",
  oben: "Obergeschoss",
  aussen: "Außenbereich",
};

export function floorLabel(floor: string): string {
  return FLOOR_LABELS[floor] ?? floor;
}

export interface TaskView {
  id: string;
  title: string;
  details: string | null;
  scope: Scope;
  /** Punkte, die diese Aufgabe einbringt (täglich 1, privat 2, gemeinsam gespeichert). */
  points: number;
  areaId: string;
  areaName: string;
  floor: string;
  floorLabel: string;
  rhythm: RhythmSpec;
  rhythmLabel: string;
  due: boolean;
  overdue: boolean;
  daysSince: number | null;
  statusReason: string;
  occurrenceKey: string;
  /** ISO-Kalenderwoche und -nummer, für die diese Fälligkeit gilt. */
  weekKey: string;
  weekNumber: number;
  /** Freiwillig: private Aufgaben, keine Punkte, keine Erinnerung. */
  voluntary: boolean;
  /** Kurzstatus für Listen: erledigt, offen oder nicht fällig. */
  statusLabel: string;
  /** Erledigung, die zum aktuellen Vorkommen passt (heute/Woche/Monat). */
  completedInPeriod: boolean;
  completedOccurrenceKey: string | null;
  lastCompletedOn: DayKey | null;
  lastCompletedByName: string | null;
  assigneeId: string | null;
  assigneeName: string | null;
  ownerIds: string[];
  /** Nur bei einmaligen Aufgaben gesetzt. */
  dueOn: string | null;
  onUseRequestId: string | null;
  isOnUse: boolean;
  /** open | pending | done | rejected */
  status: "open" | "pending" | "done" | "rejected";
  /** Offene Bestätigung, die zu dieser Aufgabe gehört. */
  pendingConfirmationId: string | null;
  pendingById: string | null;
  pendingByName: string | null;
  pendingSince: string | null;
  /** Grund der letzten Zurückweisung („Nacharbeit: …“). */
  rejectReason: string | null;
  /** Durch Abwesenheit freigegeben: keine Rückstände. */
  released: boolean;
}

function newestCompletionByTask(completions: CompletionRecord[]): Map<string, CompletionRecord> {
  const map = new Map<string, CompletionRecord>();
  for (const completion of completions) {
    // Nur bestätigte Erledigungen zählen als „zuletzt erledigt“.
    if (!isSettled(completion.status)) continue;
    const current = map.get(completion.taskId);
    if (
      !current ||
      completion.completedOn > current.completedOn ||
      (completion.completedOn === current.completedOn && completion.createdAt > current.createdAt)
    ) {
      map.set(completion.taskId, completion);
    }
  }
  return map;
}

/**
 * Alle Aufgaben mit Fälligkeit, Zuständigkeit und Erledigungsstand für den
 * Snapshot-Tag. `drawAssignees` sind die gemeinsamen Zuteilungen aus dem
 * gespeicherten Wochenzug (Aufgabe → Person); sie schlagen die alte Rotation.
 */
export function buildTaskViews(
  snapshot: Snapshot,
  drawAssignees?: Record<string, string>,
): TaskView[] {
  const areaById = new Map<string, AreaRecord>(snapshot.areas.map((area) => [area.id, area]));
  // Namen in Aufgaben-Zuständigkeit und Erledigungen kommen nur von Bewohnern.
  const personById = new Map<string, PersonRecord>(
    residents(snapshot.people).map((person) => [person.id, person]),
  );
  const lastByTask = newestCompletionByTask(snapshot.completions);

  const openOnUse = new Map<string, OnUseRecord>();
  for (const request of snapshot.onUseRequests) {
    if (!openOnUse.has(request.taskId)) openOnUse.set(request.taskId, request);
  }

  const rotationAssignee = assigneeForWeek(snapshot.dayKey, snapshot.people, snapshot.pauses);

  return snapshot.tasks.map((task) => {
    const area = areaById.get(task.areaId);
    const last = lastByTask.get(task.id) ?? null;
    const request = task.rhythm.type === "on_use" ? (openOnUse.get(task.id) ?? null) : null;
    const evaluation = evaluateRhythm(task.rhythm, last?.completedOn ?? null, snapshot.dayKey, {
      onUseRequestId: request?.id ?? null,
    });

    // Bei on_use zählt die heutige Erledigung eines ausgelösten Auftrags, auch
    // wenn die Anfrage danach geschlossen wurde (sonst wäre sie nicht sichtbar/umkehrbar).
    const completion =
      task.rhythm.type === "on_use"
        ? (snapshot.completions.find(
            (item: CompletionRecord) =>
              item.taskId === task.id &&
              item.occurrenceKey.startsWith("on_use:") &&
              item.completedOn === snapshot.dayKey,
          ) ?? null)
        : (snapshot.completions.find(
            (item: CompletionRecord) =>
              item.taskId === task.id && item.occurrenceKey === evaluation.occurrenceKey,
          ) ?? null);

    const voluntary = task.scope === "PRIVATE";
    const done = completion !== null && isSettled(completion.status);
    const pending = completion !== null && isPending(completion.status);
    const rejected = completion !== null && completion.status === "REJECTED";

    const isRotation = task.scope === "SHARED" && task.rhythm.type === "weekly_rotation";
    // Feste Zuständigkeit (Übernahme/Tausch) schlägt die Rotation.
    const fixedAssignee = task.assigneeId ? (personById.get(task.assigneeId) ?? null) : null;
    // Der gespeicherte Wochenzug schlägt die alte Wochenrotation.
    const drawAssignee =
      task.scope === "SHARED" && drawAssignees && drawAssignees[task.id]
        ? (personById.get(drawAssignees[task.id]) ?? null)
        : null;
    const assignee = fixedAssignee ?? drawAssignee ?? (isRotation ? rotationAssignee : null);
    // Wer abwesend ist, gibt gemeinsame Aufgaben frei – ohne Rückstand.
    const released =
      task.scope === "SHARED" && assignee !== null && isPausedOn(assignee.id, snapshot.pauses, snapshot.dayKey);
    const effectiveAssignee = released ? null : assignee;

    return {
      id: task.id,
      title: task.title,
      details: task.details,
      scope: task.scope,
      points: awardedPoints(task, task.rhythm),
      areaId: task.areaId,
      areaName: area?.name ?? "Unbekannter Bereich",
      floor: area?.floor ?? "",
      floorLabel: area ? floorLabel(area.floor) : "",
      rhythm: task.rhythm,
      rhythmLabel: rhythmLabel(task.rhythm),
      // Wartet eine Meldung auf Bestätigung, verlässt sie die offene Liste.
      due: evaluation.due && !pending,
      // Private Aufgaben werden nie als überfällig gezeigt; Freigegebenes auch nicht.
      // W5 P8: Wer im Urlaub ist, sammelt keinen Rückstand an.
      overdue:
        voluntary || released || (assignee !== null && isPausedOn(assignee.id, snapshot.pauses, snapshot.dayKey))
          ? false
          : evaluation.overdue,
      daysSince: evaluation.daysSince,
      statusReason: rejected && completion?.rejectReason
        ? `Nacharbeit: ${completion.rejectReason}`
        : evaluation.reason,
      occurrenceKey: evaluation.occurrenceKey,
      weekKey: weekKeyOf(snapshot.dayKey),
      weekNumber: isoWeekNumber(snapshot.dayKey),
      voluntary,
      statusLabel: done
        ? completion?.status === "AUTO"
          ? "ohne Bestätigung"
          : "erledigt"
        : pending
          ? "wartet auf Bestätigung"
          : evaluation.due
            ? "offen"
            : "nicht fällig",
      completedInPeriod: done,
      completedOccurrenceKey: done ? (completion?.occurrenceKey ?? null) : null,
      lastCompletedOn: last?.completedOn ?? null,
      lastCompletedByName: last ? (personById.get(last.personId)?.name ?? null) : null,
      assigneeId: effectiveAssignee?.id ?? null,
      assigneeName: effectiveAssignee?.name ?? null,
      ownerIds: task.ownerIds,
      dueOn: task.dueOn ?? null,
      onUseRequestId: request?.id ?? null,
      isOnUse: task.rhythm.type === "on_use",
      status: done ? "done" : pending ? "pending" : rejected ? "rejected" : "open",
      pendingConfirmationId: pending ? (completion?.id ?? null) : null,
      pendingById: pending ? (completion?.personId ?? null) : null,
      pendingByName: pending
        ? (personById.get(completion?.personId ?? "")?.name ?? null)
        : null,
      pendingSince: pending ? (completion?.reportedAt ?? null) : null,
      rejectReason: rejected ? (completion?.rejectReason ?? null) : null,
      released,
    };
  });
}

function sortTaskViews(a: TaskView, b: TaskView): number {
  const aOpen = a.due && !a.completedInPeriod ? 0 : 1;
  const bOpen = b.due && !b.completedInPeriod ? 0 : 1;
  if (aOpen !== bOpen) return aOpen - bOpen;
  if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
  if (a.points !== b.points) return b.points - a.points;
  return a.title.localeCompare(b.title, "de");
}

function isRelevantToday(task: TaskView): boolean {
  return task.due || task.completedInPeriod;
}

/**
 * Was zuerst auf den Tisch kommt: täglich, überfällig, Rotation, dann der Rest.
 * Erledigtes und nicht Fälliges taucht im Fokus nicht auf.
 */
export function focusRank(task: TaskView): number {
  if (!task.due || task.completedInPeriod) return 99;
  if (task.overdue) return 0;
  if (task.rhythm.type === "once") return 1;
  if (task.rhythm.type === "daily") return 2;
  if (task.rhythm.type === "weekly_rotation") return 3;
  if (task.rhythm.type === "weekly" || task.rhythm.type === "seasonal") return 4;
  return 5;
}

/** Drei Dinge für heute, der Rest bleibt leise darunter erreichbar. */
export interface FocusSplit {
  focus: TaskView[];
  rest: TaskView[];
}

export function splitFocus(tasks: TaskView[], limit = 3): FocusSplit {
  const candidates = tasks
    .filter((task) => task.due && !task.completedInPeriod)
    .sort((a, b) => {
      const rank = focusRank(a) - focusRank(b);
      if (rank !== 0) return rank;
      if (a.points !== b.points) return b.points - a.points;
      return a.title.localeCompare(b.title, "de");
    })
    .slice(0, Math.max(0, limit));
  const focusIds = new Set(candidates.map((task) => task.id));
  return {
    focus: candidates,
    rest: tasks.filter((task) => !focusIds.has(task.id)),
  };
}

export interface PersonGroup {
  personId: string;
  name: string;
  role: string;
  paused: boolean;
  /** Alle Aufgaben der Person (inkl. freiwillig) – bestehende Aufrufer bleiben gültig. */
  tasks: TaskView[];
  /** Pflicht-/Rotationsaufgaben für den eigenen Block. */
  assignedTasks: TaskView[];
  /** Private, freiwillige Aufgaben für den eigenen Unterblock. */
  voluntaryTasks: TaskView[];
  voluntaryOpenCount: number;
  openCount: number;
  doneCount: number;
  openPoints: number;
  earnedToday: number;
  /** Die drei wichtigsten offenen Aufgaben für heute. */
  focusTasks: TaskView[];
  /** Alles andere – bleibt eingeklappt erreichbar. */
  restTasks: TaskView[];
}

export interface TodayView {
  dayKey: DayKey;
  weekKey: string;
  rangeLabel: string;
  viewerId: string;
  rotationAssigneeName: string | null;
  groups: PersonGroup[];
  pool: TaskView[];
  poolFocus: TaskView[];
  poolRest: TaskView[];
  poolOpenCount: number;
  poolOpenPoints: number;
  totalOpen: number;
  totalDone: number;
}

export function buildTodayView(
  snapshot: Snapshot,
  viewerId: string,
  drawAssignees?: Record<string, string>,
): TodayView {
  const tasks = buildTaskViews(snapshot, drawAssignees);
  const relevant = tasks.filter(isRelevantToday);
  // „Heute“ ist eine eigene Zahl, kommt aber aus derselben Wahrheit.
  const earned = new Map(
    buildWahrheit({
      people: snapshot.people,
      completions: snapshot.completions,
      tasks,
      dayKey: snapshot.dayKey,
    }).people.map((person) => [person.personId, person.today]),
  );
  const rotationAssignee = assigneeForWeek(snapshot.dayKey, snapshot.people, snapshot.pauses);

  const groups: PersonGroup[] = residents(snapshot.people)
    .map((person) => ({
      personId: person.id,
      name: person.name,
      role: person.role,
      paused: isPausedOn(person.id, snapshot.pauses, snapshot.dayKey),
      tasks: [],
      assignedTasks: [],
      voluntaryTasks: [],
      voluntaryOpenCount: 0,
      openCount: 0,
      doneCount: 0,
      openPoints: 0,
      earnedToday: earned.get(person.id) ?? 0,
      focusTasks: [],
      restTasks: [],
    }));
  const groupById = new Map(groups.map((group) => [group.personId, group]));

  const pool: TaskView[] = [];
  for (const task of relevant) {
    if (task.scope === "PRIVATE") {
      // Private Aufgaben erscheinen nur bei den zugehörigen Personen.
      if (task.ownerIds.includes(viewerId)) groupById.get(viewerId)?.tasks.push(task);
      continue;
    }
    if (task.assigneeId && groupById.has(task.assigneeId)) {
      groupById.get(task.assigneeId)?.tasks.push(task);
    } else {
      pool.push(task);
    }
  }

  for (const group of groups) {
    group.tasks.sort(sortTaskViews);
    group.assignedTasks = group.tasks.filter((task) => !task.voluntary);
    group.voluntaryTasks = group.tasks.filter((task) => task.voluntary);
    for (const task of group.assignedTasks) {
      if (task.due && !task.completedInPeriod) {
        group.openCount += 1;
        group.openPoints += task.points;
      } else {
        group.doneCount += 1;
      }
    }
    group.voluntaryOpenCount = group.voluntaryTasks.filter(
      (task) => task.due && !task.completedInPeriod,
    ).length;
    const split = splitFocus(group.assignedTasks);
    group.focusTasks = split.focus;
    group.restTasks = split.rest;
  }

  pool.sort(sortTaskViews);
  const poolOpen = pool.filter((task) => task.due && !task.completedInPeriod);
  const poolSplit = splitFocus(pool);

  return {
    dayKey: snapshot.dayKey,
    weekKey: weekKeyOf(snapshot.dayKey),
    rangeLabel: formatWeekRange(snapshot.dayKey),
    viewerId,
    rotationAssigneeName: rotationAssignee?.name ?? null,
    groups,
    pool,
    poolFocus: poolSplit.focus,
    poolRest: poolSplit.rest,
    poolOpenCount: poolOpen.length,
    poolOpenPoints: poolOpen.reduce((sum, task) => sum + task.points, 0),
    totalOpen:
      poolOpen.length + groups.reduce((sum, group) => sum + group.openCount, 0),
    totalDone: groups.reduce((sum, group) => sum + group.doneCount, 0) + (pool.length - poolOpen.length),
  };
}

export interface WeekGroup {
  key: string;
  label: string;
  personId: string | null;
  tasks: TaskView[];
  openCount: number;
  doneCount: number;
  openPoints: number;
  donePoints: number;
}

export interface WeekView {
  weekKey: string;
  rangeLabel: string;
  groups: WeekGroup[];
  totalOpen: number;
  totalDone: number;
  totalOpenPoints: number;
  totalDonePoints: number;
}

/** Alle Gemeinschaftsaufgaben dieser Woche, gruppiert nach zuständiger Person. */
export function buildWeekView(
  snapshot: Snapshot,
  drawAssignees?: Record<string, string>,
): WeekView {
  const tasks = buildTaskViews(snapshot, drawAssignees).filter(
    (task) =>
      task.status !== "pending" &&
      (task.due || task.completedInPeriod || task.rhythm.type === "weekly_rotation"),
  );

  const groups: WeekGroup[] = residents(snapshot.people)
    .map((person) => ({
      key: person.id,
      label: person.name,
      personId: person.id,
      tasks: [],
      openCount: 0,
      doneCount: 0,
      openPoints: 0,
      donePoints: 0,
    }));

  const poolGroup: WeekGroup = {
    key: "shared",
    label: "Gemeinsam",
    personId: null,
    tasks: [],
    openCount: 0,
    doneCount: 0,
    openPoints: 0,
    donePoints: 0,
  };

  const groupById = new Map(groups.map((group) => [group.key, group]));

  for (const task of tasks) {
    if (task.scope === "PRIVATE") {
      // Private Aufgaben gehören zu jeder zugeordneten Bewohner-Person.
      const owners = [...new Set(task.ownerIds)]
        .map((ownerId) => groupById.get(ownerId))
        .filter((group): group is WeekGroup => Boolean(group));
      for (const owner of owners) owner.tasks.push(task);
      continue;
    }
    const target = task.assigneeId ? (groupById.get(task.assigneeId) ?? poolGroup) : poolGroup;
    target.tasks.push(task);
  }

  const allGroups = [...groups, poolGroup];
  for (const group of allGroups) {
    group.tasks.sort(sortTaskViews);
    for (const task of group.tasks) {
      if (task.due && !task.completedInPeriod) {
        group.openCount += 1;
        group.openPoints += task.points;
      } else {
        group.doneCount += 1;
        group.donePoints += task.points;
      }
    }
  }

  // Summen zählen jede Aufgabe einmal, auch wenn eine private Aufgabe bei
  // zwei Bewohnern in deren Block steht.
  const uniqueTasks = [...new Map(tasks.map((task) => [task.id, task])).values()];
  const openTasks = uniqueTasks.filter((task) => task.due && !task.completedInPeriod);
  const doneTasks = uniqueTasks.filter((task) => !task.due || task.completedInPeriod);

  return {
    weekKey: weekKeyOf(snapshot.dayKey),
    rangeLabel: formatWeekRange(snapshot.dayKey),
    groups: allGroups,
    totalOpen: openTasks.length,
    totalDone: doneTasks.length,
    totalOpenPoints: openTasks.reduce((sum, task) => sum + task.points, 0),
    totalDonePoints: doneTasks.reduce((sum, task) => sum + task.points, 0),
  };
}

export interface RoomArea {
  area: AreaRecord;
  tasks: TaskView[];
  privateOwners: string[];
}

export interface FloorGroup {
  floor: string;
  label: string;
  areas: RoomArea[];
}

export interface RoomsView {
  floors: FloorGroup[];
  areaCount: number;
  taskCount: number;
}

/** Bereiche nach Stockwerk; private Bereiche/Aufgaben nur für ihre Personen. */
export function buildRoomsView(snapshot: Snapshot, viewerId: string): RoomsView {
  const tasks = buildTaskViews(snapshot);
  const personById = new Map(snapshot.people.map((person) => [person.id, person]));
  const tasksByArea = new Map<string, TaskView[]>();

  for (const task of tasks) {
    const visible =
      task.scope === "SHARED" || (viewerId !== null && task.ownerIds.includes(viewerId));
    if (!visible) continue;
    const list = tasksByArea.get(task.areaId) ?? [];
    list.push(task);
    tasksByArea.set(task.areaId, list);
  }

  const visibleAreas = snapshot.areas.filter(
    (area) =>
      area.type === "SHARED" || (viewerId !== null && area.ownerIds.includes(viewerId)),
  );

  const floors = new Map<string, FloorGroup>();
  for (const area of visibleAreas) {
    const floor = floors.get(area.floor) ?? {
      floor: area.floor,
      label: floorLabel(area.floor),
      areas: [],
    };
    floor.areas.push({
      area,
      tasks: (tasksByArea.get(area.id) ?? []).sort(sortTaskViews),
      privateOwners: area.ownerIds.map((id) => personById.get(id)?.name ?? id),
    });
    floors.set(area.floor, floor);
  }

  const sortedFloors = [...floors.values()].sort((a, b) => {
    const orderA = visibleAreas.find((area) => area.floor === a.floor)?.floorOrder ?? 99;
    const orderB = visibleAreas.find((area) => area.floor === b.floor)?.floorOrder ?? 99;
    return orderA - orderB;
  });

  for (const floor of sortedFloors) {
    floor.areas.sort((a, b) => a.area.sortOrder - b.area.sortOrder);
  }

  return {
    floors: sortedFloors,
    areaCount: sortedFloors.reduce((sum, floor) => sum + floor.areas.length, 0),
    taskCount: sortedFloors.reduce(
      (sum, floor) => sum + floor.areas.reduce((inner, area) => inner + area.tasks.length, 0),
      0,
    ),
  };
}
