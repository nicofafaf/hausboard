import { describe, expect, it } from "vitest";
import { awardedPoints, evaluateRhythm, occurrenceKeyFor, rhythmLabel } from "./rhythm";

const spec = { type: "once" as const, dueOn: "2026-12-24" };

describe("Einmalige Aufgaben", () => {
  it("ist vor dem Datum nicht fällig", () => {
    const result = evaluateRhythm(spec, null, "2026-12-23");
    expect(result.due).toBe(false);
    expect(result.overdue).toBe(false);
    expect(result.reason).toContain("geplant");
  });

  it("ist am Datum fällig und danach überfällig", () => {
    const onDay = evaluateRhythm(spec, null, "2026-12-24");
    expect(onDay.due).toBe(true);
    expect(onDay.overdue).toBe(false);

    const late = evaluateRhythm(spec, null, "2026-12-27");
    expect(late.due).toBe(true);
    expect(late.overdue).toBe(true);
    expect(late.reason).toContain("3 Tagen");
  });

  it("verschwindet nach der Erledigung dauerhaft", () => {
    const done = evaluateRhythm(spec, "2026-12-24", "2026-12-27");
    expect(done.due).toBe(false);
    expect(done.overdue).toBe(false);
    expect(done.reason).toBe("erledigt");
  });

  it("behält denselben Vorkommen-Schlüssel, egal wann abgehakt wird", () => {
    expect(occurrenceKeyFor(spec, "2026-12-24")).toBe("once:2026-12-24");
    expect(occurrenceKeyFor(spec, "2026-12-27")).toBe("once:2026-12-24");
  });

  it("gibt gemeinsamen 5 Punkte und privaten 2 Punkte", () => {
    expect(awardedPoints({ scope: "SHARED", points: 5 }, spec)).toBe(5);
    expect(awardedPoints({ scope: "PRIVATE", points: 5 }, spec)).toBe(2);
    expect(rhythmLabel(spec)).toBe("Einmalig");
  });
});
