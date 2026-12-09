import { describe, expect, it } from "vitest";
import {
  buildHistory,
  canUndo,
  parseHistoryRange,
  rangeStart,
  sourceLabel,
  type HistoryEntry,
} from "./history";
import type { PersonRecord } from "../types";

const DAY = "2026-05-13";
const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
];

const entry = (overrides: Partial<HistoryEntry>): HistoryEntry => ({
  id: "c1",
  taskId: "w-kueche",
  taskTitle: "Große Küchenreinigung",
  areaName: "Küche",
  personId: "nico",
  personName: "Nico",
  completedOn: DAY,
  points: 15,
  source: "NORMAL",
  occurrenceKey: "2026-W20",
  createdAt: `${DAY}T18:42:00.000Z`,
  ...overrides,
});

describe("Verlauf-Filter", () => {
  it("berechnet den Zeitraum relativ zu heute", () => {
    expect(rangeStart(DAY, "7")).toBe("2026-05-07");
    expect(rangeStart(DAY, "30")).toBe("2026-04-14");
    expect(rangeStart(DAY, "all")).toBeNull();
  });

  it("akzeptiert nur bekannte Zeiträume", () => {
    expect(parseHistoryRange("7")).toBe("7");
    expect(parseHistoryRange("90")).toBe("90");
    expect(parseHistoryRange("quatsch")).toBe("30");
    expect(parseHistoryRange(undefined)).toBe("30");
  });

  it("filtert nach Person und Zeitraum", () => {
    const entries = [
      entry({ id: "a", personId: "nico", completedOn: DAY }),
      entry({ id: "b", personId: "selina", completedOn: DAY }),
      entry({ id: "c", personId: "nico", completedOn: "2026-04-01" }),
    ];

    const byPerson = buildHistory(entries, people, DAY, { personId: "selina", range: "30" });
    expect(byPerson.rows.map((row) => row.id)).toEqual(["b"]);

    const lastWeek = buildHistory(entries, people, DAY, { personId: null, range: "7" });
    expect(lastWeek.rows.map((row) => row.id)).toEqual(["a", "b"]);
    expect(lastWeek.totalCount).toBe(2);
    expect(lastWeek.totalPoints).toBe(30);
  });

  it("gruppiert nach Tag, neuere zuerst, und summiert pro Person", () => {
    const entries = [
      entry({ id: "a", personId: "nico", completedOn: DAY, points: 15 }),
      entry({ id: "b", personId: "nico", completedOn: "2026-05-12", points: 10 }),
      entry({ id: "c", personId: "selina", completedOn: "2026-05-12", points: 5 }),
    ];
    const view = buildHistory(entries, people, DAY, { personId: null, range: "7" });

    expect(view.days.map((day) => day.dayKey)).toEqual([DAY, "2026-05-12"]);
    expect(view.days[0].label).toBe("Heute");
    expect(view.days[1].label).toBe("Gestern");
    expect(view.totals.find((total) => total.personId === "nico")).toMatchObject({
      points: 25,
      count: 2,
    });
    expect(view.totals.find((total) => total.personId === "selina")).toMatchObject({
      points: 5,
      count: 1,
    });
  });

  it("kennzeichnet die Quelle", () => {
    expect(sourceLabel("NORMAL")).toBe("selbst");
    expect(sourceLabel("TAKEOVER")).toBe("übernommen");
    expect(sourceLabel("ON_USE")).toBe("nach Bedarf");
  });
});

describe("Rückgängig-Regel", () => {
  it("erlaubt heute und gestern", () => {
    expect(canUndo(DAY, DAY)).toBe(true);
    expect(canUndo("2026-05-12", DAY)).toBe(true);
  });

  it("verweigert ältere Erledigungen", () => {
    expect(canUndo("2026-05-11", DAY)).toBe(false);
    expect(canUndo("2026-04-01", DAY)).toBe(false);
  });

  it("markiert Zeilen entsprechend", () => {
    const view = buildHistory(
      [
        entry({ id: "a", completedOn: DAY }),
        entry({ id: "b", completedOn: "2026-05-12" }),
        entry({ id: "c", completedOn: "2026-05-11" }),
      ],
      people,
      DAY,
      { personId: null, range: "7" },
    );
    expect(view.rows.map((row) => [row.id, row.canUndo])).toEqual([
      ["a", true],
      ["b", true],
      ["c", false],
    ]);
  });
});
