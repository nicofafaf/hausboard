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
  floor: "EG",
  floorOrder: 0,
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
      type: "PRIVATE",
      ownerIds: ["selina", "nico"],
      sortOrder: 1,
    }),
    area({ id: "garten", name: "Garten", floor: "aussen", floorOrder: 3, sortOrder: 2 }),
    area({ id: "bad_ug", name: "Bad UG", floor: "UG", floorOrder: 1, sortOrder: 3 }),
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
  it("zeigt die Stockwerke in fester Reihenfolge", () => {
    expect(house.floors.map((floor) => floor.floor)).toEqual([...TV_FLOOR_ORDER]);
    expect(house.floors.map((floor) => floor.short)).toEqual(["EG", "UG", "OG", "Außen"]);
    expect(house.floors.map((floor) => floor.label)).toEqual([
      "Erdgeschoss",
      "Untergeschoss",
      "Obergeschoss",
      "Außenbereich",
    ]);
  });

  it("deckt alle Bereiche des Katalogs ab", () => {
    const full = buildTvHouse(fullSnapshot());
    const roomIds = full.floors.flatMap((floor) => floor.rooms.map((room) => room.areaId));
    expect(roomIds).toHaveLength(catalogAreas.length);
    expect(new Set(roomIds).size).toBe(roomIds.length);
  });

  it("kennzeichnet Ein-Kachel-Räume als kompakt", () => {
    const full = buildTvHouse(fullSnapshot());
    const eg = full.floors[0].rooms;
    expect(eg.find((room) => room.areaId === "kueche")?.compact).toBe(false);
    expect(eg.find((room) => room.areaId === "wohnzimmer")?.compact).toBe(false);
    expect(eg.find((room) => room.areaId === "flur")?.compact).toBe(true);
  });

  it("wählt ein Stockwerk per Parameter und fällt sonst auf das Erdgeschoss", () => {
    const oben = pickTvFloor(house, "oben");
    expect(oben.floor).toBe("oben");
    expect(pickTvFloor(house, "dachboden").floor).toBe("EG");
    expect(pickTvFloor(house, null).floor).toBe("EG");
    expect(floorPosition(house, oben)).toBe(2);
  });
});

describe("TV-Haus: Raumstatus", () => {
  it("zählt offene Aufgaben je Raum", () => {
    const kueche = house.floors[0].rooms.find((room) => room.areaId === "kueche");
    expect(kueche).toMatchObject({ tone: "open", openCount: 2, doneCount: 0, taskCount: 2 });
    expect(house.floors[0].openCount).toBe(2);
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
    const kueche = view.floors[0].rooms.find((room) => room.areaId === "kueche");
    expect(kueche).toMatchObject({ tone: "done", openCount: 0, doneCount: 2 });
  });

  it("färbt liegengebliebene Aufgaben in Messing", () => {
    const view = buildTvHouse(
      snapshot({
        completions: [completion("g-hecke", "nico", "2026-04-01", "2026-W14")],
      }),
    );
    const garten = view.floors[3].rooms.find((room) => room.areaId === "garten");
    expect(garten?.tone).toBe("overdue");
    expect(garten?.openCount).toBe(1);
  });

  it("zeigt private Räume gedimmt und ohne Zahlen", () => {
    const bad = house.floors[0].rooms.find((room) => room.areaId === "bad_sn");
    expect(bad).toMatchObject({
      tone: "private",
      private: true,
      openCount: null,
      doneCount: null,
      taskCount: null,
    });
    expect(bad?.short).toBe("Bad S&N");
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
    expect(view.floors.find((floor) => floor.floor === "UG")?.doneCount).toBe(1);
  });
});
