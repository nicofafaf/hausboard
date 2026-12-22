/**
 * „Dein Tag“ (/tag): reine Auswahl aus Snapshot, Rotation, Müllkarte und
 * Talerstand. Eine Bildschirmhöhe, keine Erklärtexte – hier wird nur
 * entschieden, was oben steht und was als Nächstes dran ist.
 */
import { todayKey, weekdayIndex, weekKeyOf, type DayKey } from "../date";
import { buildTaskViews, type TaskView } from "../haushalt/board";
import { deviceRotationForWeek, type DeviceRotationWeek } from "../haushalt/deviceRotation";
import { residents } from "../haushalt/residents";
import { buildWahrheit } from "../haushalt/wahrheit";
import { muellHintText, type MuellKarteView } from "../muell/karte";
import type { Snapshot } from "../types";

export function isSonntag(dayKey: DayKey): boolean {
  return weekdayIndex(dayKey) === 6;
}

export function firstNameOf(name: string): string {
  const clean = name.trim();
  if (!clean) return name;
  return clean.split(/\s+/)[0] ?? clean;
}

/** Geräte-Dienst dieser Woche: beide Geräte, ein Gerät oder „frei“. */
export function deviceDutyFor(rotation: DeviceRotationWeek, personId: string): string {
  const duties = rotation.entries
    .filter((entry) => entry.personId === personId)
    .map((entry) => entry.dutyName);
  return duties.length > 0 ? duties.join(" + ") : "frei";
}

export interface DeinTagTask {
  id: string;
  title: string;
  points: number;
  areaName: string;
  overdue: boolean;
  occurrenceKey: string;
}

function toTask(task: TaskView): DeinTagTask {
  return {
    id: task.id,
    title: task.title,
    points: task.points,
    areaName: task.areaName,
    overdue: task.overdue,
    occurrenceKey: task.completedOccurrenceKey ?? task.occurrenceKey,
  };
}

/**
 * Offene eigene Aufgaben in der Reihenfolge, in der sie dran sind:
 * überfällig zuerst, dann jetzt fällig, dann der Rest – danach Punkte, dann Titel.
 */
function openOwnTasks(own: readonly TaskView[]): TaskView[] {
  return own
    .filter((task) => task.status === "open" && !task.completedInPeriod)
    .sort((a, b) => {
      const rank = (task: TaskView) => (task.overdue ? 0 : task.due ? 1 : 2);
      const rankDiff = rank(a) - rank(b);
      if (rankDiff !== 0) return rankDiff;
      if (a.due !== b.due) return a.due ? -1 : 1;
      if (a.points !== b.points) return b.points - a.points;
      return a.title.localeCompare(b.title, "de");
    });
}

export interface DeinTagView {
  firstName: string;
  weekKey: string;
  weekPoints: number;
  talerBalance: number;
  duty: string;
  /** Heute fällige eigene Aufgaben (auch überfällig), antippbar. */
  today: DeinTagTask[];
  /** Heute erledigte eigene Aufgaben, klar abgesetzt. */
  doneToday: DeinTagTask[];
  /** Die nächste offene eigene Aufgabe (überfällig zuerst). */
  next: DeinTagTask | null;
  muellHint: string;
  muell: MuellKarteView;
  sunday: boolean;
}

export function buildDeinTagView(input: {
  snapshot: Snapshot;
  viewer: { personId: string; name: string };
  dayKey?: DayKey;
  drawAssignees?: Record<string, string>;
  talerBalance: number;
  muell: MuellKarteView;
  rotation?: DeviceRotationWeek;
}): DeinTagView {
  const dayKey = input.dayKey ?? input.snapshot.dayKey ?? todayKey();
  const viewerId = input.viewer.personId;
  const tasks = buildTaskViews(input.snapshot, input.drawAssignees);
  const own = tasks.filter((task) =>
    task.scope === "PRIVATE" ? task.ownerIds.includes(viewerId) : task.assigneeId === viewerId,
  );
  const open = openOwnTasks(own);
  const today = open.filter((task) => task.due);
  const doneToday = own
    .filter(
      (task) =>
        task.completedInPeriod && task.lastCompletedOn === dayKey && !open.some((o) => o.id === task.id),
    )
    .sort((a, b) => a.title.localeCompare(b.title, "de"));
  const wahrheit = buildWahrheit({
    people: residents(input.snapshot.people),
    completions: input.snapshot.completions,
    tasks,
    dayKey,
  });
  const weekPoints = wahrheit.people.find((person) => person.personId === viewerId)?.points ?? 0;
  const rotation = input.rotation ?? deviceRotationForWeek(dayKey);

  return {
    firstName: firstNameOf(input.viewer.name),
    weekKey: weekKeyOf(dayKey),
    weekPoints,
    talerBalance: Math.max(0, Math.round(input.talerBalance)),
    duty: deviceDutyFor(rotation, viewerId),
    today: today.map(toTask),
    doneToday: doneToday.map(toTask),
    next: open[0] ? toTask(open[0]) : null,
    muellHint: muellHintText(input.muell),
    muell: input.muell,
    sunday: isSonntag(dayKey),
  };
}
