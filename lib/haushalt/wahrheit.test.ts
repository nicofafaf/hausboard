import { describe, expect, it } from "vitest";
import { buildWahrheit, openTruth } from "./wahrheit";
import { buildEvening } from "./evening";
import { buildWeekRanking } from "./weekRanking";
import { buildTvHouseView } from "./tvEvening";
import { eveningDraft } from "../push/evening";
import { startTiles, type StartInput } from "../shell/start";
import type { TaskView } from "./board";
import type { CompletionRecord, PersonRecord } from "../types";

const DAY = "2026-12-12"; // Samstag, KW 50
const AFTER = new Date("2026-12-12T19:05:00");

function person(id: string, name: string): PersonRecord {
  return {
    id,
    name,
    role: "FAMILY",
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

function completion(
  personId: string,
  points: number,
  completedOn = DAY,
  status: CompletionRecord["status"] = "CONFIRMED",
): CompletionRecord {
  return {
    id: `${personId}-${completedOn}-${points}-${status}`,
    taskId: "t",
    personId,
    completedOn,
    weekKey: "2026-W50",
    occurrenceKey: "2026-W50",
    points,
    source: "NORMAL",
    guestName: null,
    status,
    reportedAt: null,
    confirmedAt: null,
    confirmedByPersonId: null,
    rejectReason: null,
    createdAt: "2026-12-12T10:00:00.000Z",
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

const people = [person("nico", "Nico"), person("selina", "Selina"), person("lukas", "Lukas")];

// Ein fester Stand: diese Woche zählt, letzte Woche nicht, gemeldet nicht.
const completions: CompletionRecord[] = [
  completion("nico", 5),
  completion("selina", 3),
  completion("lukas", 5, DAY, "PENDING"),
  completion("nico", 5, "2026-12-05"),
];

const tasks: TaskView[] = [
  task({ id: "alt", title: "Alt", points: 3, overdue: true }),
  task({ id: "tag", title: "Tag", points: 1, rhythm: { type: "daily" } }),
  task({ id: "spaeter", title: "Später", points: 5, due: false }),
  task({ id: "frei", title: "Frei", points: 5, voluntary: true }),
  task({ id: "fertig", title: "Fertig", points: 5, completedInPeriod: true }),
];

const wahrheit = buildWahrheit({ people, completions, tasks, dayKey: DAY });

describe("Eine Wahrheit", () => {
  it("zählt nur bestätigte Erledigungen dieser Woche", () => {
    expect(wahrheit.people.map((row) => row.points)).toEqual([5, 3, 0]);
    expect(wahrheit.people.map((row) => row.done)).toEqual([1, 1, 0]);
    expect(wahrheit.weekKey).toBe("2026-W50");
    expect(wahrheit.from).toBe("2026-12-07");
    expect(wahrheit.to).toBe("2026-12-13");
  });

  it("nimmt nur offene, fällige, nicht freiwillige Aufgaben", () => {
    expect(wahrheit.open.count).toBe(2);
    expect(wahrheit.open.points).toBe(4);
    expect(wahrheit.open.overdue).toBe(1);
    expect(wahrheit.open.mustToday).toBe(2);
    expect(wahrheit.open.rows.map((row) => row.id)).toEqual(["alt", "tag"]);
  });

  it("verteilt die Erwartung auf alle aktiven Personen", () => {
    // 8 Punkte erledigt + 4 offen = 12, geteilt durch 3.
    expect(wahrheit.totalPoints).toBe(12);
    expect(wahrheit.expectation).toBe(4);
  });

  it("zählt Sonntag 23:59 mit und Montag 00:00 nicht", () => {
    const sunday = buildWahrheit({
      people,
      completions: [completion("nico", 5, "2026-12-13")],
      tasks: [],
      dayKey: DAY,
    });
    const monday = buildWahrheit({
      people,
      completions: [completion("nico", 5, "2026-12-14")],
      tasks: [],
      dayKey: DAY,
    });
    expect(sunday.people[0].points).toBe(5);
    expect(monday.people[0].points).toBe(0);
  });
});

describe("Alle Ansichten zeigen dieselben Zahlen", () => {
  const haus = wahrheit.people.map((row) => row.points);
  const abend = buildEvening(tasks, AFTER);
  const woche = buildWeekRanking(people, completions, [], DAY);
  const tv = buildTvHouseView({ tasks, people, completions, dayKey: DAY, now: AFTER });
  const startInput: StartInput = {
    dayKey: DAY,
    tasks: [],
    tasksOpen: abend.openCount,
    waste: { label: null, daysUntil: null },
    pendingCount: 0,
    shoppingOpen: 0,
    mealOpen: 0,
    meals: [],
    running: null,
    gameCount: 3,
    evening: { started: abend.started, points: abend.points },
  };
  const start = startTiles(startInput).find((tile) => tile.id === "abend");
  const push = eveningDraft(abend.rows, DAY);

  it("gleiche Punkte je Person in /haus, /woche und TV", () => {
    expect(haus).toEqual([5, 3, 0]);
    expect(woche.rows.map((row) => row.points)).toEqual(haus);
    expect(tv.people.map((row) => row.points)).toEqual(haus);
  });

  it("gleiche offene Zahlen in /abend, Startkachel und Push", () => {
    expect(abend.openCount).toBe(wahrheit.open.count);
    expect(abend.points).toBe(wahrheit.open.points);
    expect(abend.mustCount).toBe(wahrheit.open.mustToday);
    expect(start?.value).toBe(wahrheit.open.points);
    expect(push?.body).toBe("Noch 2 offen. 2 müssen heute weg.");
  });

  it("gleiche Erwartung in /haus und TV", () => {
    expect(tv.people.map((row) => row.expectation)).toEqual(
      wahrheit.people.map((row) => row.expectation),
    );
  });
});

describe("Offene Wahrheit", () => {
  it("zählt überfällig und „muss heute weg“ getrennt", () => {
    const open = openTruth([
      task({ id: "a", overdue: true }),
      task({ id: "b", rhythm: { type: "once" } }),
      task({ id: "c" }),
    ]);
    expect(open.count).toBe(3);
    expect(open.overdue).toBe(1);
    expect(open.mustToday).toBe(2);
  });
});
