import { describe, expect, it } from "vitest";
import { addDays, startOfIsoWeek, weekKeyOf } from "../date";
import type { SpecialDayRecord } from "../tage/days";
import { buildTaskViews } from "./board";
import { buildWeekSummary } from "./weekSummary";
import {
  WEEK_START_PAGES,
  buildWeekStartScreen,
  leftDaysLabel,
  weekStartMonday,
  weekStartSoundLine,
} from "./weekStartScreen";
import type { Snapshot } from "../types";

const SUNDAY = "2026-12-13";
const MONDAY = "2026-12-14";

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  dayKey: SUNDAY,
  people: [
    { id: "nico", name: "Nico", role: "ADMIN", rotationOrder: 0, active: true },
    { id: "selina", name: "Selina", role: "FAMILY", rotationOrder: 1, active: true },
    { id: "lukas", name: "Lukas", role: "FAMILY", rotationOrder: 2, active: true },
    { id: "tv", name: "TV", role: "TV", rotationOrder: null, active: true },
  ],
  pauses: [],
  areas: [
    { id: "kueche", name: "Küche", floor: "0", floorOrder: 0, type: "SHARED", ownerIds: [], sortOrder: 0 },
    { id: "bad", name: "Bad", floor: "1", floorOrder: 1, type: "SHARED", ownerIds: [], sortOrder: 1 },
  ],
  tasks: [
    {
      id: "w-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Küche wischen",
      details: null,
      points: 10,
      mandatory: true,
      rhythm: { type: "weekly_rotation" },
      ownerIds: [],
      sortOrder: 0,
    },
    {
      id: "w-bad",
      areaId: "bad",
      scope: "SHARED",
      title: "Bad putzen",
      details: null,
      points: 5,
      mandatory: true,
      rhythm: { type: "weekly" },
      ownerIds: [],
      sortOrder: 1,
    },
    {
      id: "w-kueche-2",
      areaId: "kueche",
      scope: "SHARED",
      title: "Ofen",
      details: null,
      points: 5,
      mandatory: true,
      rhythm: { type: "weekly" },
      ownerIds: [],
      sortOrder: 2,
    },
    {
      id: "d-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Flächen",
      details: null,
      points: 0,
      mandatory: true,
      rhythm: { type: "daily" },
      ownerIds: [],
      sortOrder: 3,
    },
    {
      id: "p-lukas",
      areaId: "bad",
      scope: "PRIVATE",
      title: "Zimmer",
      details: null,
      points: 0,
      mandatory: false,
      rhythm: { type: "daily" },
      ownerIds: ["lukas"],
      sortOrder: 4,
    },
  ],
  completions: [],
  onUseRequests: [],
  ...overrides,
});

function build(overrides: Partial<Snapshot> = {}, specialDays: SpecialDayRecord[] = []) {
  const base = snapshot(overrides);
  const currentTasks = buildTaskViews(base);
  const nextTasks = buildTaskViews({ ...base, dayKey: MONDAY }).filter(
    (task) =>
      task.scope === "SHARED" &&
      !task.voluntary &&
      (task.due || (task.dueOn !== null && task.dueOn >= MONDAY && task.dueOn <= addDays(MONDAY, 6))),
  );
  const lastWeek = buildWeekSummary({
    dayKey: addDays(MONDAY, -1),
    people: base.people,
    tasks: currentTasks,
    completions: base.completions,
    jokers: [],
  });
  return buildWeekStartScreen({
    monday: MONDAY,
    people: base.people,
    nextTasks,
    currentTasks,
    lastWeek,
    waste: [
      {
        kind: "rest",
        label: "Restmüll",
        short: "Rest",
        tone: "rest",
        date: "2026-12-16",
        daysUntil: 2,
        confirmation: null,
        movedFrom: null,
      },
      {
        kind: "bio",
        label: "Bioabfall",
        short: "Bio",
        tone: "bio",
        date: "2026-12-17",
        daysUntil: 3,
        confirmation: null,
        movedFrom: null,
      },
      {
        kind: "papier",
        label: "Papier",
        short: "Papier",
        tone: "papier",
        date: "2026-12-23",
        daysUntil: 9,
        confirmation: null,
        movedFrom: null,
      },
    ],
    specialDays,
  });
}

describe("Sonntagscheck-Fenster", () => {
  it("beginnt Sonntag um 18:00 und endet Montag um 06:00", () => {
    expect(weekStartMonday(SUNDAY, 17 * 60 + 59)).toBeNull();
    expect(weekStartMonday(SUNDAY, 18 * 60)).toBe("2026-12-14");
    expect(weekStartMonday("2026-12-14", 5 * 60 + 59)).toBe("2026-12-14");
    expect(weekStartMonday("2026-12-14", 6 * 60)).toBeNull();
    expect(weekStartMonday("2026-12-16", 19 * 60)).toBeNull();
  });

  it("bleibt bei vier Seiten", () => {
    expect(WEEK_START_PAGES).toBe(4);
    expect(startOfIsoWeek(MONDAY)).toBe(MONDAY);
    expect(weekKeyOf(MONDAY)).toBe("2026-W51");
  });
});

describe("Sonntagscheck-Inhalt", () => {
  it("zeigt eine Zeile pro Haushaltsperson, TV bleibt außen vor", () => {
    const view = build();
    expect(view.people.slice(0, 3).map((person) => person.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(view.people.some((person) => person.name === "Gemeinsam")).toBe(true);
    expect(view.people.some((person) => person.name === "TV")).toBe(false);
    expect(view.people.reduce((sum, person) => sum + person.taskCount, 0)).toBeGreaterThan(0);
  });

  it("nimmt Punkte der letzten Woche aus dem Rückblick", () => {
    const withCompletion = snapshot({
      completions: [
        {
          id: "c1",
          taskId: "w-kueche",
          personId: "nico",
          completedOn: "2026-12-10",
          weekKey: "2026-W50",
          occurrenceKey: "2026-W50",
          points: 10,
          source: "NORMAL",
          status: "CONFIRMED",
          createdAt: "2026-12-10T09:00:00.000Z",
        },
      ],
    });
    const view = build(withCompletion);
    expect(view.people.find((person) => person.personId === "nico")?.points).toBe(10);
  });

  it("nimmt die drei ältesten offenen Aufgaben, mit Tagen", () => {
    const view = build();
    expect(view.left.length).toBeGreaterThan(0);
    expect(view.left.length).toBeLessThanOrEqual(3);
    for (const entry of view.left) {
      expect(entry.days === null || entry.days >= 0).toBe(true);
    }
    expect(view.left.map((entry) => entry.title)).toContain("Flächen");
  });

  it("zeigt Müll nur aus der kommenden Woche, mit Wochentag", () => {
    const view = build();
    expect(view.waste.map((entry) => entry.label)).toEqual(["Restmüll", "Bioabfall"]);
    expect(view.waste[0]).toMatchObject({ date: "2026-12-16", day: "Mi" });
  });

  it("zeigt Tage der kommenden Woche mit Wochentag", () => {
    const view = build({}, [
      {
        id: "d1",
        personId: "selina",
        personName: "Selina",
        kind: "BIRTHDAY",
        title: null,
        day: 19,
        month: 12,
        year: 1990,
        gift: null,
        createdByPersonId: "nico",
      },
      {
        id: "d2",
        personId: "nico",
        personName: "Nico",
        kind: "ANNIVERSARY",
        title: null,
        day: 27,
        month: 12,
        year: null,
        gift: null,
        createdByPersonId: "nico",
      },
    ]);
    expect(view.days).toHaveLength(1);
    expect(view.days[0]).toMatchObject({ date: "2026-12-19", day: "Sa" });
    expect(view.days[0]?.headline).toBe("Selina hat Geburtstag");
  });

  it("sagt den TV-Satz nur, wenn ein Bereich mehrfach dran ist", () => {
    expect(weekStartSoundLine([{ title: "A", areaName: "Küche" }])).toBeNull();
    expect(
      weekStartSoundLine([
        { title: "A", areaName: "Küche" },
        { title: "B", areaName: "Küche" },
        { title: "C", areaName: "Küche" },
        { title: "D", areaName: "Bad" },
      ]),
    ).toBe("Diese Woche ist drei Mal die Küche dran.");
    expect(weekStartSoundLine([{ title: "A", areaName: "Bad" }, { title: "B", areaName: "Bad" }])).toBe(
      "Diese Woche ist zwei Mal das Bad dran.",
    );
  });

  it("formuliert liegen gebliebene Tage ruhig", () => {
    expect(leftDaysLabel(null)).toBe("noch nie erledigt");
    expect(leftDaysLabel(0)).toBe("heute");
    expect(leftDaysLabel(1)).toBe("seit 1 Tag");
    expect(leftDaysLabel(9)).toBe("seit 9 Tagen");
  });
});
