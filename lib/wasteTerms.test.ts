import { describe, expect, it } from "vitest";
import {
  buildWasteView,
  isHazardousWaste,
  isWasteKind,
  parseWasteTerms,
  wasteOccurrences,
  wasteScheduleDates,
  type WasteScheduleView,
} from "./waste";

const apiSchedule = (overrides: Partial<WasteScheduleView> = {}): WasteScheduleView => ({
  kind: "bio",
  rhythm: "once",
  startOn: "2026-12-11",
  note: null,
  source: "API",
  terms: [
    { date: "2026-12-11", active: true },
    { date: "2026-12-29", active: true },
    { date: "2027-01-14", active: false },
  ],
  ...overrides,
});

describe("echte Termine statt Rhythmus", () => {
  it("nutzt die eingelesenen Termine statt einer Rechnung", () => {
    const dates = wasteScheduleDates(apiSchedule(), "2026-12-01", "2026-12-31");
    expect(dates).toEqual(["2026-12-11", "2026-12-29"]);
  });

  it("lässt entfallene Termine aus, ohne sie zu löschen", () => {
    const schedule = apiSchedule();
    expect(wasteScheduleDates(schedule, "2027-01-01", "2027-01-31")).toEqual([]);
    expect(schedule.terms?.some((term) => term.date === "2027-01-14")).toBe(true);
  });

  it("rechnet weiter nach Rhythmus, wenn keine echten Termine vorliegen", () => {
    const manual: WasteScheduleView = {
      kind: "rest",
      rhythm: "every_2_weeks",
      startOn: "2026-12-07",
      note: null,
    };
    expect(wasteScheduleDates(manual, "2026-12-01", "2027-01-04")).toEqual([
      "2026-12-07",
      "2026-12-21",
      "2027-01-04",
    ]);
  });

  it("verschiebt echte Termine weiterhin über Ausnahmen", () => {
    const occurrences = wasteOccurrences(apiSchedule(), "2026-12-01", [
      { kind: "bio", date: "2026-12-11", movedTo: "2026-12-12" },
      { kind: "bio", date: "2026-12-29", movedTo: null },
    ]);
    expect(occurrences.map((entry) => entry.date)).toEqual(["2026-12-12"]);
    expect(occurrences[0].movedFrom).toBe("2026-12-11");
  });

  it("zeigt importierte Termine in der Müllansicht", () => {
    const view = buildWasteView(
      [apiSchedule()],
      "2026-12-10",
      [],
      [],
    );
    const bio = view.entries.find((entry) => entry.kind === "bio");
    expect(bio?.next?.date).toBe("2026-12-11");
    expect(bio?.schedule?.source).toBe("API");
  });
});

describe("Schadstoffe und gespeicherte Termine", () => {
  it("kennt Schadstoffe als eigene Müllart", () => {
    expect(isWasteKind("schadstoff")).toBe(true);
    expect(isHazardousWaste("schadstoff")).toBe(true);
    expect(isHazardousWaste("bio")).toBe(false);
  });

  it("liest gespeicherte Termine robust", () => {
    expect(parseWasteTerms(null)).toEqual([]);
    expect(parseWasteTerms("kein json")).toEqual([]);
    expect(parseWasteTerms('{"date":"2026-12-11"}')).toEqual([]);
    expect(
      parseWasteTerms(
        '[{"date":"2027-01-02","active":true},{"date":"2026-12-11","active":false},{"date":"quatsch"}]',
      ),
    ).toEqual([
      { date: "2026-12-11", active: false },
      { date: "2027-01-02", active: true },
    ]);
  });
});
