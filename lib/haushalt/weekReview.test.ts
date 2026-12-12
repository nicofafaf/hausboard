import { describe, expect, it } from "vitest";
import { buildFourWeeks, buildWeekReview, oldestOpen } from "./weekReview";
import type { TaskView } from "./board";
import type { HistoryEntry } from "./history";
import type { PersonRecord } from "../types";

const DAY = "2026-12-12"; // Samstag, KW 50; letzte Woche 07.–13.12. ist KW 49

function person(id: string, name: string): PersonRecord {
  return { id, name, role: "FAMILY", rotationOrder: 0, active: true };
}

function entry(personId: string, points: number, completedOn: string): HistoryEntry {
  return {
    id: `${personId}-${completedOn}-${points}`,
    taskId: "t",
    taskTitle: "Aufgabe",
    areaName: "Bad",
    personId,
    personName: personId,
    completedOn,
    points,
    source: "NORMAL",
    occurrenceKey: completedOn,
    createdAt: `${completedOn}T10:00:00.000Z`,
    scope: "SHARED",
  };
}

function task(id: string, title: string, daysSince: number | null): TaskView {
  return {
    id,
    title,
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
    daysSince,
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
  };
}

const people = [person("nico", "Nico"), person("selina", "Selina"), person("lukas", "Lukas")];

describe("Wochenrückblick", () => {
  it("summiert die Punkte der letzten Woche je Person", () => {
    const review = buildWeekReview(
      [
        entry("nico", 5, "2026-12-01"),
        entry("nico", 3, "2026-12-02"),
        entry("selina", 5, "2026-12-03"),
        entry("lukas", 1, "2026-12-04"),
        entry("nico", 5, "2026-12-12"), // diese Woche, zählt nicht
      ],
      people,
      [],
      DAY,
    );
    expect(review.weekKey).toBe("2026-W49");
    expect(review.people.map((row) => row.points)).toEqual([8, 5, 1]);
    expect(review.totalPoints).toBe(14);
  });

  it("nennt, wer am häufigsten dran war", () => {
    const review = buildWeekReview(
      [entry("nico", 1, "2026-12-01"), entry("nico", 1, "2026-12-02"), entry("selina", 5, "2026-12-03")],
      people,
      [],
      DAY,
    );
    expect(review.topName).toBe("Nico");
    expect(review.topDone).toBe(2);
  });

  it("nimmt die zwei ältesten offenen Aufgaben", () => {
    const oldest = oldestOpen([
      task("a", "Fenster", 2),
      task("b", "Keller", 12),
      task("c", "Bad", 5),
      task("d", "Flur", null),
    ]);
    expect(oldest.map((row) => row.title)).toEqual(["Keller", "Bad"]);
    expect(oldest[0].daysSince).toBe(12);
  });

  it("zählt, was liegen blieb", () => {
    const review = buildWeekReview(
      [],
      people,
      [task("a", "Fenster", 2), task("b", "Keller", 12), { ...task("c", "Bad", 5), completedInPeriod: true }],
      DAY,
    );
    expect(review.openCount).toBe(2);
    expect(review.oldest.map((row) => row.title)).toEqual(["Keller", "Fenster"]);
  });

  it("gibt vier Wochen zurück, die laufende zuletzt", () => {
    const weeks = buildFourWeeks(
      [entry("nico", 5, "2026-11-17"), entry("selina", 3, "2026-12-01"), entry("lukas", 1, "2026-12-12")],
      people,
      DAY,
    );
    expect(weeks.map((week) => week.weekKey)).toEqual(["2026-W47", "2026-W48", "2026-W49", "2026-W50"]);
    expect(weeks[2].people.find((row) => row.personId === "selina")?.points).toBe(3);
    expect(weeks[3].people.find((row) => row.personId === "lukas")?.points).toBe(1);
  });
});
