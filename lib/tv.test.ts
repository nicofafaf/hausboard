import { describe, expect, it } from "vitest";
import { buildScoreBoard } from "./haushalt/scores";
import { buildTvGuests, buildTvView, TV_LIMITS } from "./tv";
import type { Snapshot, TaskRecord } from "./types";

const DAY = "2026-05-13"; // Mittwoch, KW 20 → Rotation: Selina

const task = (
  id: string,
  areaId: string,
  overrides: Partial<TaskRecord> = {},
): TaskRecord => ({
  id,
  areaId,
  scope: "SHARED",
  title: id,
  details: null,
  points: 10,
  mandatory: true,
  rhythm: { type: "weekly_rotation" },
  ownerIds: [],
  sortOrder: 0,
  ...overrides,
});

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: DAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
  ],
  pauses: [],
  areas: [
    {
      id: "kueche",
      name: "Küche",
      floor: "EG",
      floorOrder: 0,
      type: "SHARED",
      ownerIds: [],
      sortOrder: 0,
    },
    {
      id: "flur",
      name: "Flur",
      floor: "EG",
      floorOrder: 0,
      type: "SHARED",
      ownerIds: [],
      sortOrder: 1,
    },
    {
      id: "wohnzimmer",
      name: "Wohnzimmer",
      floor: "EG",
      floorOrder: 0,
      type: "SHARED",
      ownerIds: [],
      sortOrder: 2,
    },
    {
      id: "bad_sn",
      name: "Bad Selina & Nico",
      floor: "EG",
      floorOrder: 0,
      type: "PRIVATE",
      ownerIds: ["selina", "nico"],
      sortOrder: 3,
    },
  ],
  tasks: [
    task("w-kueche", "kueche", {
      title: "Große Küchenreinigung",
      rhythm: { type: "weekly_rotation" },
      points: 15,
      sortOrder: 0,
    }),
    task("w-flur", "flur", {
      title: "Flur & Treppenhaus",
      rhythm: { type: "weekly_rotation" },
      points: 10,
      sortOrder: 1,
    }),
    task("t-kueche", "kueche", {
      title: "Arbeitsflächen abwischen",
      rhythm: { type: "daily" },
      points: 0,
      sortOrder: 2,
    }),
    task("b-spinnen", "wohnzimmer", {
      title: "Spinnenweben entfernen",
      rhythm: { type: "every_2_weeks" },
      points: 5,
      sortOrder: 3,
    }),
    task("h-fenster", "flur", {
      title: "Alle Fenster putzen",
      rhythm: { type: "semiannual" },
      points: 15,
      sortOrder: 4,
    }),
    task("p-bad", "bad_sn", {
      scope: "PRIVATE",
      title: "Bad komplett",
      rhythm: { type: "daily" },
      points: 0,
      mandatory: false,
      ownerIds: ["selina", "nico"],
      sortOrder: 5,
    }),
  ],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

const build = (snap: Snapshot) =>
  buildTvView(snap, buildScoreBoard(snap.people, [], snap.dayKey));

const completion = (
  taskId: string,
  personId: string,
  completedOn: string,
  occurrenceKey: string,
) => ({
  id: `${taskId}-${completedOn}`,
  taskId,
  personId,
  completedOn,
  weekKey: "2026-W20",
  occurrenceKey,
  points: 0,
  source: "NORMAL",
  createdAt: `${completedOn}T09:00:00.000Z`,
});

describe("TV-Spalten", () => {
  it("zeigt für jede aktive Person eine Spalte, Rotation bei der zuständigen", () => {
    const view = build(snapshot());
    expect(view.columns.map((column) => column.name)).toEqual(["Nico", "Selina", "Lukas"]);

    const selina = view.columns.find((column) => column.personId === "selina");
    expect(selina?.tasks.map((item) => item.id)).toEqual(["w-kueche", "w-flur"]);
    expect(selina?.openCount).toBe(2);

    expect(view.columns.find((column) => column.personId === "nico")?.tasks).toEqual([]);
  });

  it("nimmt erledigte Aufgaben auf und zählt sie als erledigt", () => {
    const view = build(
      snapshot({
        completions: [completion("w-kueche", "selina", DAY, "2026-W20")],
      }),
    );
    const selina = view.columns.find((column) => column.personId === "selina");
    const done = selina?.tasks.find((item) => item.id === "w-kueche");
    expect(done?.done).toBe(true);
    expect(selina?.doneCount).toBe(1);
    expect(selina?.openCount).toBe(1);
  });

  it("markiert liegengebliebene Wochenaufgaben als überfällig", () => {
    const view = build(
      snapshot({
        completions: [completion("w-flur", "selina", "2026-04-20", "2026-W17")],
      }),
    );
    const flur = view.columns
      .find((column) => column.personId === "selina")
      ?.tasks.find((item) => item.id === "w-flur");
    expect(flur?.overdue).toBe(true);
  });
});

describe("Gäste am TV", () => {
  it("bekommt keine Spalte und keinen Ranglistenplatz", () => {
    const snap = snapshot({
      people: [
        ...snapshot().people,
        {
          id: "gast",
          name: "Anna",
          role: "GUEST",
          rotationOrder: null,
          active: true,
          expiresAt: Date.now() + 86_400_000,
        },
      ],
    });
    const view = build(snap);
    expect(view.columns.map((column) => column.personId)).not.toContain("gast");
    expect(view.points.map((row) => row.personId)).not.toContain("gast");
    expect(buildTvGuests(snap).map((guest) => guest.name)).toEqual(["Anna"]);
  });

  it("zeigt abgelaufene Gäste nicht mehr", () => {
    const snap = snapshot({
      people: [
        ...snapshot().people,
        {
          id: "gast",
          name: "Anna",
          role: "GUEST",
          rotationOrder: null,
          active: true,
          expiresAt: Date.now() - 1000,
        },
      ],
    });
    expect(buildTvGuests(snap)).toEqual([]);
  });
});

describe("TV-Pool und Team-Zähler", () => {
  it("sammelt gemeinsame Aufgaben ohne Rotation, aber keine privaten", () => {
    const view = build(snapshot());
    const ids = view.pool.map((item) => item.id);
    expect(ids).toEqual(["h-fenster", "b-spinnen", "t-kueche"]);
    expect(ids).not.toContain("p-bad");
    expect(ids).not.toContain("w-kueche");
  });

  it("zählt heute erledigte Aufgaben im Team-Zähler", () => {
    const view = build(
      snapshot({
        completions: [
          completion("t-kueche", "nico", DAY, DAY),
          completion("w-kueche", "selina", DAY, "2026-W20"),
        ],
      }),
    );
    expect(view.team.total).toBe(5);
    expect(view.team.done).toBe(2);
    expect(view.team.open).toBe(3);
    expect(view.pool.find((item) => item.id === "t-kueche")?.done).toBe(true);
  });

  it("zeigt die Wochenpunkte aus dem Punkte-Stand", () => {
    const snap = snapshot({
      completions: [completion("w-kueche", "nico", DAY, "2026-W20")],
    });
    const scores = buildScoreBoard(
      snap.people,
      [{ personId: "nico", points: 15, completedOn: DAY }],
      DAY,
    );
    const view = buildTvView(snap, scores);
    expect(view.points.find((row) => row.personId === "nico")?.week).toBe(15);
  });
});

describe("TV-Wochenleiste", () => {
  it("nennt fällige Aufgaben mit Punkten und Zuständigkeit", () => {
    const view = build(snapshot());
    // Sortierung: überfällig zuerst, dann Punkte, dann Titel.
    expect(view.weekItems.map((item) => item.id)).toEqual(["h-fenster", "w-kueche"]);
    expect(view.weekItems[0].ownerName).toBe("Gemeinsam");
    expect(view.weekItems[1].ownerName).toBe("Selina");
    expect(view.weekItems.every((item) => item.points > 0)).toBe(true);
    expect(view.weekItems.length).toBeLessThanOrEqual(TV_LIMITS.weekItems);
  });

  it("bevorzugt überfällige Einträge", () => {
    const view = build(
      snapshot({
        completions: [completion("w-flur", "selina", "2026-04-20", "2026-W17")],
      }),
    );
    expect(view.weekItems[0]).toMatchObject({ id: "w-flur", overdue: true });
  });

  it("lässt erledigte Aufgaben aus der Leiste", () => {
    const view = build(
      snapshot({ completions: [completion("h-fenster", "nico", DAY, DAY)] }),
    );
    expect(view.weekItems.map((item) => item.id)).not.toContain("h-fenster");
  });
});

describe("Ambient-Auswahl", () => {
  it("wählt offene Pflichtaufgaben, ohne private", () => {
    const view = build(snapshot());
    const ids = view.ambientTasks.map((item) => item.id);
    expect(ids).toEqual(["h-fenster", "w-kueche", "w-flur", "b-spinnen", "t-kueche"]);
    expect(ids).not.toContain("p-bad");
    expect(view.ambientTasks.length).toBeLessThanOrEqual(TV_LIMITS.ambientTasks);
  });

  it("zeigt überfällige zuerst", () => {
    const view = build(
      snapshot({
        completions: [completion("w-flur", "selina", "2026-04-20", "2026-W17")],
      }),
    );
    expect(view.ambientTasks[0].id).toBe("w-flur");
    expect(view.ambientTasks[0].overdue).toBe(true);
  });

  it("enthält keine heute erledigten Aufgaben", () => {
    const view = build(
      snapshot({ completions: [completion("w-kueche", "selina", DAY, "2026-W20")] }),
    );
    expect(view.ambientTasks.map((item) => item.id)).not.toContain("w-kueche");
  });
});
