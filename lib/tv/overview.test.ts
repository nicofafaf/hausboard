import { describe, expect, it } from "vitest";
import { buildOverviewBoard, TV_OVERVIEW_TASK_LIMIT } from "./overview";
import type { TaskView } from "../haushalt/board";
import type { PersonRecord } from "../types";

const people: PersonRecord[] = [
  { id: "p1", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "p2", name: "Selina", role: "ADMIN", rotationOrder: 1, active: true },
  { id: "p3", name: "Lukas", role: "ADMIN", rotationOrder: 2, active: true },
];

function task(overrides: Partial<TaskView> & { id: string; title: string }): TaskView {
  return {
    details: null,
    scope: "SHARED",
    points: 1,
    areaId: "kueche",
    areaName: "Küche",
    floor: "0",
    floorLabel: "Unterste Etage",
    rhythm: { type: "daily" },
    rhythmLabel: "täglich",
    due: true,
    overdue: false,
    daysSince: null,
    statusReason: "",
    occurrenceKey: overrides.id,
    weekKey: "2026-W52",
    weekNumber: 52,
    voluntary: false,
    statusLabel: "offen",
    completedInPeriod: false,
    completedOccurrenceKey: null,
    lastCompletedOn: null,
    lastCompletedByName: null,
    assigneeId: null,
    assigneeName: null,
    ownerIds: [],
    dueOn: null,
    onUseRequestId: null,
    isOnUse: false,
    status: "open",
    pendingConfirmationId: null,
    pendingById: null,
    pendingByName: null,
    pendingSince: null,
    rejectReason: null,
    released: false,
    ...overrides,
  };
}

describe("TV-Übersicht: Aufgaben je Person", () => {
  it("zeigt höchstens sechs Aufgaben, Überfälliges zuerst, danach „und N weitere“", () => {
    const tasks = Array.from({ length: 8 }, (_, index) =>
      task({
        id: `t${index}`,
        title: `Aufgabe ${index}`,
        assigneeId: "p1",
        assigneeName: "Nico",
        overdue: index < 2,
      }),
    );
    const board = buildOverviewBoard(people, tasks, [], "2026-12-28");
    const nico = board.people.find((column) => column.id === "p1");
    expect(nico?.openCount).toBe(8);
    expect(nico?.overdueCount).toBe(2);
    expect(nico?.tasks).toHaveLength(TV_OVERVIEW_TASK_LIMIT);
    expect(nico?.more).toBe(2);
    expect(nico?.tasks.slice(0, 2).every((entry) => entry.overdue)).toBe(true);
    expect(board.people.map((column) => column.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(board.totalOpen).toBe(8);
  });

  it("legt nicht zugeordnete gemeinsame Aufgaben ruhig unter „Gemeinsam“", () => {
    const board = buildOverviewBoard(
      people,
      [task({ id: "pool1", title: "Küche wischen" })],
      [],
      "2026-12-28",
    );
    expect(board.people.every((column) => column.openCount === 0)).toBe(true);
    expect(board.pool?.name).toBe("Gemeinsam");
    expect(board.pool?.tasks[0].title).toBe("Küche wischen");
  });

  it("lässt erledigte und nicht fällige Aufgaben weg", () => {
    const board = buildOverviewBoard(
      people,
      [
        task({ id: "done", title: "Erledigt", assigneeId: "p2", completedInPeriod: true }),
        task({ id: "later", title: "Später", assigneeId: "p2", due: false }),
      ],
      [],
      "2026-12-28",
    );
    expect(board.totalOpen).toBe(0);
    expect(board.pool).toBeNull();
  });
});
