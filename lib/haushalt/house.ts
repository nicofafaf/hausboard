/**
 * Schematisches Haus: Platzierung der Bereiche je Stockwerk, isometrische
 * Projektion und Raum-Aggregation. Die Geometrie ist bewusst schematisch
 * (keine Maße, kein Grundriss), die Aufgaben kommen aus dem echten Snapshot.
 */
import { buildTaskViews, floorLabel, type TaskView } from "./board";
import type { AreaRecord, Snapshot } from "../types";
import { residents } from "./residents";

/** Isometrie: Kachelbreite/-höhe, Baukörperhöhe und Rand der Zeichenfläche. */
export const ISO = {
  tileW: 100,
  tileH: 52,
  boxH: 46,
  pad: 34,
} as const;

export type Archetype =
  | "kueche"
  | "wohnen"
  | "schlafen"
  | "bad"
  | "flur"
  | "nebenraum"
  | "aussen";

export const ARCHETYPE_LABEL: Record<Archetype, string> = {
  kueche: "Küche",
  wohnen: "Wohnen",
  schlafen: "Schlafen",
  bad: "Bad",
  flur: "Flur & Treppe",
  nebenraum: "Nebenraum",
  aussen: "Außen",
};

/** 16 Bereiche → 7 Szenen-Archetypen (bewusst wenige, konsistente Szenen). */
export const AREA_ARCHETYPE: Record<string, Archetype> = {
  kueche: "kueche",
  wohnzimmer: "wohnen",
  flur: "flur",
  treppenhaus: "flur",
  gaeste_wc_eg: "bad",
  gaeste_wc_ug: "bad",
  gaestezimmer: "schlafen",
  schlafzimmer_sn: "schlafen",
  bad_sn: "bad",
  bad_ug: "bad",
  waschkueche: "nebenraum",
  hobbyraum: "nebenraum",
  zimmer_lukas: "schlafen",
  bad_lukas: "bad",
  ankleideraum_lukas: "nebenraum",
  garten: "aussen",
};

/** Kurzname auf dem Grundriss (Platz auf der Kachel). */
export const ROOM_SHORT: Record<string, string> = {
  kueche: "Küche",
  wohnzimmer: "Wohnen",
  flur: "Flur",
  treppenhaus: "Treppe",
  gaeste_wc_eg: "WC EG",
  gaeste_wc_ug: "WC UG",
  gaestezimmer: "Gäste",
  schlafzimmer_sn: "Schlafen",
  bad_sn: "Bad S&N",
  bad_ug: "Bad UG",
  waschkueche: "Wäsche",
  hobbyraum: "Hobby",
  zimmer_lukas: "Lukas",
  bad_lukas: "Bad Lukas",
  ankleideraum_lukas: "Ankleide",
  garten: "Garten",
};

export interface RoomSlot {
  areaId: string;
  col: number;
  row: number;
  w: number;
  h: number;
}

export interface FloorDef {
  floor: string;
  label: string;
  short: string;
  rooms: RoomSlot[];
}

/**
 * Schematischer Grundriss: pro Stockwerk ein Raster, Räume als Rechtecke.
 * Die Positionen sind gestalterisch gesetzt, nicht gemessen.
 */
/**
 * Vier Etagen, von oben (3) nach unten (0). Die Positionen sind gestalterisch
 * gesetzt, nicht gemessen.
 */
export const HOUSE_FLOORS: FloorDef[] = [
  {
    floor: "3",
    label: "Oberste Etage",
    short: "3",
    rooms: [
      { areaId: "zimmer_lukas", col: 0, row: 0, w: 2, h: 2 },
      { areaId: "ankleideraum_lukas", col: 2, row: 0, w: 1, h: 1 },
      { areaId: "bad_lukas", col: 2, row: 1, w: 1, h: 1 },
    ],
  },
  {
    floor: "2",
    label: "Zweite Etage",
    short: "2",
    rooms: [
      { areaId: "schlafzimmer_sn", col: 0, row: 0, w: 2, h: 2 },
      { areaId: "bad_sn", col: 2, row: 0, w: 1, h: 1 },
      { areaId: "gaestezimmer", col: 2, row: 1, w: 1, h: 1 },
    ],
  },
  {
    floor: "1",
    label: "Erste Etage",
    short: "1",
    rooms: [
      { areaId: "wohnzimmer", col: 0, row: 0, w: 2, h: 2 },
      { areaId: "kueche", col: 2, row: 0, w: 2, h: 1 },
      { areaId: "flur", col: 2, row: 1, w: 1, h: 1 },
      { areaId: "treppenhaus", col: 3, row: 1, w: 1, h: 1 },
      { areaId: "gaeste_wc_eg", col: 0, row: 2, w: 1, h: 1 },
      { areaId: "garten", col: 1, row: 2, w: 3, h: 1 },
    ],
  },
  {
    floor: "0",
    label: "Unterste Etage",
    short: "0",
    rooms: [
      { areaId: "hobbyraum", col: 0, row: 0, w: 2, h: 2 },
      { areaId: "waschkueche", col: 2, row: 0, w: 1, h: 1 },
      { areaId: "bad_ug", col: 3, row: 0, w: 1, h: 1 },
      { areaId: "gaeste_wc_ug", col: 2, row: 1, w: 1, h: 1 },
    ],
  },
];

export function floorDef(floor: string): FloorDef {
  return HOUSE_FLOORS.find((entry) => entry.floor === floor) ?? HOUSE_FLOORS[0];
}

export function isKnownFloor(floor: string): boolean {
  return HOUSE_FLOORS.some((entry) => entry.floor === floor);
}

export interface Point {
  x: number;
  y: number;
}

/** Isometrische Projektion einer Rasterzelle in SVG-Koordinaten. */
export function project(col: number, row: number): Point {
  return {
    x: (col - row) * (ISO.tileW / 2),
    y: (col + row) * (ISO.tileH / 2),
  };
}

export interface RoomShape {
  /** Deckfläche als SVG-Polygon ("x,y x,y …"). */
  top: string;
  /** Süd-West-Fläche (vorne links). */
  left: string;
  /** Süd-Ost-Fläche (vorne rechts). */
  right: string;
  /** Ankerpunkt für Beschriftung. */
  label: Point;
  width: number;
}

const shift = (point: Point, dy: number): Point => ({ x: point.x, y: point.y + dy });
const polygon = (points: Point[]): string =>
  points.map((point) => `${point.x},${point.y}`).join(" ");

export function roomShape(slot: RoomSlot): RoomShape {
  // Kleine Fuge zwischen den Räumen: so bleibt jeder Baukörper als eigener
  // Block lesbar, statt zu einer großen Platte zu verschmelzen.
  const inset = 0.07;
  const col = slot.col + inset;
  const row = slot.row + inset;
  const w = slot.w - inset * 2;
  const h = slot.h - inset * 2;

  const a = project(col, row);
  const b = project(col + w, row);
  const c = project(col + w, row + h);
  const d = project(col, row + h);
  const up = (point: Point) => shift(point, -ISO.boxH);

  return {
    top: polygon([up(a), up(b), up(c), up(d)]),
    right: polygon([up(b), up(c), c, b]),
    left: polygon([up(c), up(d), d, c]),
    label: shift(project(slot.col + slot.w / 2, slot.row + slot.h / 2), -ISO.boxH / 2),
    width: slot.w * ISO.tileW,
  };
}

export interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Zeichenfläche einer Auswahl von Räumen inklusive Sicherheitsrand. */
export function boundsForRooms(slots: RoomSlot[], pad: number = ISO.pad): Bounds {
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const slot of slots) {
    const corners = [
      project(slot.col, slot.row),
      project(slot.col + slot.w, slot.row),
      project(slot.col + slot.w, slot.row + slot.h),
      project(slot.col, slot.row + slot.h),
    ];
    for (const corner of corners) {
      minX = Math.min(minX, corner.x);
      maxX = Math.max(maxX, corner.x);
      minY = Math.min(minY, corner.y - ISO.boxH);
      maxY = Math.max(maxY, corner.y);
    }
  }

  return {
    x: minX - pad,
    y: minY - pad,
    width: maxX - minX + pad * 2,
    height: maxY - minY + pad * 2,
  };
}

/** Zeichenfläche eines ganzen Stockwerks. */
export function floorBounds(def: FloorDef, pad: number = ISO.pad): Bounds {
  return boundsForRooms(def.rooms, pad);
}

export type RoomTone = "open" | "done" | "overdue" | "private";

export interface HouseRoom {
  areaId: string;
  name: string;
  short: string;
  floor: string;
  archetype: Archetype;
  col: number;
  row: number;
  w: number;
  h: number;
  /** Aufgaben im Bereich, die dieser Betrachter sehen darf. */
  taskCount: number;
  openCount: number;
  doneCount: number;
  overdueCount: number;
  pointsOpen: number;
  lastCompletedOn: string | null;
  /** false bei privaten Bereichen, die dem Betrachter nicht gehören. */
  tasksVisible: boolean;
  owners: string[];
  /** Personen mit einer Aufgabe in diesem Raum – für den Farbpunkt. */
  personIds: string[];
  tone: RoomTone;
}

export interface HouseFloorView {
  floor: string;
  label: string;
  short: string;
  rooms: HouseRoom[];
  openCount: number;
  taskCount: number;
  pointsOpen: number;
}

export interface HouseView {
  floors: HouseFloorView[];
  roomCount: number;
  openCount: number;
  taskCount: number;
  pointsOpen: number;
}

function toneFor(
  tasksVisible: boolean,
  open: number,
  done: number,
  overdue: number,
): RoomTone {
  if (!tasksVisible) return "private";
  if (overdue > 0) return "overdue";
  if (open === 0 && done > 0) return "done";
  return "open";
}

function aggregateArea(
  area: AreaRecord,
  tasks: TaskView[],
  viewerId: string,
  ownerNames: string[],
): HouseRoom {
  const tasksVisible = area.type === "SHARED" || area.ownerIds.includes(viewerId);
  const scoped = tasksVisible
    ? tasks.filter((task) => task.scope === "SHARED" || task.ownerIds.includes(viewerId))
    : [];

  const open = scoped.filter((task) => task.due && !task.completedInPeriod);
  const done = scoped.filter((task) => task.completedInPeriod);
  const overdue = open.filter((task) => task.overdue);
  const lastCompletedOn = scoped.reduce<string | null>(
    (latest, task) =>
      task.lastCompletedOn && (!latest || task.lastCompletedOn > latest)
        ? task.lastCompletedOn
        : latest,
    null,
  );

  return {
    areaId: area.id,
    name: area.name,
    short: ROOM_SHORT[area.id] ?? area.name,
    floor: area.floor,
    archetype: AREA_ARCHETYPE[area.id] ?? "nebenraum",
    col: 0,
    row: 0,
    w: 1,
    h: 1,
    taskCount: scoped.length,
    openCount: open.length,
    doneCount: done.length,
    overdueCount: overdue.length,
    pointsOpen: open.reduce((sum, task) => sum + task.points, 0),
    lastCompletedOn,
    tasksVisible,
    owners: ownerNames,
    personIds: [...new Set(scoped.map((task) => task.assigneeId).filter((id): id is string => Boolean(id)))],
    tone: toneFor(tasksVisible, open.length, done.length, overdue.length),
  };
}

/**
 * Haus-Ansicht: alle Bereiche des Katalogs, aggregiert nach Raum.
 * Private Bereiche bleiben sichtbar (es ist das eigene Haus), ihre Aufgaben
 * und Zahlen aber nur für die zugeordneten Personen.
 */
export function buildHouseView(snapshot: Snapshot, viewerId: string): HouseView {
  const tasks = buildTaskViews(snapshot);
  const tasksByArea = new Map<string, TaskView[]>();
  for (const task of tasks) {
    const list = tasksByArea.get(task.areaId) ?? [];
    list.push(task);
    tasksByArea.set(task.areaId, list);
  }

  const areaById = new Map(snapshot.areas.map((area) => [area.id, area]));
  // Nur Bewohner haben Namen im Haushalt – Gäste tauchen auch bei Besitzern nicht auf.
  const personById = new Map(residents(snapshot.people).map((person) => [person.id, person]));

  const floors: HouseFloorView[] = HOUSE_FLOORS.map((def) => {
    const rooms: HouseRoom[] = [];
    for (const slot of def.rooms) {
      const area = areaById.get(slot.areaId);
      if (!area) continue;
      // Alle Räume stehen im Haus. Private Bereiche zeigen ihre Aufgaben
      // und Zahlen nur den Besitzern; für alle anderen sind sie „privat“.
      const ownerNames = area.ownerIds.flatMap((id) => {
        const name = personById.get(id)?.name;
        return name ? [name] : [];
      });
      const room = aggregateArea(area, tasksByArea.get(area.id) ?? [], viewerId, ownerNames);
      rooms.push({ ...room, col: slot.col, row: slot.row, w: slot.w, h: slot.h });
    }

    return {
      floor: def.floor,
      label: def.label,
      short: def.short,
      rooms,
      openCount: rooms.reduce((sum, room) => sum + room.openCount, 0),
      taskCount: rooms.reduce((sum, room) => sum + room.taskCount, 0),
      pointsOpen: rooms.reduce((sum, room) => sum + room.pointsOpen, 0),
    };
  });

  return {
    floors,
    roomCount: floors.reduce((sum, floor) => sum + floor.rooms.length, 0),
    openCount: floors.reduce((sum, floor) => sum + floor.openCount, 0),
    taskCount: floors.reduce((sum, floor) => sum + floor.taskCount, 0),
    pointsOpen: floors.reduce((sum, floor) => sum + floor.pointsOpen, 0),
  };
}

export function findHouseRoom(view: HouseView, areaId: string): HouseRoom | null {
  for (const floor of view.floors) {
    const room = floor.rooms.find((entry) => entry.areaId === areaId);
    if (room) return room;
  }
  return null;
}

/** Aufgaben eines Bereichs, gefiltert nach Sichtbarkeit (für die Raumseite). */
export function tasksForArea(
  snapshot: Snapshot,
  areaId: string,
  viewerId: string,
): { area: AreaRecord; tasks: TaskView[]; tasksVisible: boolean } | null {
  const area = snapshot.areas.find((entry) => entry.id === areaId);
  if (!area) return null;

  const tasksVisible = area.type === "SHARED" || area.ownerIds.includes(viewerId);
  const tasks = tasksVisible
    ? buildTaskViews(snapshot).filter(
        (task) =>
          task.areaId === areaId &&
          (task.scope === "SHARED" || task.ownerIds.includes(viewerId)),
      )
    : [];

  return { area, tasks, tasksVisible };
}

export { floorLabel };
