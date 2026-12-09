import { describe, expect, it } from "vitest";
import { buildScoreBoard } from "./scores";
import type { PersonRecord } from "../types";

const DAY = "2026-05-13"; // Mittwoch, KW 20
const people: PersonRecord[] = [
  { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
  { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
  { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
];

describe("Punkte-Stand", () => {
  it("summiert Wochenpunkte und laufendes Gesamt pro Person", () => {
    const board = buildScoreBoard(
      people,
      [
        { personId: "nico", points: 15, completedOn: "2026-05-11" }, // Montag, KW 20
        { personId: "nico", points: 5, completedOn: DAY },
        { personId: "selina", points: 10, completedOn: "2026-05-17" }, // Sonntag, KW 20
        { personId: "lukas", points: 20, completedOn: "2026-04-20" }, // früher
      ],
      DAY,
    );

    expect(board.weekKey).toBe("2026-W20");
    expect(board.rows.find((row) => row.personId === "nico")).toMatchObject({
      week: 20,
      total: 20,
      today: 5,
    });
    expect(board.rows.find((row) => row.personId === "selina")).toMatchObject({
      week: 10,
      total: 10,
    });
    expect(board.rows.find((row) => row.personId === "lukas")).toMatchObject({
      week: 0,
      total: 20,
    });
    expect(board.weekTotal).toBe(30);
    expect(board.totalPoints).toBe(50);
  });

  it("zählt Vorwochen nicht in die Wochenpunkte, aber ins Gesamt", () => {
    const board = buildScoreBoard(
      people,
      [{ personId: "selina", points: 12, completedOn: "2026-05-10" }], // Sonntag KW 19
      DAY,
    );
    const selina = board.rows.find((row) => row.personId === "selina");
    expect(selina?.week).toBe(0);
    expect(selina?.total).toBe(12);
    expect(selina?.today).toBe(0);
  });

  it("startet bei null, wenn niemand etwas erledigt hat", () => {
    const board = buildScoreBoard(people, [], DAY);
    expect(board.rows).toHaveLength(3);
    expect(board.weekTotal).toBe(0);
    expect(board.rows.every((row) => row.week === 0 && row.total === 0)).toBe(true);
  });
});
