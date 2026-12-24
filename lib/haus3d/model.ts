/**
 * Haus 3D: reine Zuordnung von Ebenen, Räumen und Geräten sowie die Abbildung
 * der echten Zustände aus dem Snapshot. Keine Geometrie, keine Datenbank –
 * damit die Logik ohne Browser und ohne WebGL prüfbar bleibt.
 *
 * Jeder Platzhalter hat eine feste Kennung (`room.<areaId>` bzw.
 * `dev.<id>`) und einen geplanten Quellpfad, unter dem später ein echtes
 * Foto oder GLB liegen kann (siehe docs/HAUS3D.md).
 */
import { addDays, endOfIsoWeek, startOfIsoWeek } from "../date";
import { buildTaskViews } from "../haushalt/board";
import {
  AREA_ARCHETYPE,
  buildHouseView,
  HOUSE_FLOORS,
  ROOM_SHORT,
} from "../haushalt/house";
import { assigneeForWeek } from "../haushalt/rotation";
import { settled } from "../haushalt/wahrheit";
import type { Snapshot, TaskRecord } from "../types";

/** Farben des Hauses: Grund, Messing, warmes Licht, Sekundärgrau. */
export const HAUS3D_PALETTE = {
  grund: "#0b0d10",
  messing: "#c9a227",
  licht: "#f2efe9",
  grau: "#9aa3ad",
} as const;

export interface Haus3dFloorDef {
  floor: string;
  /** Kurzname für Tasten und Überschriften: UG, EG, 1. OG, DG. */
  label: string;
  name: string;
  roomIds: string[];
}

/** Vier Ebenen in fester Folge, von unten nach oben. */
export const HAUS3D_FLOORS: Haus3dFloorDef[] = [
  { floor: "0", label: "UG", name: "Untergeschoss" },
  { floor: "1", label: "EG", name: "Erdgeschoss" },
  { floor: "2", label: "1. OG", name: "Erstes Obergeschoss" },
  { floor: "3", label: "DG", name: "Dachgeschoss" },
].map((entry) => ({
  ...entry,
  roomIds:
    HOUSE_FLOORS.find((def) => def.floor === entry.floor)?.rooms.map((room) => room.areaId) ?? [],
}));

export function floorLabelOf(floor: string): string {
  return HAUS3D_FLOORS.find((entry) => entry.floor === floor)?.label ?? floor;
}

export type DeviceType =
  | "spuelmaschine"
  | "waschmaschine"
  | "tv"
  | "herd"
  | "kuehlschrank"
  | "bad"
  | "terrasse";

export type DeviceKind = "rotation" | "tv" | "room";

export interface Haus3dDeviceDef {
  id: string;
  placeholderId: string;
  type: DeviceType;
  kind: DeviceKind;
  label: string;
  short: string;
  areaId: string;
  floor: string;
  /** Lage im Raum, 0..1 von links oben nach rechts unten. */
  u: number;
  v: number;
  sourcePath: string;
}

function device(
  id: string,
  type: DeviceType,
  kind: DeviceKind,
  label: string,
  short: string,
  areaId: string,
  floor: string,
  u: number,
  v: number,
): Haus3dDeviceDef {
  return {
    id,
    placeholderId: `dev.${id}`,
    type,
    kind,
    label,
    short,
    areaId,
    floor,
    u,
    v,
    sourcePath: `public/3d/haus/geraete/${id}.glb`,
  };
}

/**
 * Wichtige Geräte im Haus. Spülmaschine und Waschmaschine hängen an der
 * Wochenrotation, der TV am echten TV-Status, alle übrigen zeigen den Zustand
 * ihres Raums. Die drei Bäder stehen je auf ihrer Ebene.
 */
export const HAUS3D_DEVICES: Haus3dDeviceDef[] = [
  device("spuelmaschine", "spuelmaschine", "rotation", "Spülmaschine", "Spüler", "kueche", "1", 0.62, 0.78),
  device("herd", "herd", "room", "Herd", "Herd", "kueche", "1", 0.3, 0.74),
  device("kuehlschrank", "kuehlschrank", "room", "Kühlschrank", "Kühler", "kueche", "1", 0.9, 0.34),
  device("tv", "tv", "tv", "Fernseher", "TV", "wohnzimmer", "1", 0.64, 0.26),
  device("terrasse", "terrasse", "room", "Terrasse / Garten", "Terrasse", "garten", "1", 0.68, 0.56),
  device("waschmaschine", "waschmaschine", "rotation", "Waschmaschine", "Waschmaschine", "waschkueche", "0", 0.56, 0.56),
  device("bad_ug", "bad", "room", "Bad UG", "Bad", "bad_ug", "0", 0.5, 0.56),
  device("bad_sn", "bad", "room", "Bad Selina & Nico", "Bad", "bad_sn", "2", 0.5, 0.56),
  device("bad_lukas", "bad", "room", "Bad Lukas", "Bad", "bad_lukas", "3", 0.5, 0.56),
];

export type RotationStatus = {
  kind: "rotation";
  /** Diese Woche dran; null, wenn alle pausiert sind. */
  personId: string | null;
  personName: string | null;
  /** Nächste Woche dran (für die 3-Wochen-Rotation). */
  nextId: string | null;
  nextName: string | null;
};

export type TvStatus = {
  kind: "tv";
  /** Läuft der Fernseher gerade (frische TV-Sitzung)? */
  on: boolean;
};

export type RoomDeviceStatus = {
  kind: "room";
  tasksVisible: boolean;
  openCount: number | null;
  weekPoints: number | null;
  roomName: string;
};

export type DeviceStatus = RotationStatus | TvStatus | RoomDeviceStatus;

export interface Haus3dDevice extends Haus3dDeviceDef {
  status: DeviceStatus;
}

export interface Haus3dOpenTask {
  id: string;
  title: string;
  points: number;
  overdue: boolean;
}

export interface Haus3dRoom {
  placeholderId: string;
  areaId: string;
  name: string;
  short: string;
  floor: string;
  archetype: string;
  col: number;
  row: number;
  w: number;
  h: number;
  /** Privater Bereich (unabhängig davon, ob der Betrachter ihn sehen darf). */
  private: boolean;
  /** Darf dieser Betrachter Aufgaben und Zahlen sehen? */
  tasksVisible: boolean;
  /** null, wenn die Zahlen nicht sichtbar sind. */
  openCount: number | null;
  /** Runde 54: heute erledigte Aufgaben (sichtbar für diesen Betrachter). */
  doneToday: number;
  /** Runde 54: heute offen oder erledigt – nur dann läuft die Haushalts-Animation. */
  todayActive: boolean;
  openPoints: number | null;
  weekPoints: number | null;
  openTasks: Haus3dOpenTask[];
  tone: "open" | "done" | "overdue" | "private";
  sourcePath: string;
}

export interface Haus3dFloor {
  floor: string;
  label: string;
  name: string;
  rooms: Haus3dRoom[];
  devices: Haus3dDevice[];
  openCount: number;
  weekPoints: number;
}

export interface Haus3dView {
  floors: Haus3dFloor[];
  openCount: number;
  weekPoints: number;
  /** Wer diese Woche in der Rotation steht (für Kopfzeilen). */
  rotationName: string | null;
  tvOn: boolean;
}

export interface Haus3dOptions {
  /** Person, für die private Bereiche sichtbar sind; "" = nur Gemeinsames. */
  viewerId: string;
  tvOn: boolean;
}

function taskVisibleTo(task: TaskRecord, viewerId: string): boolean {
  return task.scope === "SHARED" || (viewerId !== "" && task.ownerIds.includes(viewerId));
}

/**
 * Zustand aus dem Snapshot bauen. Offene Aufgaben und offene Punkte kommen aus
 * `buildHouseView` (dieselbe Zählung wie /haus), die Wochenpunkte je Raum aus
 * den bestätigten Erledigungen der laufenden ISO-Woche (dieselbe Regel wie
 * die Wahrheit / die Personenpunkte). Nichts wird erfunden.
 */
export function buildHaus3dView(snapshot: Snapshot, options: Haus3dOptions): Haus3dView {
  const { viewerId, tvOn } = options;
  const house = buildHouseView(snapshot, viewerId);
  const tasks = buildTaskViews(snapshot);
  const areaById = new Map(snapshot.areas.map((area) => [area.id, area]));
  const taskById = new Map(snapshot.tasks.map((task) => [task.id, task]));
  const from = startOfIsoWeek(snapshot.dayKey);
  const to = endOfIsoWeek(snapshot.dayKey);

  // Wochenpunkte je Bereich: bestätigte Erledigungen dieser Woche.
  const weekPointsByArea = new Map<string, number>();
  for (const entry of snapshot.completions) {
    if (!settled(entry.status)) continue;
    if (entry.completedOn < from || entry.completedOn > to) continue;
    const sourceTask = taskById.get(entry.taskId);
    if (!sourceTask) continue;
    if (!taskVisibleTo(sourceTask, viewerId)) continue;
    weekPointsByArea.set(
      sourceTask.areaId,
      (weekPointsByArea.get(sourceTask.areaId) ?? 0) + entry.points,
    );
  }

  // Runde 54: heute erledigte Aufgaben je Bereich (bestätigt/übernommen).
  const doneTodayByArea = new Map<string, number>();
  for (const entry of snapshot.completions) {
    if (!settled(entry.status)) continue;
    if (entry.completedOn !== snapshot.dayKey) continue;
    const sourceTask = taskById.get(entry.taskId);
    if (!sourceTask) continue;
    if (!taskVisibleTo(sourceTask, viewerId)) continue;
    doneTodayByArea.set(sourceTask.areaId, (doneTodayByArea.get(sourceTask.areaId) ?? 0) + 1);
  }

  const thisWeek = assigneeForWeek(snapshot.dayKey, snapshot.people, snapshot.pauses);
  const nextWeek = assigneeForWeek(addDays(snapshot.dayKey, 7), snapshot.people, snapshot.pauses);

  const floors: Haus3dFloor[] = HAUS3D_FLOORS.map((def) => {
    const houseFloor = house.floors.find((entry) => entry.floor === def.floor);
    const slotDef = HOUSE_FLOORS.find((entry) => entry.floor === def.floor);
    const rooms: Haus3dRoom[] = [];

    for (const slot of slotDef?.rooms ?? []) {
      const area = areaById.get(slot.areaId);
      if (!area) continue;
      const aggregate = houseFloor?.rooms.find((room) => room.areaId === area.id);
      const tasksVisible = aggregate?.tasksVisible ?? false;
      const roomOpen = tasksVisible
        ? tasks
            .filter(
              (task) =>
                task.areaId === area.id &&
                task.due &&
                !task.completedInPeriod &&
                (task.scope === "SHARED" || (viewerId !== "" && task.ownerIds.includes(viewerId))),
            )
            .map((task) => ({
              id: task.id,
              title: task.title,
              points: task.points,
              overdue: task.overdue,
            }))
        : [];

      rooms.push({
        placeholderId: `room.${area.id}`,
        areaId: area.id,
        name: area.name,
        short: aggregate?.short ?? area.name,
        floor: def.floor,
        archetype: aggregate?.archetype ?? "nebenraum",
        col: slot.col,
        row: slot.row,
        w: slot.w,
        h: slot.h,
        private: area.type === "PRIVATE",
        tasksVisible,
        openCount: tasksVisible ? (aggregate?.openCount ?? roomOpen.length) : null,
        doneToday: tasksVisible ? (doneTodayByArea.get(area.id) ?? 0) : 0,
        todayActive: tasksVisible
          ? (aggregate?.openCount ?? roomOpen.length) > 0 || (doneTodayByArea.get(area.id) ?? 0) > 0
          : false,
        openPoints: tasksVisible ? (aggregate?.pointsOpen ?? 0) : null,
        weekPoints: tasksVisible ? (weekPointsByArea.get(area.id) ?? 0) : null,
        openTasks: roomOpen,
        tone: aggregate?.tone ?? "private",
        sourcePath: `public/3d/haus/raeume/${area.id}.glb`,
      });
    }

    const roomByArea = new Map(rooms.map((room) => [room.areaId, room] as const));
    const devices: Haus3dDevice[] = HAUS3D_DEVICES.filter((entry) => entry.floor === def.floor).map(
      (entry) => {
        let status: DeviceStatus;
        if (entry.kind === "rotation") {
          status = {
            kind: "rotation",
            personId: thisWeek?.id ?? null,
            personName: thisWeek?.name ?? null,
            nextId: nextWeek?.id ?? null,
            nextName: nextWeek?.name ?? null,
          };
        } else if (entry.kind === "tv") {
          status = { kind: "tv", on: tvOn };
        } else {
          const room = roomByArea.get(entry.areaId);
          status = {
            kind: "room",
            tasksVisible: room?.tasksVisible ?? false,
            openCount: room?.openCount ?? null,
            weekPoints: room?.weekPoints ?? null,
            roomName: room?.name ?? entry.areaId,
          };
        }
        return { ...entry, status };
      },
    );

    return {
      floor: def.floor,
      label: def.label,
      name: def.name,
      rooms,
      devices,
      openCount: rooms.reduce((sum, room) => sum + (room.openCount ?? 0), 0),
      weekPoints: rooms.reduce((sum, room) => sum + (room.weekPoints ?? 0), 0),
    };
  });

  return {
    floors,
    openCount: floors.reduce((sum, floor) => sum + floor.openCount, 0),
    weekPoints: floors.reduce((sum, floor) => sum + floor.weekPoints, 0),
    rotationName: thisWeek?.name ?? null,
    tvOn,
  };
}

/** Aufgabentitel, der nur den Raumnamen wiederholt, nicht doppelt anzeigen. */
export function visibleRoomTasks(
  room: Pick<Haus3dRoom, "name" | "short" | "openTasks">,
): Haus3dOpenTask[] {
  const names = new Set([room.name, room.short].map((value) => value.trim().toLowerCase()));
  return room.openTasks.filter((task) => !names.has(task.title.trim().toLowerCase()));
}

/** Ein Satz Zustand für eine Gerätezeile. */
export function deviceStatusLine(device: Pick<Haus3dDevice, "status">): string {
  const status = device.status;
  if (status.kind === "tv") return status.on ? "läuft" : "aus";
  if (status.kind === "rotation") {
    const now = status.personName ?? "niemand";
    const next = status.nextName ?? "niemand";
    return `Diese Woche ${now} · nächste Woche ${next}`;
  }
  if (!status.tasksVisible) return "privat";
  return `${status.openCount ?? 0} offen · ${status.weekPoints ?? 0} Punkte diese Woche`;
}

export function roomMetaLine(room: Pick<Haus3dRoom, "tasksVisible" | "openCount" | "weekPoints">): string {
  if (!room.tasksVisible) return "privat";
  const open = room.openCount ?? 0;
  return `${open} ${open === 1 ? "Aufgabe" : "Aufgaben"} offen · ${room.weekPoints ?? 0} Punkte diese Woche`;
}

/** Kurze Zeile für die TV-Liste bei 1280 px, damit nichts abgeschnitten wird. */
export function roomMetaShort(room: Pick<Haus3dRoom, "tasksVisible" | "openCount">): string {
  if (!room.tasksVisible) return "privat";
  return `${room.openCount ?? 0} offen`;
}

/** Kurze Gerätezeile für die TV-Liste bei 1280 px. */
export function deviceStatusShort(device: Pick<Haus3dDevice, "status">): string {
  const status = device.status;
  if (status.kind === "tv") return status.on ? "läuft" : "aus";
  if (status.kind === "rotation") {
    return `${status.personName ?? "niemand"} → ${status.nextName ?? "niemand"}`;
  }
  if (!status.tasksVisible) return "privat";
  return `${status.openCount ?? 0} offen`;
}

export interface PlaceholderAsset {
  kennung: string;
  raum: string;
  typ: string;
  quellpfad: string;
}

/**
 * Tabelle aller Platzhalter für die Doku: Kennung, Raum, Typ, Quellpfad.
 * Die Dateien liegen noch nicht im Repo; der Code zeichnet sie selbst.
 */
export function placeholderAssets(): PlaceholderAsset[] {
  const roomNames: PlaceholderAsset[] = [];
  for (const def of HAUS3D_FLOORS) {
    const slotDef = HOUSE_FLOORS.find((entry) => entry.floor === def.floor);
    for (const slot of slotDef?.rooms ?? []) {
      roomNames.push({
        kennung: `room.${slot.areaId}`,
        raum: `${def.label} · ${ROOM_SHORT[slot.areaId] ?? slot.areaId}`,
        typ: `Raum (${AREA_ARCHETYPE[slot.areaId] ?? "nebenraum"})`,
        quellpfad: `public/3d/haus/raeume/${slot.areaId}.glb`,
      });
    }
  }
  const devices: PlaceholderAsset[] = HAUS3D_DEVICES.map((entry) => ({
    kennung: entry.placeholderId,
    raum: `${floorLabelOf(entry.floor)} · ${entry.areaId}`,
    typ: `Gerät (${entry.type})`,
    quellpfad: entry.sourcePath,
  }));
  return [...roomNames, ...devices];
}
