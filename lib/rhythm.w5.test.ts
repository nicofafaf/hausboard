import { describe, expect, it } from "vitest";
import { addDays, monthKeyOf, startOfIsoWeek, weekKeyOf } from "./date";
import {
  EVERY_X_DAYS_MAX,
  EVERY_X_DAYS_MIN,
  evaluateRhythm,
  everyDaysOf,
  nextDueOn,
  normalizeEveryDays,
  occurrenceKeyFor,
  rhythmLabel,
  type RhythmSpec,
} from "./rhythm";
import { TASK_RHYTHM_OPTIONS, parseTaskForm } from "./haushalt/taskInput";

const DAY = "2026-05-13"; // Mittwoch
const daysAgo = (days: number) => addDays(DAY, -days);
const spec = (type: RhythmSpec["type"], extra: Partial<RhythmSpec> = {}): RhythmSpec => ({
  type,
  ...extra,
});

describe("W5 – alle X Tage", () => {
  it("prüft das Intervall: ganze Zahl 2 bis 60", () => {
    expect(normalizeEveryDays(2)).toBe(2);
    expect(normalizeEveryDays(60)).toBe(60);
    expect(normalizeEveryDays("7")).toBe(7);
    expect(normalizeEveryDays(1)).toBeNull();
    expect(normalizeEveryDays(EVERY_X_DAYS_MAX + 1)).toBeNull();
    expect(normalizeEveryDays(2.5)).toBeNull();
    expect(normalizeEveryDays("abc")).toBeNull();
    expect(normalizeEveryDays("")).toBeNull();
    expect(normalizeEveryDays(null)).toBeNull();
    expect(normalizeEveryDays(true)).toBeNull();
    expect(EVERY_X_DAYS_MIN).toBe(2);
  });

  it("trägt ein deutsches Label mit der Zahl", () => {
    expect(rhythmLabel(spec("every_x_days", { everyDays: 5 }))).toBe("Alle 5 Tage");
    expect(rhythmLabel(spec("every_x_days"))).toBe("Alle 3 Tage");
    expect(everyDaysOf(spec("every_x_days", { everyDays: 99 }))).toBe(3);
  });

  it("ist nach X Tagen fällig und erst nach Kulanz überfällig", () => {
    const f5 = spec("every_x_days", { everyDays: 5 });
    expect(evaluateRhythm(f5, daysAgo(4), DAY).due).toBe(false);
    expect(evaluateRhythm(f5, daysAgo(5), DAY).due).toBe(true);
    expect(evaluateRhythm(f5, daysAgo(11), DAY).overdue).toBe(false);
    expect(evaluateRhythm(f5, daysAgo(12), DAY).overdue).toBe(true);
    expect(evaluateRhythm(f5, null, DAY).due).toBe(true);
  });

  it("nutzt den Tag als Vorkommen und setzt das nächste Datum auf Erledigung + X", () => {
    const f5 = spec("every_x_days", { everyDays: 5 });
    expect(occurrenceKeyFor(f5, DAY)).toBe(DAY);
    expect(nextDueOn(f5, DAY)).toBe(addDays(DAY, 5));
    expect(occurrenceKeyFor(f5, addDays(DAY, 1))).not.toBe(occurrenceKeyFor(f5, DAY));
    // Doppeltes Abhaken am selben Tag: gleicher Schlüssel, kein zweiter Eintrag.
    expect(occurrenceKeyFor(f5, DAY)).toBe(occurrenceKeyFor(f5, DAY));
  });
});

describe("W5 – monatlich", () => {
  it("ist je Kalendermonat fällig und ab zwei verpassten Monaten überfällig", () => {
    const m = spec("monthly");
    expect(rhythmLabel(m)).toBe("Monatlich");
    expect(occurrenceKeyFor(m, DAY)).toBe(monthKeyOf(DAY));
    expect(evaluateRhythm(m, "2026-05-01", DAY).due).toBe(false);
    expect(evaluateRhythm(m, "2026-04-28", DAY).due).toBe(true);
    expect(evaluateRhythm(m, "2026-04-28", DAY).overdue).toBe(false);
    expect(evaluateRhythm(m, "2026-03-20", DAY).overdue).toBe(true);
    expect(occurrenceKeyFor(m, "2026-06-01")).not.toBe(occurrenceKeyFor(m, DAY));
  });

  it("setzt das nächste Datum einen Monat später, am Monatsende begrenzt", () => {
    expect(nextDueOn(spec("monthly"), "2026-05-13")).toBe("2026-06-13");
    expect(nextDueOn(spec("monthly"), "2026-01-31")).toBe("2026-02-28");
    expect(nextDueOn(spec("monthly"), "2026-12-31")).toBe("2027-01-31");
  });
});

describe("W5 – täglich und wöchentlich mit Datum", () => {
  it("täglich: nächster Tag", () => {
    expect(nextDueOn(spec("daily"), DAY)).toBe(addDays(DAY, 1));
    expect(nextDueOn(spec("daily"), "2026-12-31")).toBe("2027-01-01");
  });

  it("wöchentlich: Montag der Folgewoche", () => {
    expect(nextDueOn(spec("weekly"), DAY)).toBe(addDays(startOfIsoWeek(DAY), 7));
    expect(nextDueOn(spec("weekly_rotation"), DAY)).toBe("2026-05-18");
    expect(occurrenceKeyFor(spec("weekly"), DAY)).toBe(weekKeyOf(DAY));
  });

  it("einmalig und nach Bedarf haben kein automatisches Folgedatum", () => {
    expect(nextDueOn(spec("once", { dueOn: DAY }), DAY)).toBeNull();
    expect(nextDueOn(spec("on_use"), DAY)).toBeNull();
    expect(nextDueOn(spec("every_2_weeks"), DAY)).toBe(addDays(DAY, 14));
  });
});

describe("W5 – Aufgabenformular", () => {
  const areas = [
    { id: "kueche", type: "SHARED" },
    { id: "zimmer", type: "PRIVATE" },
  ];
  const people = ["nico", "selina"];
  const base = {
    areaId: "kueche",
    title: "Pflanzen gießen",
    details: "",
    scope: "SHARED",
    rhythm: "weekly",
    points: "3",
    dueOn: "",
    ownerIds: [] as string[],
  };

  it("bietet täglich, wöchentlich, monatlich und alle X Tage an", () => {
    const werte = TASK_RHYTHM_OPTIONS.map((option) => option.value);
    expect(werte).toContain("daily");
    expect(werte).toContain("weekly");
    expect(werte).toContain("monthly");
    expect(werte).toContain("every_x_days");
    expect(TASK_RHYTHM_OPTIONS.find((option) => option.value === "every_x_days")?.label).toBe("Alle X Tage");
    expect(TASK_RHYTHM_OPTIONS.find((option) => option.value === "monthly")?.label).toBe("Monatlich");
  });

  it("nimmt alle X Tage mit gültiger Zahl an", () => {
    const ok = parseTaskForm({ ...base, rhythm: "every_x_days", everyDays: "5" }, areas, people);
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.value.rhythm).toEqual({ type: "every_x_days", everyDays: 5 });
    const monthly = parseTaskForm({ ...base, rhythm: "monthly" }, areas, people);
    expect(monthly.ok && monthly.value.rhythm).toEqual({ type: "monthly" });
  });

  it("weist fehlende, zu kleine, zu große und krumme Zahlen ab", () => {
    for (const wert of ["", "1", "61", "2.5", "abc", undefined]) {
      const result = parseTaskForm(
        { ...base, rhythm: "every_x_days", everyDays: wert } as Parameters<typeof parseTaskForm>[0],
        areas,
        people,
      );
      expect(result.ok, String(wert)).toBe(false);
    }
  });
});
