import { describe, expect, it } from "vitest";
import { buildRoomsView, buildTaskViews, buildTodayView, buildWeekView } from "./board";
import type { Snapshot } from "../types";

const DAY = "2026-05-13"; // KW 20 → Rotation: Selina

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [
    {
      id: "kueche",
      name: "Küche",
      floor: "EG",
      floorOrder: 0,
      type: "SHARED",
      ownerIds: [],
      sortOrder: 0,
    },
    {
      id: "zimmer_lukas",
      name: "Zimmer Lukas",
      floor: "oben",
      floorOrder: 2,
      type: "PRIVATE",
      ownerIds: ["lukas"],
      sortOrder: 1,
    },
  ],
  tasks: [
    {
      id: "d-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Arbeitsflächen abwischen",
      details: null,
      points: 0,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 0,
    },
    {
      id: "w-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Große Küchenreinigung",
      details: "Staubsaugen",
      points: 15,
      mandatory: true,
      rhythm: { type: "weekly_rotation" },
      ownerIds: [],
      sortOrder: 1,
    },
    {
      id: "p-lukas",
      areaId: "zimmer_lukas",
      scope: "PRIVATE",
      title: "Zimmer aufräumen",
      details: null,
      points: 0,
      mandatory: false,
      rhythm: { type: "daily" },
      ownerIds: ["lukas"],
      sortOrder: 2,
    },
  ],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

describe("Aufgaben-Ansicht", () => {
  it("berechnet Fälligkeit, Punkte und Zuständigkeit", () => {
    const [daily, weekly] = buildTaskViews(snapshot());
    expect(daily.due).toBe(true);
    expect(daily.points).toBe(1);
    expect(weekly.assigneeName).toBe("Selina");
    expect(weekly.points).toBe(15);
  });

  it("erkennt eine Erledigung im aktuellen Vorkommen", () => {
    const tasks = buildTaskViews(
      snapshot({
        completions: [
          {
            id: "c1",
            taskId: "d-kueche",
            personId: "nico",
            completedOn: DAY,
            weekKey: "2026-W20",
            occurrenceKey: DAY,
            points: 0,
            source: "NORMAL",
            createdAt: `${DAY}T08:00:00.000Z`,
          },
        ],
      }),
    );
    const daily = tasks.find((task) => task.id === "d-kueche");
    expect(daily?.due).toBe(false);
    expect(daily?.completedInPeriod).toBe(true);
  });
});

describe("Heute", () => {
  it("zeigt Rotationsaufgaben bei der zuständigen Person und Tagesaufgaben im Pool", () => {
    const view = buildTodayView(snapshot(), "nico");
    const selina = view.groups.find((group) => group.personId === "selina");
    expect(selina?.tasks.map((task) => task.id)).toContain("w-kueche");
    expect(view.pool.map((task) => task.id)).toContain("d-kueche");
  });

  it("zeigt private Aufgaben nur der zugehörigen Person", () => {
    const asLukas = buildTodayView(snapshot(), "lukas");
    expect(asLukas.groups.find((group) => group.personId === "lukas")?.tasks.map((t) => t.id)).toContain(
      "p-lukas",
    );

    const asNico = buildTodayView(snapshot(), "nico");
    const allIds = [
      ...asNico.pool.map((task) => task.id),
      ...asNico.groups.flatMap((group) => group.tasks.map((task) => task.id)),
    ];
    expect(allIds).not.toContain("p-lukas");
  });

  it("summiert heute verdiente Punkte pro Person", () => {
    const view = buildTodayView(
      snapshot({
        completions: [
          {
            id: "c1",
            taskId: "w-kueche",
            personId: "nico",
            completedOn: DAY,
            weekKey: "2026-W20",
            occurrenceKey: "2026-W20",
            points: 15,
            source: "TAKEOVER",
            createdAt: `${DAY}T09:00:00.000Z`,
          },
        ],
      }),
      "nico",
    );
    expect(view.groups.find((group) => group.personId === "nico")?.earnedToday).toBe(15);
    expect(view.totalOpen).toBe(1); // nur die Tagesaufgabe
  });
});

describe("Woche", () => {
  it("listet Gemeinschaftsaufgaben mit offen/erledigt", () => {
    const view = buildWeekView(snapshot());
    const selina = view.groups.find((group) => group.personId === "selina");
    expect(selina?.openCount).toBe(1);
    expect(selina?.openPoints).toBe(15);

    const done = buildWeekView(
      snapshot({
        completions: [
          {
            id: "c1",
            taskId: "w-kueche",
            personId: "selina",
            completedOn: DAY,
            weekKey: "2026-W20",
            occurrenceKey: "2026-W20",
            points: 15,
            source: "NORMAL",
            createdAt: `${DAY}T09:00:00.000Z`,
          },
        ],
      }),
    );
    expect(done.groups.find((group) => group.personId === "selina")?.doneCount).toBe(1);
    expect(done.totalDonePoints).toBe(15);
  });

  it("füllt den Wochenplan je Person mit privaten Aufgaben", () => {
    const view = buildWeekView(snapshot());
    const lukas = view.groups.find((group) => group.personId === "lukas");
    expect(lukas?.tasks.map((task) => task.id)).toEqual(["p-lukas"]);
    expect(lukas?.openCount).toBe(1);
    const selina = view.groups.find((group) => group.personId === "selina");
    expect(selina?.tasks.map((task) => task.id)).toContain("w-kueche");
    expect(view.totalOpen).toBe(3);
  });
});

describe("Räume", () => {
  it("gruppiert nach Stockwerk und blendet fremde private Bereiche aus", () => {
    const forNico = buildRoomsView(snapshot(), "nico");
    expect(forNico.floors.map((floor) => floor.floor)).toEqual(["EG"]);
    expect(forNico.areaCount).toBe(1);

    const forLukas = buildRoomsView(snapshot(), "lukas");
    expect(forLukas.floors.map((floor) => floor.floor)).toEqual(["EG", "oben"]);
    expect(forLukas.areaCount).toBe(2);
  });
});
