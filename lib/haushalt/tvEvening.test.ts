import { describe, expect, it } from "vitest";
import type { TaskView } from "./board";
import { buildEvening } from "./evening";
import {
  STAGE_PAGE_SIZE,
  STAGE_TASKS,
  buildTvHouseView,
  daysAgoLabel,
  daysBetween,
  fitRows,
  pageList,
  rotateList,
  shouldGoFullscreen,
  stageTasks,
  visiblePeople,
} from "./tvEvening";
import type { CompletionRecord, PersonRecord } from "../types";

const DAY = "2026-12-12";
const EVENING = new Date("2026-12-12T19:30:00");
const BEFORE = new Date("2026-12-12T18:30:00");

function person(id: string, name: string): PersonRecord {
  return {
    id,
    name,
    role: "ADMIN",
    rotationOrder: 0,
    active: true,
    canConfirm: true,
    earnsPoints: true,
    getsReminders: true,
    expiresAt: null,
    photo: null,
    avatarSeed: null,
    bodyStyle: null,
    hairStyle: null,
    beardStyle: null,
    browsStyle: null,
  };
}

function task(overrides: Partial<TaskView>): TaskView {
  return {
    id: "t",
    title: "Aufgabe",
    details: null,
    scope: "SHARED",
    points: 3,
    areaId: "bad",
    areaName: "Bad",
    floor: "EG",
    floorLabel: "Erdgeschoss",
    rhythm: { type: "weekly" },
    rhythmLabel: "Wöchentlich",
    due: true,
    overdue: false,
    daysSince: 2,
    statusReason: "",
    occurrenceKey: "2026-W50",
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
  };
}

function completion(personId: string, points: number, completedOn = DAY): CompletionRecord {
  return {
    id: `${personId}-${points}`,
    taskId: "t",
    personId,
    completedOn,
    weekKey: "2026-W50",
    occurrenceKey: "2026-W50",
    points,
    source: "NORMAL",
    guestName: null,
    status: "CONFIRMED",
    reportedAt: null,
    confirmedAt: null,
    confirmedByPersonId: null,
    rejectReason: null,
    createdAt: "2026-12-12T10:00:00.000Z",
  };
}

const people = [person("nico", "Nico"), person("selina", "Selina"), person("lukas", "Lukas")];

describe("TV-Bühne Haushalt", () => {
  it("zählt offen und „muss heute weg“ wie /abend", () => {
    const tasks = [
      task({ id: "a", overdue: true, points: 5 }),
      task({ id: "b", rhythm: { type: "daily" } }),
      task({ id: "c", points: 1 }),
      task({ id: "d", completedInPeriod: true }),
    ];
    const evening = buildEvening(tasks, EVENING);
    const view = buildTvHouseView({ tasks, people, completions: [], dayKey: DAY, now: EVENING });
    expect(view.openCount).toBe(evening.openCount);
    expect(view.mustCount).toBe(evening.mustCount);
    expect(view.sentence).toBe(evening.sentence);
    expect(view.openCount).toBe(3);
    expect(view.mustCount).toBe(2);
  });

  it("zeigt nur, wer diese Woche eine offene Aufgabe hat", () => {
    const tasks = [task({ id: "a", assigneeId: "nico", assigneeName: "Nico", points: 5 })];
    const view = buildTvHouseView({ tasks, people, completions: [], dayKey: DAY, now: EVENING });
    expect(view.stage.map((column) => column.name)).toEqual(["Nico"]);
    expect(view.stage.every((column) => column.tasks.length > 0)).toBe(true);
  });

  it("zeigt nur, wer im Haus wohnt (ADMIN)", () => {
    // Kai ist FRIEND mit rotationOrder 3 und bekommt genug Aufgaben: trotzdem
    // keine Zeile. Nur ADMIN wohnen im Haus.
    const kai = { ...person("kai", "Kai"), role: "FRIEND", rotationOrder: 3 };
    const tasks = Array.from({ length: 12 }, (_, index) => task({ id: `t${index}` }));
    const view = buildTvHouseView({
      tasks,
      people: [...people, kai],
      completions: [],
      dayKey: DAY,
      now: EVENING,
    });
    expect(view.stage.map((column) => column.name)).toEqual(["Nico", "Selina", "Lukas"]);
  });

  it("zeigt niemanden, wenn nichts offen ist", () => {
    const view = buildTvHouseView({ tasks: [], people, completions: [], dayKey: DAY, now: EVENING });
    expect(view.stage).toEqual([]);
  });

  it("nimmt so viele Listenzeilen, wie ganz in die Höhe passen", () => {
    // 480 px Platz, 100 px je Zeile: vier Zeilen, keine halbe.
    expect(fitRows(480, 100, 8)).toBe(4);
    expect(fitRows(499, 100, 8)).toBe(4);
    expect(fitRows(90, 100, 8)).toBe(1);
    // Nie mehr als Aufgaben da sind.
    expect(fitRows(1000, 100, 3)).toBe(3);
    // Kaputte Maße: lieber eine Zeile als keine.
    expect(fitRows(Number.NaN, 100, 5)).toBe(1);
    expect(fitRows(500, 0, 5)).toBe(1);
  });

  it("rückt das Fenster weiter, wenn mehr Personen da sind als Zeilen", () => {
    const list = people; // drei Personen
    expect(visiblePeople(list, 4, 0)).toHaveLength(3);
    const seven = [...list, person("kai", "Kai"), person("kevin", "Kevin"), person("biggi", "Biggi"), person("gregor", "Gregor")];
    const seen = new Set<string>();
    for (let offset = 0; offset < 7; offset += 1) {
      const window = visiblePeople(seven, 4, offset);
      expect(window).toHaveLength(4);
      for (const entry of window) seen.add(entry.id);
    }
    expect(seen.size).toBe(7);
    expect(visiblePeople(seven, 4, 7)).toEqual(visiblePeople(seven, 4, 0));
  });

  it("nimmt überfällige zuerst und höchstens fünf", () => {
    const tasks = Array.from({ length: 8 }, (_, index) =>
      task({ id: `t${index}`, title: `Aufgabe ${index}`, points: 1 }),
    );
    tasks[6] = { ...tasks[6], overdue: true };
    const view = buildTvHouseView({ tasks, people, completions: [], dayKey: DAY, now: EVENING });
    expect(view.tasks).toHaveLength(STAGE_TASKS);
    expect(view.tasks[0].id).toBe("t6");
    expect(view.tasks[0].overdue).toBe(true);
    expect(view.tasks.filter((row) => row.overdue)).toHaveLength(1);
  });

  it("legt höchstens fünf Aufgaben, auch wenn mehr offen sind", () => {
    const rows = Array.from({ length: 9 }, (_, index) => ({
      id: `t${index}`,
      title: `Aufgabe ${index}`,
      areaName: "Bad",
      points: 3,
      overdue: false,
      mustToday: false,
      lastCompletedByName: null,
      lastCompletedOn: null,
    }));
    expect(stageTasks(rows, [], DAY)).toHaveLength(STAGE_TASKS);
  });

  it("teilt das Vollbild in Seiten zu vier", () => {
    const tasks = Array.from({ length: 9 }, (_, index) =>
      task({ id: `t${index}`, title: `Aufgabe ${index}` }),
    );
    const view = buildTvHouseView({ tasks, people, completions: [], dayKey: DAY, now: EVENING });
    expect(STAGE_PAGE_SIZE).toBe(4);
    expect(view.pages.map((page) => page.length)).toEqual([4, 1]);
    expect(pageList([1, 2, 3, 4, 5, 6, 7, 8]).map((page) => page.length)).toEqual([4, 4]);
  });

  it("geht nach 30 Sekunden Ruhe ins Vollbild, aber nicht vor 19:00", () => {
    expect(shouldGoFullscreen({ stage: "haushalt", started: true, idleMs: 29_999 })).toBe(false);
    expect(shouldGoFullscreen({ stage: "haushalt", started: true, idleMs: 30_000 })).toBe(true);
    expect(shouldGoFullscreen({ stage: "haushalt", started: false, idleMs: 60_000 })).toBe(false);
    expect(shouldGoFullscreen({ stage: "essen", started: true, idleMs: 60_000 })).toBe(false);
  });

  it("rückt die Liste mit Umlauf weiter", () => {
    expect(rotateList([1, 2, 3], 0)).toEqual([1, 2, 3]);
    expect(rotateList([1, 2, 3], 1)).toEqual([2, 3, 1]);
    expect(rotateList([1, 2, 3], 4)).toEqual([2, 3, 1]);
    expect(rotateList([], 3)).toEqual([]);
  });

  it("rechnet „zuletzt“ in Tagen", () => {
    expect(daysBetween("2026-12-06", DAY)).toBe(6);
    expect(daysBetween(DAY, DAY)).toBe(0);
    expect(daysAgoLabel(0)).toBe("heute");
    expect(daysAgoLabel(1)).toBe("gestern");
    expect(daysAgoLabel(6)).toBe("vor 6 Tagen");
    expect(daysAgoLabel(null)).toBe("noch nie erledigt");
  });

  it("zeigt vor 19:00 den Startsatz der Bühne", () => {
    const view = buildTvHouseView({
      tasks: [task({})],
      people,
      completions: [],
      dayKey: DAY,
      now: BEFORE,
    });
    expect(view.started).toBe(false);
    expect(view.sentence).toBe("Der Abend startet um 19:00.");
  });

  it("gibt Personen Punkte und Erwartung mit", () => {
    const view = buildTvHouseView({
      tasks: [task({ points: 5 })],
      people,
      completions: [completion("nico", 5)],
      dayKey: DAY,
      now: EVENING,
    });
    expect(view.people.map((row) => row.points)).toEqual([5, 0, 0]);
    expect(view.people[0].expectation).toBeCloseTo(10 / 3);
  });
});
