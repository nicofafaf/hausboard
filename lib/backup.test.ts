import { describe, expect, it } from "vitest";
import { buildBackup, isBackupFile, type BackupData } from "./backup";

const data: BackupData = {
  people: [
    {
      id: "nico",
      name: "Nico",
      role: "ADMIN",
      rotationOrder: 0,
      active: true,
      adult: true,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
  pauses: [],
  areas: [
    {
      id: "kueche",
      name: "Küche",
      floor: "EG",
      floorOrder: 0,
      type: "SHARED",
      sortOrder: 0,
      ownerIds: [],
    },
  ],
  tasks: [
    {
      id: "w-kueche",
      areaId: "kueche",
      scope: "SHARED",
      title: "Große Küchenreinigung",
      details: null,
      points: 15,
      mandatory: true,
      rhythm: "weekly_rotation",
      monthsCsv: null,
      seasonFrom: null,
      seasonTo: null,
      cadence: null,
      dueOn: null,
      archivedAt: null,
      sortOrder: 0,
      ownerIds: [],
    },
    {
      id: "alt",
      areaId: "kueche",
      scope: "SHARED",
      title: "Alte Aufgabe",
      details: null,
      points: 5,
      mandatory: true,
      rhythm: "weekly",
      monthsCsv: null,
      seasonFrom: null,
      seasonTo: null,
      cadence: null,
      dueOn: null,
      archivedAt: "2026-11-01T00:00:00.000Z",
      sortOrder: 1,
      ownerIds: [],
    },
  ],
  completions: [
    {
      id: "c1",
      taskId: "w-kueche",
      personId: "nico",
      completedOn: "2026-12-05",
      weekKey: "2026-W49",
      occurrenceKey: "2026-W49",
      points: 15,
      source: "NORMAL",
      createdAt: "2026-12-05T09:00:00.000Z",
    },
  ],
  onUseRequests: [],
  shoppingItems: [],
  wasteSchedules: [],
  wasteConfirmations: [
    {
      id: "wc1",
      kind: "rest",
      date: "2026-12-07",
      putOutAt: "2026-12-06T19:00:00.000Z",
      putOutByPersonId: "nico",
      broughtInAt: null,
      broughtInByPersonId: null,
      createdAt: "2026-12-06T19:00:00.000Z",
      updatedAt: "2026-12-06T19:00:00.000Z",
    },
  ],
  wasteExceptions: [],
};

describe("Sicherung", () => {
  it("zählt alle Haushaltsdaten inklusive Archiv", () => {
    const file = buildBackup(data, new Date("2026-12-06T12:00:00.000Z"));
    expect(file.app).toBe("HausBoard");
    expect(file.version).toBe(1);
    expect(file.exportedAt).toBe("2026-12-06T12:00:00.000Z");
    expect(file.counts).toEqual({
      people: 1,
      areas: 1,
      tasks: 2,
      archivedTasks: 1,
      completions: 1,
      pauses: 0,
      onUseRequests: 0,
      shoppingItems: 0,
      wasteSchedules: 0,
      wasteConfirmations: 1,
      wasteExceptions: 0,
    });
  });

  it("enthält keine Anmeldegeheimnisse", () => {
    const json = JSON.stringify(buildBackup(data));
    expect(json).not.toContain("codeHash");
    expect(json).not.toContain("tokenHash");
    expect(json).not.toContain("session");
  });

  it("lässt sich als Sicherungsdatei erkennen", () => {
    expect(isBackupFile(JSON.parse(JSON.stringify(buildBackup(data))))).toBe(true);
    expect(isBackupFile({ app: "HausBoard", version: 2 })).toBe(false);
    expect(isBackupFile(null)).toBe(false);
    expect(isBackupFile({ app: "Anderes", version: 1, data: {} })).toBe(false);
  });
});
