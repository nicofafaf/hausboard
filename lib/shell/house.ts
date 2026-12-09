/**
 * Was der Bereich „Haushalt" zeigt: dieselben Aufgaben, die auch `/haus`
 * zählt – sichtbar nach Bereich und Person, nichts erfunden.
 */
import { buildTaskViews } from "../haushalt/board";
import { buildHouseView } from "../haushalt/house";
import type { Snapshot } from "../types";

export interface HouseTaskLine {
  id: string;
  title: string;
  areaName: string;
  floorLabel: string;
  assigneeName: string | null;
  points: number;
  /** In dieser Woche fällig. */
  due: boolean;
  overdue: boolean;
  done: boolean;
  dueOn: string | null;
}

export interface HouseWeekSummary {
  total: number;
  open: number;
  dueToday: number;
  openPoints: number;
  people: { name: string; open: number }[];
}

/**
 * Aufgaben dieser Woche aus den Bereichen, die `/haus` zeigt – gefiltert
 * genau wie dort: sichtbarer Bereich, gemeinsame Aufgabe oder eigene.
 */
export function houseWeekTasks(snapshot: Snapshot, viewerId: string): HouseTaskLine[] {
  const house = buildHouseView(snapshot, viewerId);
  const rooms = new Map(
    house.floors.flatMap((floor) => floor.rooms.map((room) => [room.areaId, room] as const)),
  );

  return buildTaskViews(snapshot)
    .filter((task) => {
      const room = rooms.get(task.areaId);
      if (!room || !room.tasksVisible) return false;
      return task.scope === "SHARED" || task.ownerIds.includes(viewerId);
    })
    .map((task) => ({
      id: task.id,
      title: task.title,
      areaName: task.areaName,
      floorLabel: task.floorLabel,
      assigneeName: task.assigneeName,
      points: task.points,
      due: task.due,
      overdue: task.overdue,
      done: task.completedInPeriod,
      dueOn: task.dueOn ?? null,
    }));
}

export function summarizeHouseTasks(tasks: HouseTaskLine[], dayKey: string): HouseWeekSummary {
  const open = tasks.filter((task) => !task.done && (task.due || task.overdue));
  const byPerson = new Map<string, number>();
  for (const task of open) {
    const name = task.assigneeName ?? "Gemeinsam";
    byPerson.set(name, (byPerson.get(name) ?? 0) + 1);
  }

  return {
    total: tasks.length,
    open: open.length,
    dueToday: open.filter((task) => task.dueOn === dayKey).length,
    openPoints: open.reduce((sum, task) => sum + task.points, 0),
    people: [...byPerson.entries()]
      .map(([name, count]) => ({ name, open: count }))
      .sort((left, right) => right.open - left.open || left.name.localeCompare(right.name)),
  };
}
