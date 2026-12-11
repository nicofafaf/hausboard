import { describe, expect, it } from "vitest";
import { focusRank, splitFocus, type TaskView } from "./haushalt/board";
import type { RhythmType } from "./rhythm";

function task(id: string, rhythm: RhythmType, overrides: Partial<TaskView> = {}): TaskView {
  return {
    id,
    title: id,
    details: null,
    scope: "SHARED",
    points: 0,
    areaId: "kueche",
    areaName: "Küche",
    floor: "EG",
    floorLabel: "Erdgeschoss",
    rhythm: { type: rhythm },
    rhythmLabel: rhythm,
    due: true,
    overdue: false,
    daysSince: null,
    statusReason: "",
    occurrenceKey: "2026-12-06",
    weekKey: "2026-W49",
    weekNumber: 49,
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

describe("Fokus heute", () => {
  it("stellt Tägliches vor Wochenaufgaben, auch bei weniger Punkten", () => {
    const daily = task("täglich", "daily");
    const weekly = task("woche", "weekly", { points: 15 });
    const split = splitFocus([weekly, daily]);
    expect(split.focus.map((item) => item.id)).toEqual(["täglich", "woche"]);
  });

  it("nimmt Überfälliges vor die normale Rotation", () => {
    const overdue = task("alt", "weekly", { overdue: true });
    const rotation = task("rotation", "weekly_rotation", { points: 20 });
    expect(focusRank(overdue)).toBeLessThan(focusRank(rotation));
    const split = splitFocus([rotation, overdue]);
    expect(split.focus[0].id).toBe("alt");
  });

  it("nimmt eine einmalige Aufgabe mit Datum vor die tägliche Routine", () => {
    const once = task("steuer", "once", { dueOn: "2026-12-06" });
    const daily = task("täglich", "daily");
    expect(splitFocus([daily, once]).focus.map((item) => item.id)).toEqual(["steuer", "täglich"]);
  });

  it("begrenzt auf drei und lässt Erledigtes draußen", () => {
    const tasks = [
      task("a", "weekly"),
      task("b", "weekly"),
      task("c", "weekly"),
      task("d", "weekly"),
      task("done", "weekly", { completedInPeriod: true, statusLabel: "erledigt" }),
      task("später", "weekly", { due: false }),
    ];
    const split = splitFocus(tasks);
    expect(split.focus).toHaveLength(3);
    expect(split.focus.map((item) => item.id)).not.toContain("done");
    expect(split.rest.map((item) => item.id)).toContain("done");
    expect(split.rest.map((item) => item.id)).toContain("später");
  });

  it("nimmt bei gleichem Rang die punktreichste Aufgabe zuerst", () => {
    const low = task("wenig", "weekly", { points: 5 });
    const high = task("viel", "weekly", { points: 20 });
    expect(splitFocus([low, high]).focus.map((item) => item.id)).toEqual(["viel", "wenig"]);
  });
});
