import { describe, expect, it } from "vitest";
import { addDays, startOfIsoWeek, weekKeyOf } from "./date";
import {
  awardedPoints,
  evaluateRhythm,
  occurrenceKeyFor,
  rhythmLabel,
  type RhythmSpec,
} from "./rhythm";

const DAY = "2026-05-13"; // Mittwoch, ISO-Woche 20
const spec = (type: RhythmSpec["type"], extra: Partial<RhythmSpec> = {}): RhythmSpec => ({
  type,
  ...extra,
});
const daysAgo = (days: number) => addDays(DAY, -days);

describe("Tagesrhythmus", () => {
  it("ist täglich fällig, solange heute nicht erledigt", () => {
    expect(evaluateRhythm(spec("daily"), null, DAY).due).toBe(true);
    expect(evaluateRhythm(spec("daily"), daysAgo(1), DAY).due).toBe(true);
    expect(evaluateRhythm(spec("daily"), DAY, DAY).due).toBe(false);
  });

  it("nutzt den Kalendertag als Vorkommen", () => {
    expect(occurrenceKeyFor(spec("daily"), DAY)).toBe(DAY);
  });
});

describe("Wochenrhythmus", () => {
  it("bleibt offen, wenn die Woche nicht erledigt wurde – ohne Verfall", () => {
    const lastWeek = addDays(startOfIsoWeek(DAY), -3);
    const result = evaluateRhythm(spec("weekly"), lastWeek, DAY);
    expect(result.due).toBe(true);
    expect(result.overdue).toBe(false);
  });

  it("gilt als erledigt, wenn in derselben Woche abgehakt", () => {
    const monday = startOfIsoWeek(DAY);
    expect(evaluateRhythm(spec("weekly_rotation"), monday, DAY).due).toBe(false);
    expect(occurrenceKeyFor(spec("weekly_rotation"), DAY)).toBe(weekKeyOf(DAY));
  });

  it("markiert erst nach einer komplett verpassten Woche als überfällig", () => {
    const twoWeeksAgo = addDays(startOfIsoWeek(DAY), -14);
    expect(evaluateRhythm(spec("weekly"), twoWeeksAgo, DAY).overdue).toBe(true);
  });
});

describe("Intervalle", () => {
  it("every_2_weeks: fällig ab 14 Tagen", () => {
    expect(evaluateRhythm(spec("every_2_weeks"), daysAgo(13), DAY).due).toBe(false);
    expect(evaluateRhythm(spec("every_2_weeks"), daysAgo(14), DAY).due).toBe(true);
    expect(evaluateRhythm(spec("every_2_weeks"), daysAgo(15), DAY).overdue).toBe(false);
    expect(evaluateRhythm(spec("every_2_weeks"), daysAgo(21), DAY).overdue).toBe(true);
  });

  it("every_4_weeks: fällig ab 28 Tagen", () => {
    expect(evaluateRhythm(spec("every_4_weeks"), daysAgo(27), DAY).due).toBe(false);
    expect(evaluateRhythm(spec("every_4_weeks"), daysAgo(28), DAY).due).toBe(true);
  });

  it("every_3_months: fällig ab 90 Tagen", () => {
    expect(evaluateRhythm(spec("every_3_months"), daysAgo(89), DAY).due).toBe(false);
    expect(evaluateRhythm(spec("every_3_months"), daysAgo(90), DAY).due).toBe(true);
    expect(evaluateRhythm(spec("every_3_months"), daysAgo(97), DAY).overdue).toBe(true);
  });

  it("yearly: fällig ab 365 Tagen", () => {
    expect(evaluateRhythm(spec("yearly"), daysAgo(364), DAY).due).toBe(false);
    expect(evaluateRhythm(spec("yearly"), daysAgo(365), DAY).due).toBe(true);
  });

  it("every_2_3_weeks: Fenster 2–3 Wochen", () => {
    expect(evaluateRhythm(spec("every_2_3_weeks"), daysAgo(13), DAY).due).toBe(false);
    const due = evaluateRhythm(spec("every_2_3_weeks"), daysAgo(14), DAY);
    expect(due.due).toBe(true);
    expect(due.overdue).toBe(false);
    expect(evaluateRhythm(spec("every_2_3_weeks"), daysAgo(21), DAY).overdue).toBe(false);
    expect(evaluateRhythm(spec("every_2_3_weeks"), daysAgo(22), DAY).overdue).toBe(true);
  });

  it("ist ohne Erledigung fällig, aber nicht überfällig", () => {
    const result = evaluateRhythm(spec("every_4_weeks"), null, DAY);
    expect(result.due).toBe(true);
    expect(result.overdue).toBe(false);
  });
});

describe("Halbjährlich und saisonal", () => {
  it("semiannual ohne Monate: fällig ab 182 Tagen", () => {
    expect(evaluateRhythm(spec("semiannual"), daysAgo(181), DAY).due).toBe(false);
    expect(evaluateRhythm(spec("semiannual"), daysAgo(182), DAY).due).toBe(true);
  });

  it("semiannual mit Monaten: nur im Monat und einmal pro Monat", () => {
    const heizkoerper = spec("semiannual", { months: [3, 10] });
    expect(evaluateRhythm(heizkoerper, null, "2026-10-05").due).toBe(true);
    expect(evaluateRhythm(heizkoerper, null, "2026-05-13").due).toBe(false);
    expect(evaluateRhythm(heizkoerper, "2026-10-02", "2026-10-05").due).toBe(false);
    expect(evaluateRhythm(heizkoerper, "2026-03-02", "2026-10-05").due).toBe(true);
    expect(occurrenceKeyFor(heizkoerper, "2026-10-05")).toBe("2026-10");
  });

  it("seasonal: nur im Fenster 01.11.–31.03. wöchentlich fällig", () => {
    const winterdienst = spec("seasonal", { seasonFrom: "11-01", seasonTo: "03-31", cadence: "weekly" });
    expect(evaluateRhythm(winterdienst, null, "2026-12-06").due).toBe(true);
    expect(evaluateRhythm(winterdienst, null, "2027-02-10").due).toBe(true);
    expect(evaluateRhythm(winterdienst, "2026-12-02", "2026-12-06").due).toBe(false);
    const summer = evaluateRhythm(winterdienst, null, "2026-07-15");
    expect(summer.due).toBe(false);
    expect(summer.reason).toContain("außerhalb der Saison");
  });
});

describe("on_use und Punkte", () => {
  it("wird nur nach manuellem Auslösen fällig", () => {
    expect(evaluateRhythm(spec("on_use"), null, DAY).due).toBe(false);
    const requested = evaluateRhythm(spec("on_use"), null, DAY, { onUseRequestId: "req1" });
    expect(requested.due).toBe(true);
    expect(requested.occurrenceKey).toBe("on_use:req1");
  });

  it("gibt täglichen 1 Punkt und privaten 2 Punkte, weniger als gemeinsamen", () => {
    expect(awardedPoints({ scope: "SHARED", points: 15 }, spec("weekly_rotation"))).toBe(15);
    expect(awardedPoints({ scope: "SHARED", points: 15 }, spec("daily"))).toBe(1);
    expect(awardedPoints({ scope: "PRIVATE", points: 10 }, spec("weekly"))).toBe(2);
    expect(awardedPoints({ scope: "PRIVATE", points: 3 }, spec("weekly"))).toBeLessThan(
      awardedPoints({ scope: "SHARED", points: 3 }, spec("weekly")),
    );
  });

  it("beschriftet die Rhythmen auf Deutsch", () => {
    expect(rhythmLabel(spec("weekly_rotation"))).toBe("Wöchentlich (Rotation)");
    expect(rhythmLabel(spec("semiannual", { months: [3, 10] }))).toBe(
      "Halbjährlich (März, Oktober)",
    );
    expect(rhythmLabel(spec("on_use"))).toBe("Nach Bedarf");
  });
});
