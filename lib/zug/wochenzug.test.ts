import { describe, expect, it } from "vitest";
import catalogJson from "../../data/tasks.json";
import { PRIVATE_TASK_OWNER_OVERRIDES, type Catalog } from "../catalog";
import type { Viewer } from "../access";
import { addDays, weekKeyOf, type DayKey } from "../date";
import type { PersonRecord, Snapshot, TaskRecord } from "../types";
import { buildTaskViews, buildWeekView } from "../haushalt/board";
import { deviceRotationForWeek } from "../haushalt/deviceRotation";
import {
  computeWeekDraw,
  isDrawTask,
  previousWeekKeys,
  weekDrawSeed,
  type DrawHistoryWeek,
} from "./fairness";
import {
  activeRun,
  canStartWeekDraw,
  createMemoryWeekDrawStore,
  nextDrawRun,
  startWeekDraw,
} from "./store";
import { buildZugView, drawAssigneeMap, type WeekDrawRecord } from "./view";

const catalog = catalogJson as unknown as Catalog;

// Zwölf aufeinander folgende Montage ab Januar 2026.
const MONDAYS: DayKey[] = Array.from({ length: 12 }, (_, index) =>
  addDays("2026-01-05", index * 7),
);

const RESIDENTS = ["nico", "selina", "lukas"];

function catalogRecords(): { people: PersonRecord[]; tasks: TaskRecord[] } {
  const people: PersonRecord[] = catalog.people.map((person, index) => ({
    id: person.id,
    name: person.name,
    role: "ADMIN",
    rotationOrder: index,
    active: true,
  }));
  const areaById = new Map(catalog.areas.map((area) => [area.id, area]));
  const tasks: TaskRecord[] = catalog.tasks.map((task, index) => {
    const area = areaById.get(task.area);
    let ownerIds: string[] = [];
    if (task.scope === "private") {
      ownerIds =
        area && area.owner && area.owner.length > 0
          ? area.owner
          : (PRIVATE_TASK_OWNER_OVERRIDES[task.id] ?? []);
    }
    return {
      id: task.id,
      areaId: task.area,
      scope: task.scope === "private" ? "PRIVATE" : "SHARED",
      title: task.title,
      details: task.details ?? null,
      points: task.points,
      mandatory: task.mandatory !== false,
      rhythm: task.rhythm as unknown as TaskRecord["rhythm"],
      ownerIds,
      sortOrder: index,
    };
  });
  return { people, tasks };
}

function residentViewer(personId = "nico"): Viewer {
  return {
    kind: "family",
    personId,
    name: personId === "nico" ? "Nico" : personId,
    role: "ADMIN",
    adult: true,
    canConfirm: true,
    earnsPoints: true,
    getsReminders: true,
    expiresAt: null,
  };
}

function roleViewer(role: "FAMILY" | "FRIEND" | "TV"): Viewer {
  return { ...(residentViewer() as Extract<Viewer, { kind: "family" }>), role };
}

function guestViewer(): Viewer {
  return {
    kind: "guest",
    role: "GUEST",
    expiresAt: Date.now() + 60_000,
    sessionId: "guest-1",
  };
}

function sharedOf(record: { assignments: { taskId: string; personId: string; scope: string }[] }) {
  return record.assignments.filter((entry) => entry.scope === "SHARED");
}

function snapshotWith(tasks: TaskRecord[]): Snapshot {
  const { people } = catalogRecords();
  return {
    dayKey: MONDAYS[0],
    people,
    pauses: [],
    areas: catalog.areas.map((area, index) => ({
      id: area.id,
      name: area.name,
      floor: area.floor,
      floorOrder: Number(area.floor) || 0,
      type: area.type === "private" ? "PRIVATE" : "SHARED",
      ownerIds: area.owner ?? [],
      sortOrder: index,
    })),
    tasks,
    completions: [],
    onUseRequests: [],
  };
}

describe("Wochenzug: faire Verteilung", () => {
  it("wählt nur Wochenaufgaben: wöchentlich oder Wochenrotation", () => {
    const { tasks } = catalogRecords();
    const weekly = tasks.filter(isDrawTask);
    expect(weekly.length).toBeGreaterThan(0);
    for (const task of weekly) {
      expect(["weekly", "weekly_rotation"]).toContain(task.rhythm.type);
    }
    // Tägliche Aufgaben und Einmal-Aufgaben werden nicht gezogen.
    expect(weekly.some((task) => task.rhythm.type === "daily")).toBe(false);
    expect(weekly.some((task) => task.rhythm.type === "on_use")).toBe(false);
  });

  it("verteilt über zwölf Wochen fair: Punkteabstand klein, keine Wiederholung, private bleibt privat", async () => {
    const { people, tasks } = catalogRecords();
    const sharedTasks = tasks.filter((task) => isDrawTask(task) && task.scope === "SHARED");
    const privateTasks = tasks.filter((task) => isDrawTask(task) && task.scope === "PRIVATE");
    const ownerById = new Map(privateTasks.map((task) => [task.id, task.ownerIds]));

    const history: DrawHistoryWeek[] = [];
    let firstSpread = 0;
    let firstPoints: Record<string, number> = {};

    for (const [index, dayKey] of MONDAYS.entries()) {
      const weekKey = weekKeyOf(dayKey);
      const { prevWeekKey, prevTwoWeekKeys } = previousWeekKeys(dayKey);
      const computed = computeWeekDraw({
        weekKey,
        run: 1,
        people,
        tasks,
        history,
        prevWeekKey,
        prevTwoWeekKeys,
      });

      // Jede gemeinsame Wochenaufgabe genau einmal, nur an Bewohner.
      const shared = computed.assignments.filter((entry) => entry.scope === "SHARED");
      expect(shared.map((entry) => entry.taskId).sort()).toEqual(
        sharedTasks.map((task) => task.id).sort(),
      );
      for (const entry of shared) expect(RESIDENTS).toContain(entry.personId);

      // Private Aufgaben bleiben bei den Besitzern ihres Bereichs.
      const privateAssigned = computed.assignments.filter((entry) => entry.scope === "PRIVATE");
      for (const entry of privateAssigned) {
        expect(ownerById.get(entry.taskId)).toContain(entry.personId);
      }
      for (const task of privateTasks) {
        for (const owner of task.ownerIds) {
          expect(
            privateAssigned.some((entry) => entry.taskId === task.id && entry.personId === owner),
          ).toBe(true);
        }
      }

      // Punkte: Abstand höchstens eine schwere Aufgabe (5 Punkte).
      expect(computed.spread).toBeLessThanOrEqual(5);
      const values = RESIDENTS.map((id) => computed.pointsByPerson[id]);
      expect(Math.max(...values) - Math.min(...values)).toBe(computed.spread);

      // Niemand bekommt dieselbe gemeinsame Aufgabe in zwei Wochen nacheinander.
      if (index > 0) {
        const previous = history.find((week) => week.weekKey === prevWeekKey);
        const previousTwo = history.find((week) => week.weekKey === prevTwoWeekKeys[1]);
        for (const entry of shared) {
          for (const week of [previous, previousTwo]) {
            if (!week) continue;
            const had = week.assignments.some(
              (old) =>
                old.scope === "SHARED" &&
                old.personId === entry.personId &&
                old.taskId === entry.taskId,
            );
            expect(had).toBe(false);
          }
        }
        expect(computed.repeats).toBe(0);
      } else {
        firstSpread = computed.spread;
        firstPoints = computed.pointsByPerson;
      }

      history.push({
        weekKey,
        assignments: computed.assignments.map((entry) => ({
          taskId: entry.taskId,
          personId: entry.personId,
          points: entry.points,
          scope: entry.scope,
        })),
      });
    }

    // Mit dem Katalog sind die Punkte sogar exakt gleich (je 15).
    expect(firstSpread).toBe(0);
    expect(firstPoints).toEqual({ nico: 15, selina: 15, lukas: 15 });
  });

  it("gleiche Woche und gleicher Lauf ergeben immer dieselbe Verteilung", () => {
    const { people, tasks } = catalogRecords();
    const dayKey = MONDAYS[0];
    const weekKey = weekKeyOf(dayKey);
    const { prevWeekKey, prevTwoWeekKeys } = previousWeekKeys(dayKey);
    const input = {
      weekKey,
      run: 1,
      people,
      tasks,
      history: [],
      prevWeekKey,
      prevTwoWeekKeys,
    };
    const first = computeWeekDraw(input);
    const second = computeWeekDraw({ ...input });
    expect(second).toEqual(first);
    expect(first.seed).toBe(weekDrawSeed(weekKey, 1));
    expect(weekDrawSeed(weekKey, 1)).not.toBe(weekDrawSeed(weekKey, 2));
    // Neustart (Lauf 2) hat einen eigenen festen Startwert, bleibt aber ebenso stabil.
    expect(computeWeekDraw({ ...input, run: 2 })).toEqual(computeWeekDraw({ ...input, run: 2 }));
  });

  it("wer letzte Woche viel hatte, bekommt diese Woche weniger", () => {
    const { people, tasks } = catalogRecords();
    const dayKey = MONDAYS[1];
    const weekKey = weekKeyOf(dayKey);
    const { prevWeekKey, prevTwoWeekKeys } = previousWeekKeys(dayKey);
    // Vorwoche: Nico hatte 8 Punkte mehr als die anderen (fiktive Last).
    const history: DrawHistoryWeek[] = [
      {
        weekKey: prevWeekKey,
        assignments: [
          { taskId: "w-kueche", personId: "nico", points: 12, scope: "SHARED" },
          { taskId: "w-wohnzimmer", personId: "selina", points: 4, scope: "SHARED" },
          { taskId: "w-flur", personId: "lukas", points: 4, scope: "SHARED" },
        ],
      },
    ];
    const computed = computeWeekDraw({
      weekKey,
      run: 1,
      people,
      tasks,
      history,
      prevWeekKey,
      prevTwoWeekKeys,
    });
    expect(computed.spread).toBeLessThanOrEqual(5);
    expect(computed.pointsByPerson.nico).toBeLessThan(computed.pointsByPerson.selina);
    expect(computed.pointsByPerson.nico).toBeLessThan(computed.pointsByPerson.lukas);
  });

  it("lässt die feste Geräte-Rotation unangetastet", () => {
    const { people, tasks } = catalogRecords();
    const before = MONDAYS.map((dayKey) => deviceRotationForWeek(dayKey));
    const dayKey = MONDAYS[0];
    const { prevWeekKey, prevTwoWeekKeys } = previousWeekKeys(dayKey);
    const computed = computeWeekDraw({
      weekKey: weekKeyOf(dayKey),
      run: 1,
      people,
      tasks,
      history: [],
      prevWeekKey,
      prevTwoWeekKeys,
    });
    const after = MONDAYS.map((dayKey) => deviceRotationForWeek(dayKey));
    expect(after).toEqual(before);
    // Die Aufgaben des Zugs sind keine Gerätedienste.
    const dutyIds = new Set(catalog.deviceRotation?.duties.map((duty) => duty.id) ?? []);
    for (const entry of computed.assignments) {
      expect(dutyIds.has(entry.taskId)).toBe(false);
    }
    // Erste Woche (KW 2): Spülmaschine Selina, Waschmaschine Lukas, frei Nico.
    expect(before[0].entries.map((entry) => entry.personId)).toEqual(["selina", "lukas"]);
    expect(before[0].free.personId).toBe("nico");
  });

  it("die gespeicherte Verteilung bestimmt /woche und /haus, nicht die alte Rotation", () => {
    const { people, tasks } = catalogRecords();
    const dayKey = MONDAYS[0];
    const { prevWeekKey, prevTwoWeekKeys } = previousWeekKeys(dayKey);
    const computed = computeWeekDraw({
      weekKey: weekKeyOf(dayKey),
      run: 1,
      people,
      tasks,
      history: [],
      prevWeekKey,
      prevTwoWeekKeys,
    });
    const snapshot = snapshotWith(tasks);
    const withoutDraw = buildTaskViews(snapshot);
    const kitchenBefore = withoutDraw.find((task) => task.id === "w-kueche");
    // Ohne Zug gilt die alte Wochenrotation (KW 2 → Selina für alle).
    expect(kitchenBefore?.assigneeName).toBe("Selina");

    const map: Record<string, string> = {};
    for (const entry of computed.assignments) {
      if (entry.scope === "SHARED") map[entry.taskId] = entry.personId;
    }
    const withDraw = buildTaskViews(snapshot, map);
    for (const entry of computed.assignments.filter((item) => item.scope === "SHARED")) {
      const view = withDraw.find((task) => task.id === entry.taskId);
      expect(view?.assigneeId).toBe(entry.personId);
    }
    const week = buildWeekView(snapshot, map);
    const nico = week.groups.find((group) => group.personId === "nico");
    const nicoShared = (nico?.tasks ?? []).filter((task) => task.scope === "SHARED");
    expect(nicoShared.length).toBeGreaterThan(0);
    // Die Geräte-Rotation bleibt in der Woche gleich.
    expect(deviceRotationForWeek(dayKey).cycleIndex).toBe(1);
  });
});

describe("Wochenzug: Speicherung und Rechte", () => {
  it("speichert Lauf 1, erlaubt einmal einen Neustart mit Lauf 2 und überschreibt nichts", async () => {
    const { people, tasks } = catalogRecords();
    const store = createMemoryWeekDrawStore();
    const dayKey = MONDAYS[0];

    const first = await startWeekDraw({
      store,
      viewer: residentViewer("nico"),
      confirm: true,
      dayKey,
      people,
      tasks,
      now: () => "2026-01-05T18:00:00.000Z",
    });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.record.run).toBe(1);
    expect(first.record.createdBy).toBe("nico");
    expect(store.records).toHaveLength(1);
    expect(first.record.assignments.length).toBeGreaterThan(0);

    const second = await startWeekDraw({
      store,
      viewer: residentViewer("selina"),
      confirm: true,
      dayKey,
      people,
      tasks,
      now: () => "2026-01-06T18:00:00.000Z",
    });
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    expect(second.record.run).toBe(2);
    expect(second.record.createdBy).toBe("selina");

    // Der alte Lauf bleibt erhalten und unverändert.
    expect(store.records).toHaveLength(2);
    expect(store.records[0]).toEqual(first.record);
    expect(activeRun(store.records)?.run).toBe(2);
    expect(second.record.id).not.toBe(first.record.id);

    // Ein dritter Lauf in derselben Woche ist gesperrt.
    const third = await startWeekDraw({
      store,
      viewer: residentViewer("lukas"),
      confirm: true,
      dayKey,
      people,
      tasks,
    });
    expect(third.ok).toBe(false);
    if (third.ok) return;
    expect(third.status).toBe(409);
    expect(store.records).toHaveLength(2);
    expect(nextDrawRun([{ run: 1 }, { run: 2 }])).toEqual({ ok: false });

    // Nächste Woche beginnt wieder bei Lauf 1 und kennt die Vorwoche.
    const nextWeek = await startWeekDraw({
      store,
      viewer: residentViewer("nico"),
      confirm: true,
      dayKey: MONDAYS[1],
      people,
      tasks,
    });
    expect(nextWeek.ok).toBe(true);
    if (!nextWeek.ok) return;
    expect(nextWeek.record.run).toBe(1);
    expect(nextWeek.record.weekKey).toBe(weekKeyOf(MONDAYS[1]));
    expect(store.records).toHaveLength(3);
  });

  it("startet nur nach klarer Bestätigung", async () => {
    const { people, tasks } = catalogRecords();
    const store = createMemoryWeekDrawStore();
    const denied = await startWeekDraw({
      store,
      viewer: residentViewer("nico"),
      confirm: false,
      dayKey: MONDAYS[0],
      people,
      tasks,
    });
    expect(denied.ok).toBe(false);
    if (denied.ok) return;
    expect(denied.status).toBe(400);
    expect(store.records).toHaveLength(0);
  });

  it("startet nur durch Bewohner, nie durch Gast, Familie, Freund oder TV", async () => {
    const { people, tasks } = catalogRecords();
    for (const viewer of [null, guestViewer(), roleViewer("FAMILY"), roleViewer("FRIEND"), roleViewer("TV")]) {
      expect(canStartWeekDraw(viewer)).toBe(false);
      const store = createMemoryWeekDrawStore();
      const result = await startWeekDraw({
        store,
        viewer,
        confirm: true,
        dayKey: MONDAYS[0],
        people,
        tasks,
      });
      expect(result.ok).toBe(false);
      if (result.ok) return;
      expect(result.status).toBe(403);
      expect(store.records).toHaveLength(0);
    }
    expect(canStartWeekDraw(residentViewer("lukas"))).toBe(true);
  });

  it("baut aus dem gespeicherten Lauf die Anzeige mit Punkten und Gerätediensten", async () => {
    const { people, tasks } = catalogRecords();
    const store = createMemoryWeekDrawStore();
    const dayKey = MONDAYS[0];
    const started = await startWeekDraw({
      store,
      viewer: residentViewer("nico"),
      confirm: true,
      dayKey,
      people,
      tasks,
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const record: WeekDrawRecord = started.record;
    const view = buildZugView({
      dayKey,
      people,
      draw: record,
      runsUsed: started.runsUsed,
    });
    expect(view.weekKey).toBe(weekKeyOf(dayKey));
    expect(view.run).toBe(1);
    expect(view.runsUsed).toBe(1);
    expect(view.canRestart).toBe(true);
    expect(view.people.map((person) => person.personId)).toEqual(RESIDENTS);
    expect(view.people.map((person) => person.points)).toEqual([15, 15, 15]);
    expect(view.spread).toBe(0);
    // Gerätedienste kommen unverändert aus deviceRotation.
    const rotation = deviceRotationForWeek(dayKey);
    for (const person of view.people) {
      const entry = rotation.entries.find((item) => item.personId === person.personId);
      expect(person.duty).toBe(entry ? entry.dutyName : "Frei");
    }
    // Gemeinsame Zuteilungen als Karte für /woche und /haus.
    const map = drawAssigneeMap(record);
    expect(Object.keys(map).length).toBe(
      record.assignments.filter((entry) => entry.scope === "SHARED").length,
    );
    for (const entry of record.assignments.filter((item) => item.scope === "PRIVATE")) {
      expect(map[entry.taskId]).toBeUndefined();
    }
  });
});
