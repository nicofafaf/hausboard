import { describe, expect, it } from "vitest";
import { nextForPeople, type PersonNext } from "./naechste";
import type { PersonRecord } from "../types";
import type { TaskView } from "./board";
import type { WahrheitOpenRow } from "./wahrheit";

const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
];

function task(overrides: Partial<TaskView> & { id: string; title: string }): TaskView {
  return {
    details: null,
    scope: "SHARED",
    points: 5,
    areaId: "kueche",
    areaName: "Küche",
    floor: "1",
    floorLabel: "Oben",
    rhythm: { type: "weekly" },
    rhythmLabel: "wöchentlich",
    due: true,
    overdue: false,
    daysSince: 5,
    statusReason: "",
    occurrenceKey: "2026-12-12",
    weekKey: "2026-W50",
    weekNumber: 50,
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
  } as TaskView;
}

function row(view: TaskView, must: boolean, overdue = false): WahrheitOpenRow {
  return {
    id: view.id,
    title: view.title,
    areaName: view.areaName,
    points: view.points,
    overdue,
    mustToday: must,
    lastCompletedByName: view.lastCompletedByName,
    lastCompletedOn: view.lastCompletedOn,
  };
}

function column(result: PersonNext[], personId: string): PersonNext {
  const found = result.find((entry) => entry.personId === personId);
  if (!found) throw new Error(`${personId} fehlt`);
  return found;
}

describe("Das Nächste je Person", () => {
  it("nimmt überfällig, dann heute, dann den Rest", () => {
    const views = [
      task({ id: "rest", title: "Fenster", daysSince: 20, assigneeId: "nico" }),
      task({ id: "heute", title: "Müll", daysSince: 2, assigneeId: "nico" }),
      task({ id: "ueber", title: "Spüle", daysSince: 1, assigneeId: "nico" }),
    ];
    const rows = [row(views[2], true, true), row(views[1], true), row(views[0], false)];
    const result = nextForPeople({ rows, tasks: views, people });
    const nico = column(result, "nico");
    expect(nico.tasks.map((entry) => entry.id)).toEqual(["ueber", "heute"]);
  });

  it("zeigt höchstens zwei Aufgaben je Person", () => {
    const views = ["a", "b", "c", "d"].map((id) => task({ id, title: id.toUpperCase() }));
    const rows = views.map((view) => row(view, true));
    const result = nextForPeople({ rows, tasks: views, people });
    for (const entry of result) expect(entry.tasks.length).toBeLessThanOrEqual(2);
  });

  it("nimmt freiwillige nach Alter, die älteste zuerst", () => {
    const views = [
      task({ id: "jung", title: "Jung", daysSince: 3, assigneeId: "nico" }),
      task({ id: "alt", title: "Alt", daysSince: 40, assigneeId: "nico" }),
      task({ id: "nie", title: "Nie", daysSince: null, assigneeId: "nico" }),
    ];
    const rows = views.map((view) => row(view, false));
    const result = nextForPeople({ rows, tasks: views, people });
    expect(column(result, "nico").tasks.map((entry) => entry.id)).toEqual(["nie", "alt"]);
  });

  it("stellt die Spalte mit den meisten Pflicht-Aufgaben nach links", () => {
    const views = [
      task({ id: "l1", title: "L1", assigneeId: "lukas" }),
      task({ id: "s1", title: "S1", assigneeId: "selina" }),
      task({ id: "s2", title: "S2", assigneeId: "selina" }),
      task({ id: "n1", title: "N1", assigneeId: "nico" }),
    ];
    const rows = [row(views[0], true), row(views[1], true), row(views[2], true), row(views[3], false)];
    const result = nextForPeople({ rows, tasks: views, people });
    expect(result.map((entry) => entry.personId)).toEqual(["selina", "lukas", "nico"]);
    expect(result[0].must).toBe(2);
  });

  it("behält bei Gleichstand Nico, Selina, Lukas", () => {
    const views = [
      task({ id: "x", title: "x", assigneeId: "lukas" }),
      task({ id: "y", title: "y", assigneeId: "selina" }),
      task({ id: "z", title: "z", assigneeId: "nico" }),
    ];
    const rows = views.map((view) => row(view, true));
    const result = nextForPeople({ rows, tasks: views, people });
    expect(result.map((entry) => entry.personId)).toEqual(["nico", "selina", "lukas"]);
  });

  it("lässt eine feste Zuordnung bei ihrer Person", () => {
    const views = [
      task({ id: "a", title: "A", assigneeId: "lukas" }),
      task({ id: "b", title: "B", assigneeId: "lukas" }),
      task({ id: "c", title: "C", assigneeId: "lukas" }),
    ];
    const rows = views.map((view) => row(view, false));
    const result = nextForPeople({ rows, tasks: views, people });
    expect(column(result, "lukas").tasks.length).toBe(2);
    expect(column(result, "nico").tasks).toEqual([]);
  });

  it("verteilt gemeinsame Aufgaben auf alle, damit niemand leer bleibt", () => {
    const views = ["a", "b", "c"].map((id) => task({ id, title: id }));
    const rows = views.map((view) => row(view, true));
    const result = nextForPeople({ rows, tasks: views, people });
    expect(result.map((entry) => entry.tasks.length)).toEqual([1, 1, 1]);
  });

  it("verteilt fünf Pflicht-Aufgaben als 2, 2, 1", () => {
    const views = ["a", "b", "c", "d", "e"].map((id) => task({ id, title: id }));
    const rows = views.map((view) => row(view, true));
    const result = nextForPeople({ rows, tasks: views, people });
    expect(result.map((entry) => entry.must)).toEqual([2, 2, 1]);
    expect(result.map((entry) => entry.personId)).toEqual(["nico", "selina", "lukas"]);
  });

  it("lässt eine Person ohne Aufgabe leer", () => {
    const views = [task({ id: "a", title: "A", assigneeId: "nico" })];
    const result = nextForPeople({ rows: [row(views[0], true)], tasks: views, people });
    expect(column(result, "lukas").tasks).toEqual([]);
  });
});
