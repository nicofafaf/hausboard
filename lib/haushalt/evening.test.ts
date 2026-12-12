import { describe, expect, it } from "vitest";
import { buildEvening, eveningSentence, eveningStarted, openEveningRows } from "./evening";
import type { TaskView } from "./board";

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

const BEFORE = new Date("2026-12-12T18:30:00");
const AFTER = new Date("2026-12-12T19:05:00");

describe("Abend", () => {
  it("startet um 19:00", () => {
    expect(eveningStarted(BEFORE)).toBe(false);
    expect(eveningStarted(AFTER)).toBe(true);
    expect(eveningStarted(new Date("2026-12-12T00:10:00"))).toBe(false);
  });

  it("zählt offene Aufgaben und die, die heute weg müssen", () => {
    const view = buildEvening(
      [
        task({ id: "a", points: 5, overdue: true }),
        task({ id: "b", points: 3, rhythm: { type: "daily" } }),
        task({ id: "c", points: 1 }),
        task({ id: "d", points: 3, completedInPeriod: true }),
        task({ id: "e", points: 3, voluntary: true }),
        task({ id: "f", points: 3, due: false }),
      ],
      AFTER,
    );
    expect(view.openCount).toBe(3);
    expect(view.mustCount).toBe(2);
    expect(view.points).toBe(9);
    expect(view.sentence).toBe("Noch 3 offen. 2 davon müssen heute weg.");
    expect(view.rows.map((row) => row.id)).toEqual(["a", "b", "c"]);
  });

  it("sagt vor 19:00 den Startsatz", () => {
    const view = buildEvening([task({})], BEFORE);
    expect(view.started).toBe(false);
    expect(view.sentence).toBe("Der Abend startet um 19:00.");
  });

  it("sagt, wenn alles weg ist", () => {
    const view = buildEvening([], AFTER);
    expect(view.openCount).toBe(0);
    expect(view.sentence).toBe("Heute ist alles weg.");
  });

  it("sagt, wenn nichts heute weg muss", () => {
    expect(eveningSentence(2, 0, true)).toBe("Noch 2 offen. Keine muss heute weg.");
    expect(eveningSentence(1, 1, true)).toBe("Noch 1 offen. 1 davon muss heute weg.");
  });

  it("lässt 0-Punkte-Aufgaben in der Liste", () => {
    const rows = openEveningRows([task({ id: "leer", points: 0 })]);
    expect(rows.map((row) => row.id)).toEqual(["leer"]);
  });
});
