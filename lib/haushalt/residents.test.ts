import { describe, expect, it } from "vitest";
import type { CompletionRecord, PersonRecord, Snapshot } from "../types";
import { buildTodayView, buildTaskViews, buildWeekView } from "./board";
import { buildWahrheit } from "./wahrheit";
import { buildScoreBoard } from "./scores";
import { buildWeekRanking } from "./weekRanking";
import { buildWeekReview, buildFourWeeks } from "./weekReview";
import { buildWeekSummary } from "./weekSummary";
import { buildWeekStartScreen } from "./weekStartScreen";
import { buildLoadBalance } from "../load";
import { rotationCandidates, assigneeForWeek } from "./rotation";
import { buildTvHouseView } from "./tvEvening";
import { buildTvView } from "../tv";
import { buildHistory } from "./history";
import { isResident, isTestAccountName, residents } from "./residents";

const DAY = "2026-12-12";

function person(
  id: string,
  name: string,
  role: string,
  extra: Partial<PersonRecord> = {},
): PersonRecord {
  return {
    id,
    name,
    role,
    rotationOrder: null,
    active: true,
    canConfirm: true,
    earnsPoints: true,
    getsReminders: true,
    expiresAt: null,
    ...extra,
  };
}

const nico = person("nico", "Nico", "ADMIN", { rotationOrder: 0 });
const selina = person("selina", "Selina", "ADMIN", { rotationOrder: 1 });
const lukas = person("lukas", "Lukas", "ADMIN", { rotationOrder: 2 });
const friend = person("biggi", "Biggi", "FRIEND");
const family = person("gregor", "Gregor", "FAMILY");
const guest = person("anna", "Anna", "GUEST");
const tv = person("tv", "Wohnzimmer", "TV");

const everyone = [nico, selina, lukas, friend, family, guest, tv];
const guestNames = ["Biggi", "Gregor", "Anna", "Wohnzimmer"];

function completion(personId: string, points: number, status = "CONFIRMED"): CompletionRecord {
  return {
    id: `${personId}-${points}`,
    taskId: "t1",
    personId,
    completedOn: DAY,
    weekKey: "2026-W50",
    occurrenceKey: "2026-W50",
    points,
    source: "NORMAL",
    guestName: null,
    status,
    reportedAt: null,
    confirmedAt: null,
    confirmedByPersonId: null,
    rejectReason: null,
    createdAt: `${DAY}T10:00:00.000Z`,
  };
}

const snapshot: Snapshot = {
  dayKey: DAY,
  people: everyone,
  pauses: [],
  areas: [
    { id: "kueche", name: "Küche", floor: "1", floorOrder: 1, type: "SHARED", ownerIds: [], sortOrder: 0 },
  ],
  tasks: [
    {
      id: "t1",
      areaId: "kueche",
      scope: "SHARED",
      title: "Küche wischen",
      details: null,
      points: 5,
      mandatory: true,
      rhythm: { type: "weekly_rotation" },
      ownerIds: [],
      sortOrder: 0,
      assigneeId: null,
    },
  ],
  completions: [
    completion("nico", 5),
    completion("selina", 5),
    completion("lukas", 3),
    completion("biggi", 9),
    completion("gregor", 9),
    completion("anna", 9),
  ],
  onUseRequests: [],
};

describe("Bewohner-Regel", () => {
  it("ist nur aktiv und Rolle ADMIN", () => {
    expect(isResident(nico)).toBe(true);
    expect(isResident(selina)).toBe(true);
    expect(isResident(lukas)).toBe(true);
    expect(isResident(friend)).toBe(false);
    expect(isResident(family)).toBe(false);
    expect(isResident(guest)).toBe(false);
    expect(isResident(tv)).toBe(false);
    expect(isResident({ ...nico, active: false })).toBe(false);
    expect(residents(everyone).map((entry) => entry.name)).toEqual(["Nico", "Selina", "Lukas"]);
  });

  it("lässt Testkonten und Dubletten in Filtern weg", () => {
    const testAdmin = person("test", "TEST", "ADMIN");
    const testFamily = person("test2", "TEST", "FAMILY");
    const duplicateNico = person("nico", "Nico", "ADMIN");
    expect(isTestAccountName("TEST")).toBe(true);
    expect(isTestAccountName("Test 2")).toBe(true);
    expect(isTestAccountName("Nico")).toBe(false);
    const filtered = residents([
      nico,
      selina,
      lukas,
      testAdmin,
      testFamily,
      duplicateNico,
      friend,
      family,
    ]);
    expect(filtered.map((entry) => entry.name)).toEqual(["Nico", "Selina", "Lukas"]);
    const history = buildHistory([], [...filtered, testAdmin, friend], DAY, {
      personId: null,
      range: "30",
    });
    expect(history.totals.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
  });
});

describe("Gäste erscheinen nirgends im Haushalt", () => {
  const text = (value: unknown) => JSON.stringify(value);

  it("Wahrheit, Punkte und Rangliste haben nur die drei Bewohner", () => {
    const wahrheit = buildWahrheit({
      people: everyone,
      completions: snapshot.completions,
      tasks: buildTaskViews(snapshot),
      dayKey: DAY,
    });
    expect(wahrheit.people.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(wahrheit.people.map((row) => row.points)).toEqual([5, 5, 3]);
    expect(wahrheit.totalPoints).toBe(13 + wahrheit.open.points);

    const scores = buildScoreBoard(everyone, snapshot.completions, DAY);
    expect(scores.rows.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(scores.rows.map((row) => row.total)).toEqual([5, 5, 3]);

    const ranking = buildWeekRanking(everyone, snapshot.completions, [], DAY);
    expect(ranking.rows.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    for (const name of guestNames) expect(text(ranking)).not.toContain(name);
  });

  it("Heute, Woche, Rotation und Lastverteilung bleiben bei den Bewohnern", () => {
    const today = buildTodayView(snapshot, "nico");
    expect(today.groups.map((group) => group.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(text(today)).not.toContain("Biggi");

    const week = buildWeekView(snapshot);
    expect(week.groups.map((group) => group.label)).toEqual(["Nico", "Selina", "Lukas", "Gemeinsam"]);
    expect(text(week)).not.toContain("Gregor");

    expect(rotationCandidates(everyone).map((entry) => entry.id)).toEqual([
      "nico",
      "selina",
      "lukas",
    ]);
    expect(assigneeForWeek(DAY, everyone, [])?.id).toBe("selina");

    const entries = snapshot.completions.map((row) => ({
      id: row.id,
      taskId: row.taskId,
      taskTitle: "Küche wischen",
      areaName: "Küche",
      personId: row.personId,
      personName: everyone.find((entry) => entry.id === row.personId)?.name ?? row.personId,
      completedOn: row.completedOn,
      points: row.points,
      source: row.source,
      occurrenceKey: row.occurrenceKey,
      createdAt: row.createdAt,
      scope: "SHARED" as const,
    }));
    const balance = buildLoadBalance(entries, everyone, DAY);
    expect([...balance.people.map((row) => row.name)].sort()).toEqual(["Lukas", "Nico", "Selina"]);
    expect(balance.totalCount).toBe(3);
    expect(text(balance)).not.toContain("Anna");
  });

  it("Wochenrückblick, Zusammenfassung und Sonntagscheck nennen nur Bewohner", () => {
    const tasks = buildTaskViews(snapshot);
    const review = buildWeekReview(
      snapshot.completions.map((row) => ({
        id: row.id,
        taskId: row.taskId,
        taskTitle: "Küche wischen",
        areaName: "Küche",
        personId: row.personId,
        personName: row.personId,
        completedOn: row.completedOn,
        points: row.points,
        source: row.source,
        occurrenceKey: row.occurrenceKey,
        createdAt: row.createdAt,
      })),
      everyone,
      tasks,
      "2026-12-19",
    );
    expect(review.people.map((row) => row.personId)).toEqual(["nico", "selina", "lukas"]);
    expect(text(review)).not.toContain("Biggi");
    const four = buildFourWeeks([], everyone, DAY);
    expect(four[3].people.map((row) => row.personId)).toEqual(["nico", "selina", "lukas"]);

    const summary = buildWeekSummary({
      dayKey: DAY,
      people: everyone,
      tasks,
      completions: snapshot.completions,
      jokers: [],
    });
    expect(summary.people.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(summary.totalPoints).toBe(13);

    const start = buildWeekStartScreen({
      monday: "2026-12-14",
      people: everyone.map((entry) => ({
        id: entry.id,
        name: entry.name,
        role: entry.role,
        active: entry.active,
        rotationOrder: entry.rotationOrder,
      })),
      nextTasks: [],
      currentTasks: [],
      lastWeek: summary,
      waste: [],
      specialDays: [],
    });
    expect(start.people.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(text(start)).not.toContain("Gregor");
  });

  it("TV-Ansichten zeigen nur die drei Bewohner", () => {
    const scores = buildScoreBoard(everyone, snapshot.completions, DAY);
    const tvView = buildTvView(snapshot, scores);
    expect(tvView.columns.map((column) => column.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(tvView.points.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(text(tvView)).not.toContain("Biggi");

    const house = buildTvHouseView({
      tasks: buildTaskViews(snapshot),
      people: everyone,
      completions: snapshot.completions,
      dayKey: DAY,
      now: new Date(`${DAY}T20:00:00.000Z`),
    });
    expect(house.people.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    for (const column of house.stage) expect(["Nico", "Selina", "Lukas"]).toContain(column.name);
    for (const name of guestNames) expect(text(house)).not.toContain(name);
  });

  it("Verlauf und „wer hat was gemacht“ lassen Gäste außen vor", () => {
    const entries = snapshot.completions.map((row) => ({
      id: row.id,
      taskId: row.taskId,
      taskTitle: "Küche wischen",
      areaName: "Küche",
      personId: row.personId,
      personName: everyone.find((entry) => entry.id === row.personId)?.name ?? row.personId,
      completedOn: row.completedOn,
      points: row.points,
      source: row.source,
      occurrenceKey: row.occurrenceKey,
      createdAt: row.createdAt,
    }));
    const history = buildHistory(entries, everyone, DAY, { personId: null, range: "30" });
    expect(history.rows.map((row) => row.personName)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(history.totals.map((row) => row.name)).toEqual(["Nico", "Selina", "Lukas"]);
    expect(history.totalPoints).toBe(13);
    for (const name of guestNames) expect(text(history)).not.toContain(name);
  });
});
