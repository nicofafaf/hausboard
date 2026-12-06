import { describe, expect, it } from "vitest";
import { addDays, formatWeekRange, inSeason, isoWeekOf, startOfIsoWeek, todayKey, weekKeyOf } from "./date";

describe("Datums-Helfer", () => {
  it("berechnet ISO-Wochen inklusive Jahreswechsel", () => {
    expect(isoWeekOf("2025-12-29")).toEqual({ year: 2026, week: 1 });
    expect(isoWeekOf("2026-01-01")).toEqual({ year: 2026, week: 1 });
    expect(weekKeyOf("2026-05-13")).toBe("2026-W20");
    expect(weekKeyOf("2025-12-29")).toBe("2026-W01");
  });

  it("findet Montag und Sonntag einer Woche", () => {
    expect(startOfIsoWeek("2026-05-13")).toBe("2026-05-11");
    expect(addDays(startOfIsoWeek("2026-05-13"), 6)).toBe("2026-05-17");
    expect(formatWeekRange("2026-05-13")).toContain("11.05.2026");
  });

  it("prüft Saisonfenster über den Jahreswechsel", () => {
    expect(inSeason("2026-11-01", "11-01", "03-31")).toBe(true);
    expect(inSeason("2027-01-15", "11-01", "03-31")).toBe(true);
    expect(inSeason("2026-03-31", "11-01", "03-31")).toBe(true);
    expect(inSeason("2026-04-01", "11-01", "03-31")).toBe(false);
    expect(inSeason("2026-07-15", "11-01", "03-31")).toBe(false);
  });

  it("liefert einen Tages-Key in Europe/Berlin", () => {
    // 22:30 UTC ist in Berlin bereits der nächste Tag (Sommerzeit +2).
    expect(todayKey(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
    expect(todayKey(new Date("2026-01-01T10:00:00Z"))).toBe("2026-01-01");
  });
});
