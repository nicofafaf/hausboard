import { describe, expect, it } from "vitest";
import {
  buildFairness,
  dueRank,
  groupOpenTasks,
  openSinceLabel,
  openTaskRows,
  splitByPoints,
} from "./fairness";
import type { TaskView } from "./board";
import type { CompletionRecord, PersonRecord } from "../types";

const DAY = "2026-12-12"; // Samstag, KW 50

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

function completion(personId: string, points: number, completedOn = DAY): CompletionRecord {
  return {
    id: `${personId}-${completedOn}-${points}`,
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

describe("Fairness", () => {
  it("summiert die Punkte je Person", () => {
    const fairness = buildFairness(
      people,
      [completion("nico", 5), completion("nico", 3), completion("selina", 5), completion("lukas", 1)],
      [],
      DAY,
    );
    expect(fairness.people.map((row) => row.points)).toEqual([8, 5, 1]);
    expect(fairness.totalPoints).toBe(14);
  });

  it("verteilt die Erwartung gleichmäßig auf drei", () => {
    const fairness = buildFairness(
      people,
      [completion("nico", 5), completion("selina", 4)],
      [task({ points: 3 })],
      DAY,
    );
    expect(fairness.totalPoints).toBe(12);
    expect(fairness.expectation).toBe(4);
    expect(fairness.people.map((row) => row.percent)).toEqual([1.25, 1, 0]);
    expect(fairness.people.map((row) => row.above)).toEqual([true, true, false]);
  });

  it("rechnet nur fällige Aufgaben dieser Woche mit ihren Punkten", () => {
    const fairness = buildFairness(
      people,
      [],
      [
        task({ id: "due", points: 5 }),
        task({ id: "spaeter", points: 5, due: false }),
        task({ id: "fertig", points: 5, completedInPeriod: true }),
        task({ id: "frei", points: 5, voluntary: true }),
        task({ id: "null", points: 0 }),
      ],
      DAY,
    );
    expect(fairness.totalPoints).toBe(5);
    expect(fairness.expectation).toBeCloseTo(5 / 3);
  });

  it("nennt die Person, die noch nichts gemacht hat", () => {
    const fairness = buildFairness(people, [completion("nico", 5), completion("selina", 5)], [], DAY);
    expect(fairness.sentence).toBe("Lukas hat diese Woche noch nichts gemacht.");
  });

  it("sagt, wenn alle ihren Anteil haben", () => {
    const fairness = buildFairness(
      people,
      [completion("nico", 3), completion("selina", 3), completion("lukas", 3)],
      [],
      DAY,
    );
    expect(fairness.sentence).toBe("Alle haben ihren Anteil geschafft.");
  });

  it("zählt nur bestätigte Erledigungen der Woche", () => {
    const pending = { ...completion("lukas", 5), status: "PENDING" };
    const lastWeek = completion("nico", 5, "2026-12-05");
    const fairness = buildFairness(people, [completion("selina", 3), pending, lastWeek], [], DAY);
    expect(fairness.people.map((row) => row.points)).toEqual([0, 3, 0]);
  });
});

describe("Offene Aufgaben", () => {
  it("sortiert überfällig vor heute vor morgen", () => {
    const rows = openTaskRows(
      [
        task({ id: "morgen", title: "Morgen", due: false, dueOn: "2026-12-13" }),
        task({ id: "heute", title: "Heute" }),
        task({ id: "alt", title: "Alt", overdue: true, daysSince: 9 }),
      ],
      DAY,
    );
    expect(rows.map((row) => row.task.id)).toEqual(["alt", "heute", "morgen"]);
    expect(rows.map((row) => row.rank)).toEqual([0, 1, 2]);
  });

  it("lässt erledigte und freiwillige Aufgaben weg", () => {
    const rows = openTaskRows(
      [
        task({ id: "fertig", completedInPeriod: true }),
        task({ id: "frei", voluntary: true }),
        task({ id: "offen" }),
      ],
      DAY,
    );
    expect(rows.map((row) => row.task.id)).toEqual(["offen"]);
  });

  it("trennt Aufgaben ohne Punkte in eine eigene Zeile", () => {
    const { scored, zero } = splitByPoints(
      openTaskRows([task({ id: "leer", points: 0 }), task({ id: "voll", points: 3 })], DAY),
    );
    expect(scored.map((row) => row.task.id)).toEqual(["voll"]);
    expect(zero.map((row) => row.task.id)).toEqual(["leer"]);
  });

  it("zählt die Stufen richtig", () => {
    expect(dueRank(task({ overdue: true }), DAY)).toBe(0);
    expect(dueRank(task({}), DAY)).toBe(1);
    expect(dueRank(task({ due: false, dueOn: "2026-12-13" }), DAY)).toBe(2);
    expect(dueRank(task({ due: false }), DAY)).toBe(3);
  });

  it("schreibt „seit wann offen“ in Worten", () => {
    expect(openSinceLabel(0)).toBe("seit heute");
    expect(openSinceLabel(1)).toBe("seit gestern");
    expect(openSinceLabel(3)).toBe("seit 3 Tagen");
    expect(openSinceLabel(null)).toBe("neu");
  });

  it("gruppiert heute fällig, diese Woche, später und ohne Punkte", () => {
    const groups = groupOpenTasks(
      [
        task({ id: "weekly", title: "Woche", points: 5, rhythm: { type: "weekly" } }),
        task({
          id: "overdue",
          title: "Alt",
          points: 5,
          overdue: true,
          rhythm: { type: "weekly_rotation" },
        }),
        task({
          id: "interval",
          title: "Intervall",
          points: 3,
          rhythm: { type: "every_2_weeks" },
        }),
        task({
          id: "tomorrow",
          title: "Morgen",
          points: 3,
          due: false,
          dueOn: "2026-12-13",
          rhythm: { type: "once", dueOn: "2026-12-13" },
        }),
        task({
          id: "later",
          title: "Später",
          points: 5,
          due: false,
          rhythm: { type: "semiannual" },
        }),
        task({ id: "zero", title: "Null", points: 0, rhythm: { type: "daily" } }),
        task({ id: "done", title: "Fertig", completedInPeriod: true }),
        task({ id: "frei", title: "Frei", points: 0, voluntary: true }),
        task({ id: "pending", title: "Wartet", points: 5, due: false, status: "pending" }),
      ],
      DAY,
    );
    expect(groups.today.map((row) => row.task.id)).toEqual(["overdue", "interval"]);
    expect(groups.week.map((row) => row.task.id)).toEqual(["weekly", "tomorrow"]);
    expect(groups.later.map((row) => row.task.id)).toEqual(["later"]);
    expect(groups.zero.map((row) => row.task.id)).toEqual(["zero"]);
  });
});
