import { describe, expect, it } from "vitest";
import catalog from "../../data/tasks.json";
import {
  buildTvHouse,
  floorPosition,
  pickTvFloor,
  TV_FLOOR_ORDER,
} from "./tvHouse";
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
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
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
    area({ id: "bad_ug", name: "Bad UG", floor: "0", floorOrder: 0, sortOrder: 3 }),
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
    task({ id: "ug-spiegel", areaId: "bad_ug", points: 0 }),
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

const house = buildTvHouse(snapshot());

const catalogAreas = catalog.areas as {
  id: string;
  name: string;
  floor: string;
  type: string;
  owner?: string[];
}[];

/** Snapshot mit allen 16 Katalogbereichen, ohne Aufgaben – für die Geometrie. */
const fullSnapshot = (): Snapshot =>
  snapshot({
    areas: catalogAreas.map((entry, index) =>
      area({
        id: entry.id,
        name: entry.name,
        floor: entry.floor,
        type: entry.type === "private" ? "PRIVATE" : "SHARED",
        ownerIds: entry.owner ?? [],
        sortOrder: index,
      }),
    ),
    tasks: [],
  });

describe("TV-Haus: Aufbau", () => {
  it("zeigt alle Etagen mit Räumen, in fester Reihenfolge", () => {
    expect(house.floors.map((floor) => floor.floor)).toEqual(["2", "1", "0"]);
    expect(TV_FLOOR_ORDER[0]).toBe("3");
    expect(house.floors.map((floor) => floor.short)).toEqual(["2", "1", "0"]);
    expect(house.floors.map((floor) => floor.label)).toEqual(["Zweite Etage", "Erste Etage", "Unterste Etage"]);
  });

  it("deckt alle Bereiche des Katalogs ab, private als neutrale Räume", () => {
    const full = buildTvHouse(fullSnapshot());
    const roomIds = full.floors.flatMap((floor) => floor.rooms.map((room) => room.areaId));
    expect(roomIds).toHaveLength(catalogAreas.length);
    expect(new Set(roomIds).size).toBe(roomIds.length);
    const bad = full.floors.flatMap((floor) => floor.rooms).find((room) => room.areaId === "bad_sn");
    expect(bad).toMatchObject({ private: true, tone: "private", openCount: null, doneCount: null });
    expect(full.privateRooms).toBeGreaterThan(0);
  });

  it("kennzeichnet Ein-Kachel-Räume als kompakt", () => {
    const full = buildTvHouse(fullSnapshot());
    const first = full.floors.find((floor) => floor.floor === "1")?.rooms ?? [];
    expect(first.find((room) => room.areaId === "kueche")?.compact).toBe(false);
    expect(first.find((room) => room.areaId === "wohnzimmer")?.compact).toBe(false);
    expect(first.find((room) => room.areaId === "flur")?.compact).toBe(true);
  });

  it("wählt eine Etage per Parameter und fällt sonst auf die oberste sichtbare", () => {
    const erste = pickTvFloor(house, "1");
    expect(erste.floor).toBe("1");
    expect(pickTvFloor(house, "dachboden").floor).toBe("2");
    expect(pickTvFloor(house, null).floor).toBe("2");
    expect(floorPosition(house, erste)).toBe(1);
  });
});

describe("TV-Haus: Raumstatus", () => {
  it("zählt offene Aufgaben je Raum", () => {
    const floor1 = house.floors.find((floor) => floor.floor === "1")!;
    const kueche = floor1.rooms.find((room) => room.areaId === "kueche");
    expect(kueche).toMatchObject({ tone: "open", openCount: 2, doneCount: 0, taskCount: 2 });
    expect(floor1.openCount).toBe(3);
    // Küche 2 + Bad UG 1 + Garten 1; privat zählt nicht mit.
    expect(house.taskCount).toBe(4);
  });

  it("färbt einen Raum grün, wenn heute alles erledigt ist", () => {
    const view = buildTvHouse(
      snapshot({
        completions: [
          completion("k-daily", "nico", DAY, DAY),
          completion("k-weekly", "nico", DAY, "2026-W20"),
        ],
      }),
    );
    const kueche = view.floors.find((floor) => floor.floor === "1")?.rooms.find((room) => room.areaId === "kueche");
    expect(kueche).toMatchObject({ tone: "done", openCount: 0, doneCount: 2 });
  });

  it("färbt liegengebliebene Aufgaben in Messing", () => {
    const view = buildTvHouse(
      snapshot({
        completions: [completion("g-hecke", "nico", "2026-04-01", "2026-W14")],
      }),
    );
    const garten = view.floors.find((floor) => floor.floor === "1")?.rooms.find((room) => room.areaId === "garten");
    expect(garten?.tone).toBe("overdue");
    expect(garten?.openCount).toBe(1);
  });

  it("zeigt private Räume am Fernseher nur als neutrale Kachel", () => {
    const bad = house.floors.flatMap((floor) => floor.rooms).find((room) => room.areaId === "bad_sn");
    expect(bad).toMatchObject({ private: true, tone: "private", openCount: null, doneCount: null });
    expect(house.privateRooms).toBe(1);
  });

  it("summiert das Team über alle Stockwerke, ohne private Bereiche", () => {
    const view = buildTvHouse(
      snapshot({
        completions: [completion("ug-spiegel", "selina", DAY, DAY)],
      }),
    );
    expect(view.openCount).toBe(3);
    expect(view.doneCount).toBe(1);
    expect(view.taskCount).toBe(4);
    expect(view.floors.find((floor) => floor.floor === "0")?.doneCount).toBe(1);
  });
});
