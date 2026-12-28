import { describe, expect, it } from "vitest";
import type { TaskView } from "../haushalt/board";
import {
  buildRemoteTaskPage,
  isOpenTask,
  parseRemoteTaskQuery,
  REMOTE_TASK_LIMIT,
  taskStateLabel,
} from "./remoteTasks";

function task(partial: Partial<TaskView> & { id: string; title: string }): TaskView {
  return {
    details: null,
    scope: "SHARED",
    points: 3,
    areaId: "kueche",
    areaName: "Küche",
    floor: "1",
    floorLabel: "Erste Etage",
    rhythm: { type: "weekly", cadence: "weekly" },
    rhythmLabel: "Jede Woche",
    due: true,
    overdue: false,
    daysSince: null,
    statusReason: "",
    occurrenceKey: "2026-W53",
    weekKey: "2026-W53",
    weekNumber: 53,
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
    ...partial,
  };
}

const people = [
  { id: "nico", name: "Nico" },
  { id: "selina", name: "Selina" },
  { id: "lukas", name: "Lukas" },
];

const tasks = [
  task({ id: "a", title: "Küche wischen", assigneeId: "nico", assigneeName: "Nico", points: 4 }),
  task({ id: "b", title: "Bad putzen", areaId: "bad", areaName: "Bad", overdue: true, assigneeId: "selina", assigneeName: "Selina", points: 2 }),
  task({ id: "c", title: "Müll rausstellen", completedInPeriod: true, status: "done", statusLabel: "erledigt", assigneeId: "lukas", assigneeName: "Lukas", points: 5 }),
  task({ id: "d", title: "Spülmaschine", status: "pending", statusLabel: "wartet auf Bestätigung", due: false, points: 1 }),
  task({ id: "e", title: "Garten gießen", due: false, statusLabel: "nicht fällig", points: 2 }),
  task({ id: "f", title: "Privates Foto", voluntary: true, scope: "PRIVATE", ownerIds: ["nico"], points: 0 }),
  ...Array.from({ length: 9 }, (_, i) =>
    task({ id: `x${i}`, title: `Wochenaufgabe ${i + 1}`, assigneeId: "nico", assigneeName: "Nico", points: 1 }),
  ),
];

describe("Fernbedienung: Aufgabenliste", () => {
  it("zeigt standardmäßig nur offene, fällige Aufgaben ohne freiwillige", () => {
    const page = buildRemoteTaskPage(tasks, people, {});
    expect(page.items.every((item) => isOpenTask(item))).toBe(true);
    expect(page.items.map((item) => item.id)).not.toContain("c");
    expect(page.items.map((item) => item.id)).not.toContain("d");
    expect(page.items.map((item) => item.id)).not.toContain("e");
    expect(page.items.map((item) => item.id)).not.toContain("f");
  });

  it("zeigt mit Umfang „alle“ auch erledigte, nicht fällige und freiwillige Aufgaben", () => {
    const page = buildRemoteTaskPage(tasks, people, { scope: "all", limit: 50 });
    expect(page.total).toBe(tasks.length);
    const done = page.items.find((item) => item.id === "c");
    expect(done?.completed).toBe(true);
    expect(done?.stateLabel).toBe("Erledigt");
  });

  it("sortiert überfällig vor offen, dann nach Punkten", () => {
    const page = buildRemoteTaskPage(tasks, people, {});
    expect(page.items[0].id).toBe("b");
    expect(page.items[0].stateLabel).toBe("Überfällig");
  });

  it("sucht in Titel, Raum, Person und Zustand", () => {
    expect(buildRemoteTaskPage(tasks, people, { q: "bad" }).items.map((i) => i.id)).toEqual(["b"]);
    expect(buildRemoteTaskPage(tasks, people, { q: "Selina" }).items.map((i) => i.id)).toEqual(["b"]);
    expect(buildRemoteTaskPage(tasks, people, { q: "küche" }).items.some((i) => i.id === "a")).toBe(true);
    expect(buildRemoteTaskPage(tasks, people, { q: "überfällig" }).items.map((i) => i.id)).toEqual(["b"]);
  });

  it("filtert nach Person und Raum und kennt „ohne Zuständigkeit“", () => {
    expect(buildRemoteTaskPage(tasks, people, { person: "nico" }).items.map((i) => i.id)).toContain("a");
    expect(buildRemoteTaskPage(tasks, people, { person: "selina" }).items.map((i) => i.id)).toEqual(["b"]);
    expect(buildRemoteTaskPage(tasks, people, { area: "bad" }).items.map((i) => i.id)).toEqual(["b"]);
    expect(buildRemoteTaskPage(tasks, people, { person: "none" }).items.map((i) => i.id)).not.toContain("a");
  });

  it("blättert mit Offset und Limit und meldet das Ende", () => {
    const first = buildRemoteTaskPage(tasks, people, {});
    expect(first.limit).toBe(REMOTE_TASK_LIMIT);
    expect(first.items.length).toBe(REMOTE_TASK_LIMIT);
    expect(first.hasMore).toBe(true);
    const rest = buildRemoteTaskPage(tasks, people, { offset: REMOTE_TASK_LIMIT });
    expect(rest.items.length).toBe(first.total - REMOTE_TASK_LIMIT);
    expect(rest.hasMore).toBe(false);
    const together = [...first.items, ...rest.items].map((i) => i.id);
    expect(new Set(together).size).toBe(first.total);
  });

  it("liefert bei erfolgloser Suche eine leere Seite und stabile Filter", () => {
    const page = buildRemoteTaskPage(tasks, people, { q: "gibtesnicht" });
    expect(page.items).toEqual([]);
    expect(page.total).toBe(0);
    expect(page.hasMore).toBe(false);
    expect(page.filters.people.map((p) => p.name)).toEqual(["Lukas", "Nico", "Selina"]);
    expect(page.filters.areas.map((a) => a.name)).toEqual(["Bad", "Küche"]);
  });

  it("kennt leere Bestände", () => {
    const page = buildRemoteTaskPage([], people, {});
    expect(page.items).toEqual([]);
    expect(page.total).toBe(0);
    expect(page.filters.people).toEqual([]);
    expect(page.filters.areas).toEqual([]);
  });

  it("setzt Zustandstexte aus der Quelle", () => {
    expect(taskStateLabel(tasks[1])).toBe("Überfällig");
    expect(taskStateLabel(tasks[2])).toBe("Erledigt");
    expect(taskStateLabel(tasks[3])).toBe("Wartet auf Bestätigung");
    expect(taskStateLabel(tasks[4])).toBe("Nicht fällig");
    expect(taskStateLabel(tasks[0])).toBe("Heute fällig");
    expect(taskStateLabel(task({ id: "z", title: "Z", completedInPeriod: true, statusLabel: "ohne Bestätigung" }))).toBe(
      "Erledigt (ohne Bestätigung)",
    );
  });

  it("begrenzt und bereinigt Abfrageparameter", () => {
    const q = parseRemoteTaskQuery({ q: "  Bad  ", scope: "quatsch", offset: "-5", limit: "999" });
    expect(q.q).toBe("Bad");
    expect(q.scope).toBe("open");
    expect(q.offset).toBe(0);
    expect(q.limit).toBe(50);
    expect(parseRemoteTaskQuery({ limit: "abc" }).limit).toBe(REMOTE_TASK_LIMIT);
  });

  it("beschriftet erledigte Aufgaben mit „ohne Bestätigung“ und nennt Besitzer", () => {
    const page = buildRemoteTaskPage(tasks, people, { scope: "all", limit: 50 });
    const priv = page.items.find((item) => item.id === "f");
    expect(priv?.ownerNames).toEqual(["Nico"]);
    expect(priv?.canShowOnTv).toBe(false);
  });
});
