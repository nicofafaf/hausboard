import { describe, expect, it } from "vitest";
import type { HistoryEntry } from "./history";
import { buildWeekReview } from "./review";
import type { PersonRecord } from "../types";

const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: false },
];

function entry(
  id: string,
  personId: string,
  completedOn: string,
  taskId = "t1",
  title = "Küche",
  points = 5,
): HistoryEntry {
  return {
    id,
    taskId,
    taskTitle: title,
    areaName: "Küche",
    personId,
    personName: personId,
    completedOn,
    points,
    source: "NORMAL",
    occurrenceKey: completedOn,
    createdAt: `${completedOn}T10:00:00.000Z`,
  };
}

describe("Wochenrückblick", () => {
  it("bleibt freundlich, wenn noch nichts geschafft ist", () => {
    const review = buildWeekReview([], people, "2026-12-06");
    expect(review.totalCount).toBe(0);
    expect(review.message).toContain("kein Muss");
    expect(review.people).toEqual([]);
  });

  it("zählt nur die laufende Woche und nur aktive Personen", () => {
    const review = buildWeekReview(
      [
        entry("a", "nico", "2026-12-01"),
        entry("b", "nico", "2026-12-02", "t2", "Bad", 10),
        entry("c", "selina", "2026-12-05", "t3", "Flur", 7),
        entry("alt", "nico", "2026-11-29", "t4", "Alt", 5),
        entry("inaktiv", "lukas", "2026-12-03", "t5", "Zimmer", 5),
      ],
      people,
      "2026-12-06",
    );
    expect(review.totalCount).toBe(3);
    expect(review.totalPoints).toBe(22);
    expect(review.activeDays).toBe(3);
    expect(review.people.map((person) => person.name)).toEqual(["Nico", "Selina"]);
    expect(review.people[0]).toMatchObject({ count: 2, points: 15 });
    expect(review.people.some((person) => person.personId === "lukas")).toBe(false);
  });

  it("hebt höchstens drei Aufgaben hervor", () => {
    const entries = [
      entry("a", "nico", "2026-12-01", "t1", "Küche"),
      entry("b", "nico", "2026-12-02", "t1", "Küche"),
      entry("c", "selina", "2026-12-03", "t2", "Bad"),
      entry("d", "selina", "2026-12-04", "t3", "Flur"),
      entry("e", "nico", "2026-12-05", "t4", "Treppe"),
    ];
    const review = buildWeekReview(entries, people, "2026-12-06");
    expect(review.highlights).toHaveLength(3);
    expect(review.highlights[0]).toMatchObject({ title: "Küche", count: 2 });
  });

  it("formuliert bei mehreren Erledigungen positiv und ohne Abzüge", () => {
    const entries = Array.from({ length: 6 }, (_, index) =>
      entry(`e${index}`, "nico", `2026-12-0${index + 1}`),
    );
    const review = buildWeekReview(entries, people, "2026-12-06");
    expect(review.message).toContain("Danke");
    expect(review.message.toLowerCase()).not.toContain("abzug");
    expect(review.message.toLowerCase()).not.toContain("fehlt");
  });
});
