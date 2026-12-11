import { describe, expect, it } from "vitest";
import {
  TRASH_DAYS,
  isTrashExpired,
  trashCutoff,
  trashDaysLeft,
  trashSinceLabel,
} from "./papierkorb";

const now = new Date("2026-12-11T10:00:00.000Z");

describe("Papierkorb", () => {
  it("behält 30 Tage", () => {
    expect(TRASH_DAYS).toBe(30);
    expect(trashCutoff(now).toISOString()).toBe("2026-11-11T10:00:00.000Z");
  });

  it("läuft erst nach 30 Tagen ab", () => {
    expect(isTrashExpired(new Date("2026-11-11T10:00:01.000Z"), now)).toBe(false);
    expect(isTrashExpired(new Date("2026-11-11T10:00:00.000Z"), now)).toBe(true);
    expect(isTrashExpired(new Date("2026-11-10T10:00:00.000Z"), now)).toBe(true);
  });

  it("sagt seit wann, ohne negative Tage", () => {
    expect(trashSinceLabel(new Date("2026-12-11T08:00:00.000Z"), now)).toBe("heute");
    expect(trashSinceLabel(new Date("2026-12-10T08:00:00.000Z"), now)).toBe("seit 1 Tag");
    expect(trashSinceLabel(new Date("2026-11-29T08:00:00.000Z"), now)).toBe("seit 12 Tagen");
    expect(trashSinceLabel(new Date("2026-12-12T08:00:00.000Z"), now)).toBe("heute");
  });

  it("zählt die Resttage", () => {
    expect(trashDaysLeft(new Date("2026-12-11T09:00:00.000Z"), now)).toBe(30);
    expect(trashDaysLeft(new Date("2026-11-11T11:00:00.000Z"), now)).toBe(1);
    expect(trashDaysLeft(new Date("2026-11-01T11:00:00.000Z"), now)).toBe(0);
  });
});
