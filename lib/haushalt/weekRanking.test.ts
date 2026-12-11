import { describe, expect, it } from "vitest";
import type { CompletionRecord, PersonRecord } from "../types";
import { buildWeekRanking, winnerNames, type RankingJoker } from "./weekRanking";

const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
];

function done(
  id: string,
  personId: string,
  completedOn: string,
  points = 5,
  confirmedByPersonId: string | null = null,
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
    confirmedByPersonId,
    createdAt: `${completedOn}T10:00:00.000Z`,
  };
}

describe("Wochen-Sieger", () => {
  it("sortiert nach Punkten und nennt den Sieger", () => {
    const ranking = buildWeekRanking(
      people,
      [
        done("a", "nico", "2026-12-07", 10),
        done("b", "nico", "2026-12-08", 5),
        done("c", "selina", "2026-12-09", 5),
        done("d", "lukas", "2026-12-10", 3),
      ],
      [],
      "2026-12-11",
    );
    expect(ranking.rows.map((row) => row.personId)).toEqual(["nico", "selina", "lukas"]);
    expect(ranking.winners.map((row) => row.personId)).toEqual(["nico"]);
    expect(ranking.tie).toBe(false);
    expect(winnerNames(ranking.winners)).toBe("Nico");
    expect(ranking.totalPoints).toBe(23);
  });

  it("nennt bei Gleichstand beide Namen", () => {
    const ranking = buildWeekRanking(
      people,
      [
        done("a", "nico", "2026-12-07", 10),
        done("b", "selina", "2026-12-08", 10),
        done("c", "lukas", "2026-12-09", 4),
      ],
      [],
      "2026-12-11",
    );
    expect(ranking.tie).toBe(true);
    expect(ranking.winners.map((row) => row.name)).toEqual(["Nico", "Selina"]);
    expect(winnerNames(ranking.winners)).toBe("Nico und Selina");
  });

  it("zählt Bestätigungen für andere und eingelöste Joker", () => {
    const jokers: RankingJoker[] = [
      { personId: "nico", usedOn: "2026-12-09" },
      { personId: "selina", usedOn: "2026-12-01" },
    ];
    const ranking = buildWeekRanking(
      people,
      [
        done("a", "selina", "2026-12-07", 5, "nico"),
        done("b", "lukas", "2026-12-08", 5, "nico"),
        done("c", "nico", "2026-12-09", 5),
      ],
      jokers,
      "2026-12-11",
    );
    const nico = ranking.rows.find((row) => row.personId === "nico");
    expect(nico).toMatchObject({ confirmed: 2, jokers: 1, done: 1, points: 5 });
    expect(ranking.rows.find((row) => row.personId === "selina")?.jokers).toBe(0);
  });

  it("beginnt am Montag eine neue Woche", () => {
    const entries = [
      done("a", "nico", "2026-12-06", 20),
      done("b", "selina", "2026-12-07", 5),
    ];
    const sunday = buildWeekRanking(people, entries, [], "2026-12-06");
    expect(sunday.weekKey).toBe("2026-W49");
    expect(sunday.winners.map((row) => row.personId)).toEqual(["nico"]);

    const monday = buildWeekRanking(people, entries, [], "2026-12-07");
    expect(monday.weekKey).toBe("2026-W50");
    expect(monday.winners.map((row) => row.personId)).toEqual(["selina"]);
    expect(monday.totalPoints).toBe(5);
  });

  it("lässt offene Meldungen und inaktive Personen weg", () => {
    const ranking = buildWeekRanking(
      [{ ...people[0] }, { ...people[1] }, { ...people[2], active: false }],
      [
        done("a", "nico", "2026-12-07", 5, null, "PENDING"),
        done("b", "selina", "2026-12-08", 5),
        done("c", "lukas", "2026-12-09", 50),
      ],
      [],
      "2026-12-11",
    );
    expect(ranking.rows.map((row) => row.personId)).toEqual(["selina", "nico"]);
    expect(ranking.totalPoints).toBe(5);
    expect(ranking.rows[1].points).toBe(0);
  });

  it("hat ohne Punkte keinen Sieger", () => {
    const ranking = buildWeekRanking(people, [], [], "2026-12-11");
    expect(ranking.hasData).toBe(false);
    expect(ranking.winners).toEqual([]);
    expect(winnerNames(ranking.winners)).toBe("Noch offen");
  });
});
