import { describe, expect, it } from "vitest";
import {
  BACKUP_VERSION,
  backupCounts,
  buildBackup,
  emptyBackupData,
  isBackupFile,
  type BackupData,
} from "./backup";

const data: BackupData = {
  ...emptyBackupData(),
  people: [
    {
      id: "nico",
      name: "Nico",
      role: "ADMIN",
      rotationOrder: 0,
      active: true,
      canConfirm: true,
      earnsPoints: true,
      getsReminders: true,
      expiresAt: null,
      photo: null,
      adult: true,
      soundOn: null,
      allergies: [],
      dislikes: [],
      avatarSeed: null,
      profileDoneAt: null,
      bodyStyle: null,
      hairStyle: null,
      beardStyle: null,
      browsStyle: null,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ],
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
      assigneeId: null,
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
      assigneeId: null,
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
      guestName: null,
      status: "CONFIRMED",
      reportedAt: null,
      confirmedAt: null,
      confirmedByPersonId: null,
      rejectReason: null,
      createdAt: "2026-12-05T09:00:00.000Z",
    },
  ],
  wasteAppointments: [
    { id: "wa1", kind: "rest", date: "2026-12-07", createdAt: "2026-12-01T00:00:00.000Z" },
  ],
  wasteConfirmations: [
    {
      id: "wc1",
      kind: "rest",
      date: "2026-12-07",
      putOutAt: "2026-12-06T19:00:00.000Z",
      putOutByPersonId: "nico",
      broughtInAt: null,
      broughtInByPersonId: null,
      claimedByPersonId: null,
      claimedAt: null,
      createdAt: "2026-12-06T19:00:00.000Z",
      updatedAt: "2026-12-06T19:00:00.000Z",
    },
  ],
};

describe("Sicherung", () => {
  it("zählt alle Haushaltsdaten inklusive Archiv", () => {
    const file = buildBackup(data, new Date("2026-12-06T12:00:00.000Z"));
    expect(file.app).toBe("HausBoard");
    expect(file.version).toBe(2);
    expect(file.exportedAt).toBe("2026-12-06T12:00:00.000Z");
    const counts = backupCounts(data);
    expect(Object.keys(file.counts).sort()).toEqual(Object.keys(counts).sort());
    expect(file.counts).toMatchObject({
      people: 1,
      areas: 1,
      tasks: 2,
      archivedTasks: 1,
      completions: 1,
      wasteAppointments: 1,
      wasteConfirmations: 1,
    });
    expect(file.counts.weekPacks).toBe(0);
    expect(file.counts.soloRecords).toBe(0);
  });

  it("enthält keine Anmeldegeheimnisse", () => {
    const json = JSON.stringify(buildBackup(data));
    expect(BACKUP_VERSION).toBe(2);
    for (const secret of [
      "codeHash",
      "tokenHash",
      "securityPhraseHash",
      "recoveryCodeHash",
      "privateKey",
      "credentialId",
      "endpoint",
      "session",
    ]) {
      expect(json).not.toContain(secret);
    }
  });

  it("lässt sich als Sicherungsdatei erkennen", () => {
    expect(isBackupFile(JSON.parse(JSON.stringify(buildBackup(data))))).toBe(true);
    expect(isBackupFile({ app: "HausBoard", version: 1 })).toBe(false);
    expect(isBackupFile(null)).toBe(false);
    expect(isBackupFile({ app: "Anderes", version: 2, data: {} })).toBe(false);
    expect(
      isBackupFile({
        app: "HausBoard",
        version: 2,
        exportedAt: "2026-12-06T12:00:00.000Z",
        data: { ...emptyBackupData(), people: [] },
      }),
    ).toBe(false);
  });
});
