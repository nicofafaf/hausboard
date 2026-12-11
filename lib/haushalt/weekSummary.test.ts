import { describe, expect, it } from "vitest";
import type { CompletionRecord, PersonRecord } from "../types";
import type { TaskView } from "./board";
import { buildWeekSummary } from "./weekSummary";

const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: false },
];

function completion(
  id: string,
  personId: string,
  completedOn: string,
  points = 5,
  status = "CONFIRMED",
): CompletionRecord {
  return {
    id,
    taskId: `t-${id}`,
    personId,
    completedOn,
    weekKey: "2026-W50",
    occurrenceKey: completedOn,
    points,
    source: "NORMAL",
    status,
    createdAt: `${completedOn}T10:00:00.000Z`,
  };
}

function task(title: string, due: boolean, completedInPeriod: boolean): TaskView {
  return {
    id: title,
    title,
    details: null,
    scope: "SHARED",
    points: 5,
    areaId: "a",
    areaName: "Küche",
    floor: "0",
    floorLabel: "Unterste Etage",
    rhythm: { type: "weekly" },
    rhythmLabel: "wöchentlich",
    due,
    overdue: false,
    daysSince: 0,
    statusReason: "",
    occurrenceKey: title,
    weekKey: "2026-W50",
    weekNumber: 50,
    voluntary: false,
    statusLabel: "offen",
    completedInPeriod,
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
  };
}

describe("Wochenrückblick", () => {
  it("zählt nur die laufende Woche und aktive Personen", () => {
    const summary = buildWeekSummary({
      dayKey: "2026-12-11",
      people,
      tasks: [],
      completions: [
        completion("a", "nico", "2026-12-07", 10),
        completion("b", "nico", "2026-12-08", 5),
        completion("c", "selina", "2026-12-10", 5),
        completion("alt", "nico", "2026-12-06", 99),
        completion("inaktiv", "lukas", "2026-12-09", 99),
        completion("offen", "selina", "2026-12-11", 99, "PENDING"),
      ],
      jokers: [],
    });
    expect(summary.from).toBe("2026-12-07");
    expect(summary.totalPoints).toBe(20);
    expect(summary.totalCount).toBe(3);
    expect(summary.people.map((person) => person.name)).toEqual(["Nico", "Selina"]);
  });

  it("nennt den besten Tag und löst Gleichstand nach Datum", () => {
    const summary = buildWeekSummary({
      dayKey: "2026-12-11",
      people,
      tasks: [],
      completions: [
        completion("a", "nico", "2026-12-08"),
        completion("b", "nico", "2026-12-08"),
        completion("c", "selina", "2026-12-09"),
        completion("d", "selina", "2026-12-09"),
      ],
      jokers: [],
    });
    expect(summary.bestDay).toMatchObject({ dayKey: "2026-12-08", count: 2 });
    expect(summary.bestDay?.label).toBe("Di, 08.12.");
  });

  it("findet, was am häufigsten liegen blieb", () => {
    const summary = buildWeekSummary({
      dayKey: "2026-12-11",
      people,
      tasks: [
        task("Küche wischen", true, false),
        task("Küche wischen", true, false),
        task("Bad putzen", true, false),
        task("Flur saugen", true, true),
        task("Bettwäsche", false, false),
      ],
      completions: [],
      jokers: [],
    });
    expect(summary.left[0]).toEqual({ title: "Küche wischen", count: 2 });
    expect(summary.left).toHaveLength(2);
  });

  it("zählt nur Joker der Woche und formuliert einen Satz", () => {
    const summary = buildWeekSummary({
      dayKey: "2026-12-11",
      people,
      tasks: [],
      completions: [completion("a", "nico", "2026-12-09", 10)],
      jokers: [
        { personId: "nico", usedOn: "2026-12-09" },
        { personId: "selina", usedOn: "2026-12-01" },
      ],
    });
    expect(summary.jokers).toBe(1);
    expect(summary.message).toBe(
      "10 Punkte und 1 erledigtes Ding, am meisten am Mi, 09.12.",
    );
  });

  it("bleibt ohne Einträge ruhig", () => {
    const summary = buildWeekSummary({
      dayKey: "2026-12-11",
      people,
      tasks: [],
      completions: [],
      jokers: [],
    });
    expect(summary.totalCount).toBe(0);
    expect(summary.bestDay).toBeNull();
    expect(summary.message).toBe("Diese Woche ist noch nichts eingetragen.");
  });
});
