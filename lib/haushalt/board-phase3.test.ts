import { describe, expect, it } from "vitest";
import { buildTaskViews, buildTodayView } from "./board";
import type { Snapshot } from "../types";

const DAY = "2026-05-13"; // KW 20

const base = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [
    {
      id: "bad_sn",
      name: "Bad Selina & Nico",
      floor: "EG",
      floorOrder: 0,
      type: "PRIVATE",
      ownerIds: ["selina", "nico"],
      sortOrder: 0,
    },
    {
      id: "gaestezimmer",
      name: "Gästezimmer",
      floor: "EG",
      floorOrder: 0,
      type: "SHARED",
      ownerIds: [],
      sortOrder: 1,
    },
  ],
  tasks: [
    {
      id: "p-bad-woche",
      areaId: "bad_sn",
      scope: "PRIVATE",
      title: "Bad komplett",
      details: null,
      points: 0,
      mandatory: false,
      rhythm: { type: "weekly" },
      ownerIds: ["selina", "nico"],
      sortOrder: 0,
    },
    {
      id: "o-bett",
      areaId: "gaestezimmer",
      scope: "SHARED",
      title: "Bettwäsche nach Benutzung wechseln",
      details: null,
      points: 10,
      mandatory: true,
      rhythm: { type: "on_use" },
      ownerIds: [],
      sortOrder: 1,
    },
  ],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

describe("Private Aufgaben", () => {
  it("sind freiwillig und werden nie überfällig gezeigt", () => {
    const snapshot = base({
      completions: [
        {
          id: "c1",
          taskId: "p-bad-woche",
          personId: "nico",
          completedOn: "2026-04-20",
          weekKey: "2026-W17",
          occurrenceKey: "2026-W17",
          points: 0,
          source: "NORMAL",
          createdAt: "2026-04-20T10:00:00.000Z",
        },
      ],
    });
    const task = buildTaskViews(snapshot).find((item) => item.id === "p-bad-woche");
    expect(task?.voluntary).toBe(true);
    expect(task?.due).toBe(true);
    expect(task?.overdue).toBe(false);
    expect(task?.points).toBe(0);
  });

  it("landen im eigenen Freiwillig-Block und nicht im Pflichtblock", () => {
    const view = buildTodayView(base(), "nico");
    const nico = view.groups.find((group) => group.personId === "nico");
    expect(nico?.voluntaryTasks.map((task) => task.id)).toContain("p-bad-woche");
    expect(nico?.assignedTasks.map((task) => task.id)).not.toContain("p-bad-woche");
    expect(nico?.openCount).toBe(0);
  });
});

describe("on_use", () => {
  it("gilt nach Auslösen als fällig und erscheint in Heute", () => {
    const view = buildTodayView(
      base({ onUseRequests: [{ id: "req1", taskId: "o-bett", requestedByPersonId: "nico", createdAt: `${DAY}T08:00:00.000Z` }] }),
      "nico",
    );
    const task = view.pool.find((item) => item.id === "o-bett");
    expect(task?.due).toBe(true);
    expect(task?.onUseRequestId).toBe("req1");
  });

  it("bleibt nach dem Erledigen als erledigt sichtbar (auch wenn die Anfrage geschlossen ist)", () => {
    const snapshot = base({
      completions: [
        {
          id: "c1",
          taskId: "o-bett",
          personId: "selina",
          completedOn: DAY,
          weekKey: "2026-W20",
          occurrenceKey: "on_use:req1",
          points: 10,
          source: "ON_USE",
          createdAt: `${DAY}T09:00:00.000Z`,
        },
      ],
    });
    const task = buildTaskViews(snapshot).find((item) => item.id === "o-bett");
    expect(task?.completedInPeriod).toBe(true);
    expect(task?.completedOccurrenceKey).toBe("on_use:req1");
    expect(task?.statusLabel).toBe("erledigt");
  });
});
