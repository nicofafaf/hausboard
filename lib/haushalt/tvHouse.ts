/**
 * TV-Aufbereitung des Hauses: feste Stockwerk-Reihenfolge, Raumstatus als
 * Fläche, private Bereiche ohne Zahlen. Reine Funktion auf einem Snapshot.
 */
import { buildTaskViews, type TaskView } from "./board";
import { floorDef, ROOM_SHORT, type FloorDef } from "./house";
import type { AreaRecord, Snapshot } from "../types";

export type TvTone = "open" | "done" | "overdue" | "private";

/** Feste Reihenfolge am Fernseher: oberste Etage zuerst, unten zuletzt. */
export const TV_FLOOR_ORDER = ["3", "2", "1", "0"] as const;

export interface TvRoom {
  areaId: string;
  name: string;
  short: string;
  col: number;
  row: number;
  w: number;
  h: number;
  tone: TvTone;
  /** null bei privaten Bereichen: am TV keine fremden Zahlen. */
  openCount: number | null;
  doneCount: number | null;
  taskCount: number | null;
  private: boolean;
  /** Eine Kachel: Beschriftung nur, wenn sie groß genug dargestellt wird. */
  compact: boolean;
}

export interface TvFloor {
  floor: string;
  label: string;
  short: string;
  rooms: TvRoom[];
  openCount: number;
  doneCount: number;
  taskCount: number;
}

export interface TvHouse {
  floors: TvFloor[];
  openCount: number;
  doneCount: number;
  taskCount: number;
  privateRooms: number;
}

function toneFor(
  isPrivate: boolean,
  open: TaskView[],
  done: TaskView[],
  overdue: TaskView[],
): TvTone {
  if (isPrivate) return "private";
  if (overdue.length > 0) return "overdue";
  if (open.length === 0 && done.length > 0) return "done";
  return "open";
}

/** Shared-Pflichtaufgaben eines Bereichs: privat zählt am TV nicht mit. */
function sharedTasksFor(tasks: TaskView[], area: AreaRecord): TaskView[] {
  if (area.type === "PRIVATE") return [];
  return tasks.filter((task) => task.areaId === area.id && task.scope === "SHARED" && !task.voluntary);
}

export function buildTvHouse(snapshot: Snapshot): TvHouse {
  const tasks = buildTaskViews(snapshot);
  const areaById = new Map(snapshot.areas.map((area) => [area.id, area]));

  const floors: TvFloor[] = TV_FLOOR_ORDER.map((floorId) => {
    const def: FloorDef = floorDef(floorId);
    const rooms: TvRoom[] = [];

    for (const slot of def.rooms) {
      const area = areaById.get(slot.areaId);
      if (!area) continue;
      // Private Bereiche stehen als neutrale Kachel im Grundriss – ohne
      // Zahlen und ohne Aufgaben, damit fremde Privatsphäre geschützt bleibt.
      const isPrivate = area.type === "PRIVATE";
      const scoped = isPrivate ? [] : sharedTasksFor(tasks, area);
      const open = scoped.filter((task) => task.due && !task.completedInPeriod);
      const done = scoped.filter((task) => task.completedInPeriod);
      const overdue = open.filter((task) => task.overdue);

      rooms.push({
        areaId: area.id,
        name: area.name,
        short: ROOM_SHORT[area.id] ?? area.name,
        col: slot.col,
        row: slot.row,
        w: slot.w,
        h: slot.h,
        tone: toneFor(isPrivate, open, done, overdue),
        openCount: isPrivate ? null : open.length,
        doneCount: isPrivate ? null : done.length,
        taskCount: isPrivate ? null : scoped.length,
        private: isPrivate,
        compact: slot.w * slot.h === 1,
      });
    }

    return {
      floor: def.floor,
      label: def.label,
      short: def.short,
      rooms,
      openCount: rooms.reduce((sum, room) => sum + (room.openCount ?? 0), 0),
      doneCount: rooms.reduce((sum, room) => sum + (room.doneCount ?? 0), 0),
      taskCount: rooms.reduce((sum, room) => sum + (room.taskCount ?? 0), 0),
    };
  });

  // Etagen ohne sichtbare Räume (nur fremde Privatbereiche) fallen ganz weg.
  const visibleFloors = floors.filter((floor) => floor.rooms.length > 0);

  return {
    floors: visibleFloors,
    openCount: visibleFloors.reduce((sum, floor) => sum + floor.openCount, 0),
    doneCount: visibleFloors.reduce((sum, floor) => sum + floor.doneCount, 0),
    taskCount: visibleFloors.reduce((sum, floor) => sum + floor.taskCount, 0),
    privateRooms: visibleFloors.reduce(
      (sum, floor) => sum + floor.rooms.filter((room) => room.private).length,
      0,
    ),
  };
}

/** Stockwerk für die Anzeige: `stock` gewinnt, sonst das erste in fester Folge. */
export function pickTvFloor(house: TvHouse, stock?: string | null): TvFloor {
  const found = stock ? house.floors.find((floor) => floor.floor === stock) : undefined;
  return found ?? house.floors[0];
}

export function floorPosition(house: TvHouse, floor: TvFloor): number {
  return Math.max(
    0,
    house.floors.findIndex((entry) => entry.floor === floor.floor),
  );
}
