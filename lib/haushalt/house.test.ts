import { describe, expect, it } from "vitest";
import catalog from "../../data/tasks.json";
import {
  buildHouseView,
  findHouseRoom,
  floorBounds,
  floorDef,
  HOUSE_FLOORS,
  isKnownFloor,
  AREA_ARCHETYPE,
  ROOM_SHORT,
  roomShape,
  tasksForArea,
} from "./house";
import type { AreaRecord, Snapshot, TaskRecord } from "../types";

const DAY = "2026-05-13"; // Mittwoch, KW 20

const area = (overrides: Partial<AreaRecord> & Pick<AreaRecord, "id">): AreaRecord => ({
  name: overrides.id,
  floor: "1",
  floorOrder: 1,
  type: "SHARED",
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const task = (overrides: Partial<TaskRecord> & Pick<TaskRecord, "id" | "areaId">): TaskRecord => ({
  scope: "SHARED",
  title: overrides.id,
  details: null,
  points: 10,
  mandatory: true,
  rhythm: { type: "daily" },
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [
    area({ id: "kueche", name: "Küche", sortOrder: 0 }),
    area({
      id: "bad_sn",
      name: "Bad Selina & Nico",
      floor: "2",
      floorOrder: 2,
      type: "PRIVATE",
      ownerIds: ["selina", "nico"],
      sortOrder: 1,
    }),
    area({ id: "garten", name: "Terrasse", floor: "1", floorOrder: 1, sortOrder: 2 }),
  ],
  tasks: [
    task({ id: "k-daily", areaId: "kueche", points: 0 }),
    task({ id: "k-weekly", areaId: "kueche", rhythm: { type: "weekly_rotation" }, points: 15 }),
    task({
      id: "bad-private",
      areaId: "bad_sn",
      scope: "PRIVATE",
      ownerIds: ["selina", "nico"],
      points: 0,
      mandatory: false,
    }),
    task({ id: "g-hecke", areaId: "garten", rhythm: { type: "every_2_weeks" }, points: 5 }),
  ],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

const completion = (taskId: string, personId: string, completedOn: string, occurrenceKey: string) => ({
  id: `${taskId}-${completedOn}`,
  taskId,
  personId,
  completedOn,
  weekKey: "2026-W20",
  occurrenceKey,
  points: 0,
  source: "NORMAL",
  createdAt: `${completedOn}T09:00:00.000Z`,
});

describe("Haus-Grundriss", () => {
  it("platziert jeden Katalogbereich genau einmal auf seinem Stockwerk", () => {
    const slots = HOUSE_FLOORS.flatMap((floor) => floor.rooms.map((room) => ({ ...room, floor: floor.floor })));
    const catalogAreas = catalog.areas as { id: string; floor: string }[];

    expect(slots).toHaveLength(catalogAreas.length);
    expect(slots.map((slot) => slot.areaId).sort()).toEqual(catalogAreas.map((entry) => entry.id).sort());

    for (const entry of catalogAreas) {
      const slot = slots.find((room) => room.areaId === entry.id);
      expect(slot?.floor, `Stockwerk von ${entry.id}`).toBe(entry.floor);
    }
  });

  it("legt Räume eines Stockwerks ohne Überlappung", () => {
    for (const floor of HOUSE_FLOORS) {
      const cells = new Set<string>();
      for (const slot of floor.rooms) {
        for (let col = slot.col; col < slot.col + slot.w; col += 1) {
          for (let row = slot.row; row < slot.row + slot.h; row += 1) {
            const key = `${col}:${row}`;
            expect(cells.has(key), `${floor.floor} ${key} doppelt belegt`).toBe(false);
            cells.add(key);
          }
        }
      }
    }
  });

  it("kennt für jeden Bereich einen Archetyp und einen Kurznamen", () => {
    for (const entry of catalog.areas as { id: string }[]) {
      expect(AREA_ARCHETYPE[entry.id], `Archetyp für ${entry.id}`).toBeTruthy();
      expect(ROOM_SHORT[entry.id], `Kurzname für ${entry.id}`).toBeTruthy();
    }
  });

  it("rechnet eine Zeichenfläche, die alle Räume samt Beschriftung enthält", () => {
    for (const floor of HOUSE_FLOORS) {
      const bounds = floorBounds(floor);
      expect(bounds.width).toBeGreaterThan(0);
      expect(bounds.height).toBeGreaterThan(0);

      for (const slot of floor.rooms) {
        const shape = roomShape(slot);
        const { x, y } = shape.label;
        expect(x).toBeGreaterThan(bounds.x);
        expect(x).toBeLessThan(bounds.x + bounds.width);
        expect(y).toBeGreaterThan(bounds.y);
        expect(y).toBeLessThan(bounds.y + bounds.height);
      }
    }
  });

  it("kennt die Etagen 0 bis 3 und fällt bei Unbekanntem auf die oberste zurück", () => {
    expect(isKnownFloor("3")).toBe(true);
    expect(isKnownFloor("0")).toBe(true);
    expect(isKnownFloor("dachboden")).toBe(false);
    expect(floorDef("dachboden").floor).toBe("3");
  });
});

describe("Haus-Ansicht", () => {
  it("zählt offene, erledigte und überfällige Aufgaben je Raum", () => {
    const view = buildHouseView(snapshot(), "nico");
    const kueche = findHouseRoom(view, "kueche");

    expect(kueche).toMatchObject({ taskCount: 2, openCount: 2, doneCount: 0, pointsOpen: 16 });
    expect(kueche?.tone).toBe("open");

    const overdue = buildHouseView(
      snapshot({
        completions: [completion("g-hecke", "nico", "2026-04-01", "2026-W14")],
      }),
      "nico",
    );
    expect(findHouseRoom(overdue, "garten")).toMatchObject({
      tone: "overdue",
      overdueCount: 1,
      taskCount: 1,
    });
  });

  it("markiert einen Raum als erledigt, wenn heute alles abgehakt ist", () => {
    const view = buildHouseView(
      snapshot({
        completions: [
          completion("k-daily", "nico", DAY, DAY),
          completion("k-weekly", "nico", DAY, "2026-W20"),
        ],
      }),
      "nico",
    );
    expect(findHouseRoom(view, "kueche")).toMatchObject({
      openCount: 0,
      doneCount: 2,
      tone: "done",
    });
  });

  it("zeigt private Räume allen als neutrale Kachel, Aufgaben nur den Besitzern", () => {
    const view = buildHouseView(snapshot(), "lukas");
    expect(findHouseRoom(view, "bad_sn")).toMatchObject({
      tasksVisible: false,
      taskCount: 0,
      openCount: 0,
      tone: "private",
    });

    const own = findHouseRoom(buildHouseView(snapshot(), "selina"), "bad_sn");
    expect(own).toMatchObject({ tasksVisible: true, taskCount: 1 });
    expect(own?.owners).toEqual(["Selina", "Nico"]);
  });

  it("summiert offene Punkte über alle Stockwerke", () => {
    const view = buildHouseView(snapshot(), "nico");
    // Küche (2: Tag 1 + Woche 15) + privates Bad (1: Tag 1) + Garten (1: 5 Punkte).
    expect(view.openCount).toBe(4);
    expect(view.pointsOpen).toBe(22);
    expect(view.floors.find((floor) => floor.floor === "1")?.openCount).toBe(3);
    expect(view.floors.find((floor) => floor.floor === "2")?.openCount).toBe(1);
  });

  it("liefert nur sichtbare Aufgaben für die Raumseite", () => {
    const forOwner = tasksForArea(snapshot(), "bad_sn", "nico");
    expect(forOwner?.tasks.map((entry) => entry.id)).toEqual(["bad-private"]);

    const forGuest = tasksForArea(snapshot(), "bad_sn", "lukas");
    expect(forGuest?.tasksVisible).toBe(false);
    expect(forGuest?.tasks).toEqual([]);

    expect(tasksForArea(snapshot(), "keller", "nico")).toBeNull();
  });
});
