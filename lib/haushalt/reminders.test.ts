import { describe, expect, it } from "vitest";
import { weekKeyOf } from "../date";
import {
  berlinTime,
  buildDailyClose,
  buildWeekStart,
  reminderForTv,
  reminderWindow,
} from "./reminders";
import type { Snapshot } from "../types";

const SUNDAY = "2026-12-06";
const WEEK = weekKeyOf(SUNDAY);

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: SUNDAY,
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
      id: "zimmer_lukas",
      name: "Zimmer Lukas",
      floor: "oben",
      floorOrder: 2,
      type: "PRIVATE",
      ownerIds: ["lukas"],
      sortOrder: 1,
    },
  ],
  tasks: [
    {
      id: "d-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Arbeitsflächen abwischen",
      details: null,
      points: 0,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 0,
    },
    {
      id: "w-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Große Küchenreinigung",
      details: null,
      points: 15,
      mandatory: true,
      rhythm: { type: "weekly_rotation" },
      ownerIds: [],
      sortOrder: 1,
    },
    {
      id: "w-flur",
      areaId: "kueche",
      scope: "SHARED",
      title: "Flur & Treppenhaus",
      details: null,
      points: 10,
      mandatory: true,
      rhythm: { type: "weekly_rotation" },
      ownerIds: [],
      sortOrder: 2,
    },
    {
      id: "w-fenster-weekly",
      areaId: "kueche",
      scope: "SHARED",
      title: "Fenster in der Küche",
      details: null,
      points: 5,
      mandatory: true,
      rhythm: { type: "weekly" },
      ownerIds: [],
      sortOrder: 3,
    },
    {
      id: "m-fenster",
      areaId: "kueche",
      scope: "SHARED",
      title: "Fenster putzen",
      details: null,
      points: 10,
      mandatory: true,
      rhythm: { type: "every_3_months" },
      ownerIds: [],
      sortOrder: 4,
    },
    {
      id: "y-heizung",
      areaId: "kueche",
      scope: "SHARED",
      title: "Heizung warten",
      details: null,
      points: 10,
      mandatory: true,
      rhythm: { type: "yearly" },
      ownerIds: [],
      sortOrder: 5,
    },
    {
      id: "p-lukas",
      areaId: "zimmer_lukas",
      scope: "PRIVATE",
      title: "Zimmer aufräumen",
      details: null,
      points: 0,
      mandatory: false,
      rhythm: { type: "daily" },
      ownerIds: ["lukas"],
      sortOrder: 6,
    },
  ],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

describe("Erinnerungsfenster (Europe/Berlin)", () => {
  it("startet den Wochenstart am Sonntag um 18:00, nicht eine Minute früher", () => {
    expect(reminderWindow(new Date("2026-12-06T16:59:00Z"))).toBeNull();
    expect(reminderWindow(new Date("2026-12-06T17:00:00Z"))?.kind).toBe("wochenstart");
    expect(berlinTime(new Date("2026-12-06T17:00:00Z"))).toEqual({
      dayKey: "2026-12-06",
      minuteOfDay: 18 * 60,
    });
  });

  it("zeigt den Tagesabschluss werktags von 19:30 bis 20:59", () => {
    expect(reminderWindow(new Date("2026-12-07T18:29:00Z"))).toBeNull();
    expect(reminderWindow(new Date("2026-12-07T18:30:00Z"))?.kind).toBe("tagesabschluss");
    expect(reminderWindow(new Date("2026-12-07T19:59:00Z"))?.kind).toBe("tagesabschluss");
    expect(reminderWindow(new Date("2026-12-07T20:00:00Z"))).toBeNull();
  });

  it("lässt den Sonntagabend beim Wochenstart", () => {
    expect(reminderWindow(new Date("2026-12-06T18:30:00Z"))?.kind).toBe("wochenstart");
  });

  it("rechnet über die Sommerzeit-Grenzen richtig", () => {
    // 29.03.2026: Sommerzeit beginnt, 18:00 CEST = 16:00Z.
    expect(reminderWindow(new Date("2026-03-29T15:59:00Z"))).toBeNull();
    expect(reminderWindow(new Date("2026-03-29T16:00:00Z"))?.kind).toBe("wochenstart");
    // 25.10.2026: Winterzeit, 18:00 CET = 17:00Z.
    expect(reminderWindow(new Date("2026-10-25T16:59:00Z"))).toBeNull();
    expect(reminderWindow(new Date("2026-10-25T17:00:00Z"))?.kind).toBe("wochenstart");
  });

  it("zeigt nach Mitternacht keine Erinnerung mehr", () => {
    expect(reminderWindow(new Date("2026-12-06T23:30:00Z"))).toBeNull();
  });

  it("unterdrückt die TV-Erinnerung während einer laufenden Spielrunde", () => {
    const sunday = new Date("2026-12-06T17:30:00Z");
    expect(reminderForTv(sunday, false)?.kind).toBe("wochenstart");
    expect(reminderForTv(sunday, true)).toBeNull();
  });
});

describe("Wochenstart", () => {
  it("zeigt die Rotation der kommenden Woche mit ihren Wochenaufgaben", () => {
    const view = buildWeekStart(snapshot(), SUNDAY);
    expect(view.nextWeekKey).toBe("2026-W50");
    expect(view.assigneeName).toBe("Selina"); // KW 50 → Index 1
    expect(view.tasks.map((task) => task.id)).toEqual(["w-kueche", "w-flur"]);
    expect(view.tasks.every((task) => task.points > 0)).toBe(true);
  });

  it("listet offene Wochenaufgaben, aber keine erledigten und keine Rotationsdopplung", () => {
    const done = snapshot({
      completions: [
        {
          id: "c1",
          taskId: "w-flur",
          personId: "nico",
          completedOn: "2026-12-05",
          weekKey: WEEK,
          occurrenceKey: WEEK,
          points: 10,
          source: "NORMAL",
          createdAt: "2026-12-05T09:00:00.000Z",
        },
      ],
    });
    const view = buildWeekStart(done, SUNDAY);
    expect(view.leftover.map((task) => task.id)).toEqual(["w-fenster-weekly"]);
    expect(view.rotationOpenCount).toBe(1);
  });

  it("kündigt Monats- und Jahresaufgaben der kommenden Woche an", () => {
    const view = buildWeekStart(snapshot(), SUNDAY);
    const ids = view.upcoming.map((task) => task.id);
    expect(ids).toContain("m-fenster");
    expect(ids).toContain("y-heizung");
    expect(new Set(ids).size).toBe(ids.length);
    expect(view.upcoming.find((task) => task.id === "m-fenster")?.dueOn).toBe("2026-12-07");
    expect(view.upcoming.find((task) => task.id === "m-fenster")?.rhythmLabel).toBe(
      "Alle 3 Monate",
    );
  });

  it("kündigt einmalige Aufgaben der kommenden Woche an, keine überfälligen", () => {
    const base = snapshot();
    const once = (id: string, dueOn: string) => ({
      id,
      areaId: "kueche",
      scope: "SHARED" as const,
      title: `Einmalig ${id}`,
      details: null,
      points: 5,
      mandatory: true,
      rhythm: { type: "once" as const, dueOn },
      ownerIds: [],
      dueOn,
      sortOrder: 9,
    });
    const view = buildWeekStart(
      { ...base, tasks: [...base.tasks, once("zukunft", "2026-12-09"), once("alt", "2026-12-01")] },
      SUNDAY,
    );
    const ids = view.upcoming.map((task) => task.id);
    expect(ids).toContain("zukunft");
    expect(ids).not.toContain("alt");
    expect(view.upcoming.find((task) => task.id === "zukunft")?.dueLabel).toBe("09.12.2026");
    expect(view.upcoming.find((task) => task.id === "zukunft")?.rhythmLabel).toBe("Einmalig");
  });

  it("nimmt keine privaten Aufgaben in den Wochenstart", () => {
    const view = buildWeekStart(snapshot(), SUNDAY);
    const ids = [
      ...view.tasks.map((task) => task.id),
      ...view.leftover.map((task) => task.id),
      ...view.upcoming.map((task) => task.id),
    ];
    expect(ids).not.toContain("p-lukas");
  });
});

describe("Tagesabschluss", () => {
  it("zeigt gemeinsame Tagesaufgaben ohne Punkte und ohne Abzüge", () => {
    const view = buildDailyClose(snapshot(), "nico");
    const gemeinsam = view.groups.find((group) => group.name === "Gemeinsam");
    expect(gemeinsam?.tasks.map((task) => task.id)).toEqual(["d-kueche"]);
    expect(gemeinsam?.tasks[0].points).toBe(0);
  });

  it("zeigt private Tagesaufgaben nur der zugehörigen Person", () => {
    const asNico = buildDailyClose(snapshot(), "nico");
    expect(asNico.groups.flatMap((group) => group.tasks.map((task) => task.id))).not.toContain(
      "p-lukas",
    );

    const asLukas = buildDailyClose(snapshot(), "lukas");
    expect(
      asLukas.groups.find((group) => group.personId === "lukas")?.tasks.map((task) => task.id),
    ).toEqual(["p-lukas"]);
  });

  it("lässt private Aufgaben am TV (ohne Person) komplett weg", () => {
    const tv = buildDailyClose(snapshot(), null);
    expect(tv.groups.flatMap((group) => group.tasks.map((task) => task.id))).not.toContain(
      "p-lukas",
    );
    expect(tv.groups.every((group) => group.personId === null)).toBe(true);
  });

  it("blendet Erledigtes aus", () => {
    const done = snapshot({
      completions: [
        {
          id: "c2",
          taskId: "d-kueche",
          personId: "nico",
          completedOn: SUNDAY,
          weekKey: WEEK,
          occurrenceKey: SUNDAY,
          points: 0,
          source: "NORMAL",
          createdAt: `${SUNDAY}T09:00:00.000Z`,
        },
      ],
    });
    expect(buildDailyClose(done, "nico").total).toBe(0);
  });
});
