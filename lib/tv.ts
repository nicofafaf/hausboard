/**
 * TV-Aufbereitung: drei Personenspalten, Gemeinsam-Pool, Team-Zähler,
 * Wochenleiste und Ambient-Auswahl. Reine Funktionen, damit die Anzeige
 * testbar bleibt.
 */
import { buildTaskViews, type TaskView } from "./haushalt/board";
import type { ScoreBoard } from "./haushalt/scores";
import type { Snapshot } from "./types";

export interface TvTask {
  id: string;
  title: string;
  areaName: string;
  done: boolean;
  overdue: boolean;
  points: number;
}

export interface TvColumn {
  personId: string;
  name: string;
  /** Figur als Seed, solange keine existiert bleibt die Initiale. */
  avatarSeed?: string | null;
  /** Gewählte echte 3D-Teile – dieselben Werte wie im Editor. */
  bodyStyle?: string | null;
  hairStyle?: string | null;
  beardStyle?: string | null;
  browsStyle?: string | null;
  tasks: TvTask[];
  openCount: number;
  doneCount: number;
}

export interface TvGuest {
  personId: string;
  name: string;
  avatarSeed?: string | null;
  bodyStyle?: string | null;
  hairStyle?: string | null;
  beardStyle?: string | null;
  browsStyle?: string | null;
  photo?: string | null;
}

export interface TvWeekItem {
  id: string;
  title: string;
  ownerName: string;
  overdue: boolean;
  points: number;
}

export interface TvAmbientTask {
  id: string;
  title: string;
  areaName: string;
  reason: string;
  overdue: boolean;
}

export interface TvView {
  columns: TvColumn[];
  pool: TvTask[];
  poolOpenCount: number;
  poolTotal: number;
  team: { done: number; total: number; open: number };
  weekItems: TvWeekItem[];
  points: { personId: string; name: string; week: number; total: number }[];
  ambientTasks: TvAmbientTask[];
}

/** Gäste als Figuren: aktiv, nicht abgelaufen, ohne Punkte und Rang. */
export function buildTvGuests(snapshot: Snapshot, now: number = Date.now()): TvGuest[] {
  return snapshot.people
    .filter(
      (person) =>
        person.active &&
        person.role === "GUEST" &&
        (person.expiresAt == null || person.expiresAt > now),
    )
    .map((person) => ({
      personId: person.id,
      name: person.name,
      avatarSeed: person.avatarSeed ?? null,
      bodyStyle: person.bodyStyle ?? null,
      hairStyle: person.hairStyle ?? null,
      beardStyle: person.beardStyle ?? null,
      browsStyle: person.browsStyle ?? null,
      photo: person.photo ?? null,
    }));
}

/** Obergrenzen für die ruhige TV-Anzeige. */
export const TV_LIMITS = {
  weekItems: 2,
  ambientTasks: 5,
  poolVisible: 6,
} as const;

function toTvTask(task: TaskView): TvTask {
  return {
    id: task.id,
    title: task.title,
    areaName: task.areaName,
    done: task.completedInPeriod,
    overdue: task.overdue,
    points: task.points,
  };
}

/** Offene zuerst, dann überfällig, dann nach Punkten – stabile Reihenfolge. */
function byUrgency(a: TaskView, b: TaskView): number {
  const aOpen = a.completedInPeriod ? 0 : 1;
  const bOpen = b.completedInPeriod ? 0 : 1;
  if (aOpen !== bOpen) return bOpen - aOpen;
  if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
  if (a.points !== b.points) return b.points - a.points;
  return a.title.localeCompare(b.title, "de");
}

export function buildTvView(snapshot: Snapshot, scores: ScoreBoard): TvView {
  const tasks = buildTaskViews(snapshot);
  // Gäste bekommen keine Spalte und keinen Ranglistenplatz. Wer nicht in der
  // Rotation steht (Biggi, Gregor: Familie ohne Aufgaben), bleibt ebenfalls
  // draußen – so stehen am TV nur die drei Haushalts-Personen.
  const people = snapshot.people.filter(
    (person) =>
      person.active &&
      person.role !== "GUEST" &&
      person.role !== "TV" &&
      person.rotationOrder !== null &&
      person.rotationOrder !== undefined,
  );

  // Heute relevant: Pflichtaufgaben (nicht privat), fällig oder heute erledigt.
  const today = tasks.filter(
    (task) => !task.voluntary && (task.due || task.completedInPeriod),
  );

  const columns: TvColumn[] = people.map((person) => {
    const personTasks = today
      .filter((task) => task.assigneeId === person.id)
      .sort(byUrgency)
      .map(toTvTask);
    const doneCount = personTasks.filter((task) => task.done).length;
    return {
      personId: person.id,
      name: person.name,
      avatarSeed: person.avatarSeed ?? null,
      bodyStyle: person.bodyStyle ?? null,
      hairStyle: person.hairStyle ?? null,
      beardStyle: person.beardStyle ?? null,
      browsStyle: person.browsStyle ?? null,
      tasks: personTasks,
      openCount: personTasks.length - doneCount,
      doneCount,
    };
  });

  const pool = today
    .filter((task) => task.scope === "SHARED" && !task.assigneeId)
    .sort(byUrgency)
    .map(toTvTask);

  const teamDone = today.filter((task) => task.completedInPeriod).length;

  const weekItems = tasks
    .filter(
      (task) =>
        task.scope === "SHARED" && task.due && !task.completedInPeriod && task.points > 0,
    )
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      if (a.points !== b.points) return b.points - a.points;
      return a.title.localeCompare(b.title, "de");
    })
    .slice(0, TV_LIMITS.weekItems)
    .map((task) => ({
      id: task.id,
      title: task.title,
      ownerName: task.assigneeName ?? "Gemeinsam",
      overdue: task.overdue,
      points: task.points,
    }));

  const ambientTasks = tasks
    .filter(
      (task) => !task.voluntary && task.scope === "SHARED" && task.due && !task.completedInPeriod,
    )
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      if (a.points !== b.points) return b.points - a.points;
      return a.title.localeCompare(b.title, "de");
    })
    .slice(0, TV_LIMITS.ambientTasks)
    .map((task) => ({
      id: task.id,
      title: task.title,
      areaName: task.areaName,
      reason: task.statusReason,
      overdue: task.overdue,
    }));

  return {
    columns,
    pool,
    poolOpenCount: pool.filter((task) => !task.done).length,
    poolTotal: pool.length,
    team: { done: teamDone, total: today.length, open: today.length - teamDone },
    weekItems,
    points: scores.rows
      .filter((row) => people.some((person) => person.id === row.personId))
      .map((row) => ({
      personId: row.personId,
      name: row.name,
      week: row.week,
      total: row.total,
    })),
    ambientTasks,
  };
}
