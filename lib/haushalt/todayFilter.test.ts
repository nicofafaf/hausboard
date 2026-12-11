import { describe, expect, it } from "vitest";
import type { PersonGroup, TaskView, TodayView } from "./board";
import { filterTodayView, parseTodayFilter } from "./todayFilter";

function task(overrides: Partial<TaskView> = {}): TaskView {
  return {
    id: "task",
    title: "Aufgabe",
    details: null,
    scope: "SHARED",
    points: 5,
    areaId: "kueche",
    areaName: "Küche",
    floor: "EG",
    floorLabel: "Erdgeschoss",
    rhythm: { type: "weekly" },
    rhythmLabel: "Wöchentlich",
    due: true,
    overdue: false,
    daysSince: null,
    statusReason: "Diese Woche",
    occurrenceKey: "2026-W49",
    weekKey: "2026-W49",
    weekNumber: 49,
    voluntary: false,
    statusLabel: "offen",
    completedInPeriod: false,
    completedOccurrenceKey: null,
    lastCompletedOn: null,
    lastCompletedByName: null,
    assigneeId: "nico",
    assigneeName: "Nico",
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

function group(personId: string, name: string, tasks: TaskView[]): PersonGroup {
  return {
    personId,
    name,
    role: "FAMILY",
    paused: false,
    tasks,
    assignedTasks: tasks.filter((item) => !item.voluntary),
    voluntaryTasks: tasks.filter((item) => item.voluntary),
    voluntaryOpenCount: 0,
    openCount: tasks.filter((item) => item.due && !item.completedInPeriod).length,
    doneCount: 0,
    openPoints: 0,
    earnedToday: 0,
    focusTasks: [],
    restTasks: [],
  };
}

function view(): TodayView {
  const kitchen = task({ id: "kueche", title: "Küche putzen", areaId: "kueche" });
  const bath = task({
    id: "bad",
    title: "Bad putzen",
    areaId: "bad",
    assigneeId: "selina",
    assigneeName: "Selina",
    details: "Spiegel und Armaturen",
  });
  const pool = task({
    id: "pool",
    title: "Müll rausbringen",
    areaId: "flur",
    assigneeId: null,
    assigneeName: null,
  });

  return {
    dayKey: "2026-12-06",
    weekKey: "2026-W49",
    rangeLabel: "30.11.2026 – 06.12.2026",
    viewerId: "nico",
    rotationAssigneeName: "Nico",
    groups: [group("nico", "Nico", [kitchen]), group("selina", "Selina", [bath])],
    pool: [pool],
    poolFocus: [pool],
    poolRest: [],
    poolOpenCount: 1,
    poolOpenPoints: 5,
    totalOpen: 3,
    totalDone: 0,
  };
}

describe("Heute-Filter", () => {
  it("liest Suche, Person, Bereich und Status", () => {
    expect(
      parseTodayFilter(
        { q: "  Bad  ", person: "mine", area: "bad", status: "open" },
        "nico",
      ),
    ).toEqual({
      q: "Bad",
      personId: "nico",
      areaId: "bad",
      status: "open",
      active: true,
    });
  });

  it("lässt leere Filter inaktiv", () => {
    const filter = parseTodayFilter({}, "nico");
    expect(filter.active).toBe(false);
    expect(filter.status).toBe("all");
  });

  it("sucht in Titel, Details und Bereich", () => {
    const filtered = filterTodayView(view(), {
      q: "Spiegel",
      personId: null,
      areaId: null,
      status: "all",
      active: true,
    });
    expect(filtered.groups.map((item) => item.name)).toEqual(["Selina"]);
    expect(filtered.groups[0].tasks[0].id).toBe("bad");
    expect(filtered.pool).toEqual([]);
  });

  it("filtert nach Person und entfernt den gemeinsamen Pool", () => {
    const filtered = filterTodayView(view(), {
      q: "",
      personId: "selina",
      areaId: null,
      status: "all",
      active: true,
    });
    expect(filtered.groups.map((item) => item.name)).toEqual(["Selina"]);
    expect(filtered.pool).toEqual([]);
    expect(filtered.totalOpen).toBe(1);
  });

  it("filtert nach Bereich und Status", () => {
    const filtered = filterTodayView(view(), {
      q: "",
      personId: null,
      areaId: "kueche",
      status: "open",
      active: true,
    });
    expect(filtered.groups[0].tasks.map((item) => item.id)).toEqual(["kueche"]);
    expect(filtered.pool).toEqual([]);
  });

  it("gibt bei inaktivem Filter die Ansicht unverändert zurück", () => {
    const original = view();
    expect(
      filterTodayView(original, {
        q: "",
        personId: null,
        areaId: null,
        status: "all",
        active: false,
      }),
    ).toBe(original);
  });
});
