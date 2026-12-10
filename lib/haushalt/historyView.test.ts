import { describe, expect, it } from "vitest";
import {
  buildHistory,
  completionsLabel,
  pointsLabel,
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
  taskTitle: "Küche wischen",
  areaName: "Küche",
  personId: "nico",
  personName: "Nico",
  completedOn: DAY,
  points: 15,
  source: "NORMAL",
  occurrenceKey: "2026-05-13",
  createdAt: `${DAY}T18:42:00.000Z`,
  ...overrides,
});

describe("Verlauf als Zeitachse", () => {
  it("zeigt nur Personen mit Einträgen, keine leeren Kästchen", () => {
    const view = buildHistory(
      [
        entry({ id: "a", personId: "nico" }),
        entry({ id: "b", personId: "selina" }),
      ],
      people,
      DAY,
      { personId: null, range: "30" },
    );

    const contributors = view.totals.filter((total) => total.count > 0);
    expect(contributors.map((total) => total.personId)).toEqual(["nico", "selina"]);
    expect(view.totals.find((total) => total.personId === "lukas")).toMatchObject({
      count: 0,
      points: 0,
    });
  });

  it("gruppiert Tage neuere zuerst und beschriftet Heute und Gestern", () => {
    const view = buildHistory(
      [
        entry({ id: "a", completedOn: DAY }),
        entry({ id: "b", completedOn: "2026-05-12" }),
        entry({ id: "c", completedOn: "2026-05-10" }),
      ],
      people,
      DAY,
      { personId: null, range: "30" },
    );

    expect(view.days.map((day) => day.label)).toEqual(["Heute", "Gestern", "10.05.2026"]);
    expect(view.days.map((day) => day.rows.length)).toEqual([1, 1, 1]);
  });

  it("summiert Punkte und Einträge über alle Beitragenden", () => {
    const view = buildHistory(
      [
        entry({ id: "a", personId: "nico", points: 15 }),
        entry({ id: "b", personId: "selina", points: 5 }),
        entry({ id: "c", personId: "selina", points: 2 }),
      ],
      people,
      DAY,
      { personId: null, range: "30" },
    );

    expect(view.totalCount).toBe(3);
    expect(view.totalPoints).toBe(22);
    expect(view.totals.find((total) => total.personId === "selina")).toMatchObject({
      points: 7,
      count: 2,
    });
  });

  it("hält den Zeitraum ein und lässt ältere Einträge weg", () => {
    const view = buildHistory(
      [
        entry({ id: "neu", completedOn: DAY }),
        entry({ id: "alt", completedOn: "2026-01-01" }),
      ],
      people,
      DAY,
      { personId: null, range: "90" },
    );

    expect(view.rows.map((row) => row.id)).toEqual(["neu"]);
    expect(view.periodLabel).toBe("letzte 90 Tage");
  });

  it("schreibt Punkte und Erledigungen aus, nie „P.“", () => {
    expect(pointsLabel(0)).toBe("0 Punkte");
    expect(pointsLabel(1)).toBe("1 Punkt");
    expect(pointsLabel(4)).toBe("4 Punkte");
    expect(completionsLabel(1)).toBe("1 Erledigung");
    expect(completionsLabel(2)).toBe("2 Erledigungen");
    for (const value of [0, 1, 2, 9]) {
      expect(pointsLabel(value)).not.toMatch(/\bP\./);
    }
  });
});
