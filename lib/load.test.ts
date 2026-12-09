import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "./haushalt/history";
import { buildLoadBalance } from "./load";
import type { PersonRecord } from "./types";

const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: false },
];

function entry(
  id: string,
  personId: string,
  completedOn: string,
  points = 5,
  scope: "SHARED" | "PRIVATE" = "SHARED",
): HistoryEntry {
  return {
    id,
    taskId: `t-${id}`,
    taskTitle: "Aufgabe",
    areaName: "Küche",
    personId,
    personName: personId,
    completedOn,
    points,
    source: "NORMAL",
    occurrenceKey: completedOn,
    createdAt: `${completedOn}T10:00:00.000Z`,
    scope,
  };
}

describe("Gemeinsame Last", () => {
  it("zählt vier Kalenderwochen, nur aktive Personen und nur Gemeinsames", () => {
    const balance = buildLoadBalance(
      [
        entry("a", "nico", "2026-11-10"),
        entry("neu", "nico", "2026-12-05", 10),
        entry("selina", "selina", "2026-12-02"),
        entry("privat", "nico", "2026-12-03", 5, "PRIVATE"),
        entry("inaktiv", "lukas", "2026-12-04"),
        entry("zu-alt", "nico", "2026-11-01"),
      ],
      people,
      "2026-12-06",
    );
    expect(balance.from).toBe("2026-11-09");
    expect(balance.totalCount).toBe(3);
    expect(balance.totalPoints).toBe(20);
    expect(balance.people.map((person) => person.name)).toEqual(["Nico", "Selina"]);
    expect(balance.people[0]).toMatchObject({ count: 2, points: 15 });
    expect(balance.people[0].share).toBeCloseTo(2 / 3);
  });

  it("formuliert den Leerzustand ohne Vorwurf", () => {
    const balance = buildLoadBalance([], people, "2026-12-06");
    expect(balance.totalCount).toBe(0);
    expect(balance.message).toContain("noch nichts");
    expect(balance.message.toLowerCase()).not.toContain("faul");
  });

  it("erkennt eine ausgeglichene Verteilung", () => {
    const balance = buildLoadBalance(
      [
        entry("a", "nico", "2026-12-01"),
        entry("b", "selina", "2026-12-02"),
        entry("c", "nico", "2026-12-03"),
        entry("d", "selina", "2026-12-04"),
      ],
      people,
      "2026-12-06",
    );
    expect(balance.spread).toBe(0);
    expect(balance.message).toContain("gut verteilt");
  });

  it("benennt eine Schieflage sachlich und ohne Abzug", () => {
    const entries = [
      entry("a", "nico", "2026-12-01"),
      entry("b", "nico", "2026-12-02"),
      entry("c", "nico", "2026-12-03"),
      entry("d", "selina", "2026-12-04"),
    ];
    const balance = buildLoadBalance(entries, people, "2026-12-06");
    expect(balance.spread).toBe(2);
    expect(balance.message).toContain("gut verteilt");

    const more = [...entries, entry("e", "nico", "2026-12-05")];
    const uneven = buildLoadBalance(more, people, "2026-12-06");
    expect(uneven.spread).toBe(3);
    expect(uneven.message).toContain("Nico");
    expect(uneven.message.toLowerCase()).not.toContain("abzug");
  });
});
