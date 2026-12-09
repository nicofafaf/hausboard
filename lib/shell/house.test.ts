import { describe, expect, it } from "vitest";
import { buildHouseView } from "../haushalt/house";
import type { AreaRecord, Snapshot, TaskRecord } from "../types";
import { houseWeekTasks, summarizeHouseTasks } from "./house";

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

const snapshot = (): Snapshot => ({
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
    area({ id: "keller", name: "Keller", floor: "UG", floorOrder: 1, sortOrder: 3 }),
  ],
  tasks: [
    task({ id: "kueche-tisch", areaId: "kueche", title: "Tisch abwischen", points: 10 }),
    task({
      id: "kueche-woche",
      areaId: "kueche",
      title: "Kühlschrank ausräumen",
      rhythm: { type: "weekly_rotation" },
      points: 15,
    }),
    task({
      id: "bad-privat",
      areaId: "bad_sn",
      scope: "PRIVATE",
      ownerIds: ["selina", "nico"],
      title: "Spiegel putzen",
      points: 0,
      mandatory: false,
    }),
    task({
      id: "bad-lukas",
      areaId: "bad_sn",
      scope: "PRIVATE",
      ownerIds: ["lukas"],
      title: "Lukas' Handtuch",
      points: 0,
      mandatory: false,
    }),
    task({ id: "garten-hecke", areaId: "garten", title: "Hecke schneiden", rhythm: { type: "every_2_weeks" }, points: 5 }),
    task({ id: "keller-kisten", areaId: "keller", title: "Kisten sortieren", points: 10 }),
  ],
  completions: [],
  onUseRequests: [],
});

describe("Haushalt zeigt die Aufgaben von /haus", () => {
  it("zählt dieselben Aufgaben wie der Grundriss", () => {
    const data = snapshot();
    const house = buildHouseView(data, "nico");
    const tasks = houseWeekTasks(data, "nico");
    expect(tasks).toHaveLength(house.taskCount);
    expect(tasks.filter((entry) => !entry.done && (entry.due || entry.overdue))).toHaveLength(
      house.openCount,
    );
  });

  it("nennt jede Aufgabe beim Namen", () => {
    const tasks = houseWeekTasks(snapshot(), "nico");
    expect(tasks.map((entry) => entry.title).sort()).toEqual(
      ["Hecke schneiden", "Kühlschrank ausräumen", "Spiegel putzen", "Tisch abwischen"].sort(),
    );
  });

  it("lässt private Aufgaben anderer Personen weg", () => {
    const tasks = houseWeekTasks(snapshot(), "nico");
    expect(tasks.some((entry) => entry.id === "bad-lukas")).toBe(false);
    expect(tasks.some((entry) => entry.id === "bad-privat")).toBe(true);
  });

  it("nimmt nur Bereiche, die auch im Grundriss stehen", () => {
    const tasks = houseWeekTasks(snapshot(), "nico");
    expect(tasks.some((entry) => entry.areaName === "Keller")).toBe(false);
  });

  it("zeigt für Lukas dieselbe Anzahl wie sein Grundriss", () => {
    const data = snapshot();
    const house = buildHouseView(data, "lukas");
    expect(houseWeekTasks(data, "lukas")).toHaveLength(house.taskCount);
  });
});

describe("Haushalt-Zusammenfassung", () => {
  it("zählt offene Aufgaben und offene Punkte", () => {
    const tasks = houseWeekTasks(snapshot(), "nico");
    const summary = summarizeHouseTasks(tasks, DAY);
    expect(summary.total).toBe(4);
    expect(summary.open).toBe(4);
    // Tagesaufgaben bringen keine Punkte, die Wochenaufgabe 15 und die Hecke 5.
    expect(summary.openPoints).toBe(20);
    expect(summary.people.length).toBeGreaterThan(0);
    expect(summary.people.reduce((sum, entry) => sum + entry.open, 0)).toBe(4);
  });

  it("zählt heute fällige Aufgaben einzeln", () => {
    const tasks = houseWeekTasks(snapshot(), "nico");
    const summary = summarizeHouseTasks(tasks, DAY);
    expect(summary.dueToday).toBeLessThanOrEqual(summary.open);
    expect(summarizeHouseTasks([], DAY)).toEqual({
      total: 0,
      open: 0,
      dueToday: 0,
      openPoints: 0,
      people: [],
    });
  });
});
