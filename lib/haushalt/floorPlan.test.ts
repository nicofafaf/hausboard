import { describe, expect, it } from "vitest";
import {
  nextFloor,
  openPeopleFor,
  pointsLabel,
  previousFloor,
  roomMeta,
  todayProgress,
} from "./floorPlan";

const ORDER = ["EG", "UG", "oben", "aussen"] as const;

describe("Geschosse wechseln", () => {
  it("geht vorwärts und am Ende wieder auf das erste", () => {
    expect(nextFloor("EG", ORDER)).toBe("UG");
    expect(nextFloor("oben", ORDER)).toBe("aussen");
    expect(nextFloor("aussen", ORDER)).toBe("EG");
  });

  it("geht rückwärts und am Anfang wieder auf das letzte", () => {
    expect(previousFloor("UG", ORDER)).toBe("EG");
    expect(previousFloor("EG", ORDER)).toBe("aussen");
  });

  it("bleibt bei unbekanntem Geschoss nicht stehen", () => {
    expect(nextFloor("Dach", ORDER)).toBe("EG");
    expect(previousFloor("Dach", ORDER)).toBe("aussen");
  });
});

describe("Raumkachel", () => {
  it("zeigt die Zahl nur bei offener Arbeit", () => {
    expect(roomMeta({ tasksVisible: true, openCount: 4 })).toBe("4 offen");
    expect(roomMeta({ tasksVisible: true, openCount: 0 })).toBe("frei");
  });

  it("sagt bei privaten Bereichen nur „privat“", () => {
    expect(roomMeta({ tasksVisible: false, openCount: 0 })).toBe("privat");
  });
});

describe("Personen mit offenen Punkten", () => {
  const people = [
    { id: "p1", name: "Nico", avatarSeed: "seed-nico" },
    { id: "p2", name: "Selina", avatarSeed: null },
    { id: "p3", name: "Lukas", avatarSeed: null },
  ];

  it("lässt Personen ohne offene Punkte weg", () => {
    const list = openPeopleFor(
      [
        { personId: "p1", tasks: [{ points: 4, due: true, completedInPeriod: false }] },
        { personId: "p2", tasks: [{ points: 8, due: true, completedInPeriod: true }] },
        { personId: "p3", tasks: [] },
      ],
      people,
    );

    expect(list.map((entry) => entry.name)).toEqual(["Nico"]);
    expect(list[0].points).toBe(4);
    expect(list[0].seed).toBe("seed-nico");
  });

  it("zählt nur fällige, offene Aufgaben und sortiert nach Punkten", () => {
    const list = openPeopleFor(
      [
        {
          personId: "p1",
          tasks: [
            { points: 2, due: true, completedInPeriod: false },
            { points: 9, due: false, completedInPeriod: false },
          ],
        },
        {
          personId: "p2",
          tasks: [
            { points: 5, due: true, completedInPeriod: false },
            { points: 3, due: true, completedInPeriod: false },
          ],
        },
      ],
      people,
    );

    expect(list.map((entry) => [entry.name, entry.points])).toEqual([
      ["Selina", 8],
      ["Nico", 2],
    ]);
  });
});

describe("Tagesfortschritt", () => {
  it("zählt heute erledigt von heute fällig", () => {
    const progress = todayProgress([
      { points: 2, due: true, completedInPeriod: true },
      { points: 2, due: true, completedInPeriod: false },
      { points: 2, due: false, completedInPeriod: true },
    ]);

    expect(progress).toEqual({ done: 1, total: 2 });
  });

  it("schreibt Punkte aus", () => {
    expect(pointsLabel(1)).toBe("1 Punkt offen");
    expect(pointsLabel(12)).toBe("12 Punkte offen");
  });
});
