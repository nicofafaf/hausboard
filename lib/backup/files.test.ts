import { describe, expect, it } from "vitest";
import {
  backupFileName,
  backupIsStale,
  backupSizeLabel,
  backupsToDelete,
  lastBackupLabel,
  sortBackups,
} from "./files";

const now = new Date("2026-12-11T12:00:00.000Z");

describe("Sicherungsdateien", () => {
  it("benennt mit Datum und Uhrzeit in Berlin", () => {
    expect(backupFileName(new Date("2026-12-11T02:30:00.000Z"))).toBe(
      "hausboard-2026-12-11_03-30.dump",
    );
    expect(backupFileName(new Date("2026-07-01T01:05:00.000Z"))).toBe(
      "hausboard-2026-07-01_03-05.dump",
    );
  });

  it("sortiert neueste zuerst und ignoriert fremde Dateien", () => {
    const rows = sortBackups([
      { name: "hausboard-2026-12-09_03-30.dump", mtime: new Date("2026-12-09T02:30:00Z") },
      { name: "notiz.txt", mtime: new Date("2026-12-11T02:30:00Z") },
      { name: "hausboard-2026-12-10_03-30.dump", mtime: new Date("2026-12-10T02:30:00Z") },
    ]);
    expect(rows.map((row) => row.name)).toEqual([
      "hausboard-2026-12-10_03-30.dump",
      "hausboard-2026-12-09_03-30.dump",
    ]);
  });

  it("behält die letzten 14", () => {
    const rows = Array.from({ length: 20 }, (_, index) => ({
      name: `hausboard-2026-11-${String(20 - index).padStart(2, "0")}_03-30.dump`,
      mtime: new Date(2026, 10, 20 - index),
    }));
    const drop = backupsToDelete(rows);
    expect(drop).toHaveLength(6);
    expect(drop[0]?.name).toBe("hausboard-2026-11-06_03-30.dump");
  });

  it("warnt erst nach 48 Stunden", () => {
    expect(backupIsStale(null, now)).toBe(true);
    expect(backupIsStale(new Date("2026-12-09T13:00:00Z"), now)).toBe(false);
    expect(backupIsStale(new Date("2026-12-09T11:00:00Z"), now)).toBe(true);
  });

  it("sagt heute, gestern oder mit Datum", () => {
    expect(lastBackupLabel(new Date("2026-12-11T02:30:00Z"), now)).toBe("heute 03:30");
    expect(lastBackupLabel(new Date("2026-12-10T02:30:00Z"), now)).toBe("gestern 03:30");
    expect(lastBackupLabel(new Date("2026-12-05T02:30:00Z"), now)).toBe("05.12., 03:30");
  });

  it("schreibt lesbare Größen", () => {
    expect(backupSizeLabel(900)).toBe("900 B");
    expect(backupSizeLabel(2048)).toBe("2 KB");
    expect(backupSizeLabel(3 * 1024 * 1024)).toBe("3,0 MB");
  });
});
