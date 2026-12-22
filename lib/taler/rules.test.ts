import { describe, expect, it } from "vitest";
import { DAILY_POINTS, PRIVATE_POINTS, rulePoints } from "../pointsRules";
import { TALER_PER_POINT, talerForPoints } from "./rules";

describe("Taler-Regel", () => {
  it("gibt für jeden Haushaltspunkt zwei Taler", () => {
    expect(TALER_PER_POINT).toBe(2);
    expect(talerForPoints(1)).toBe(2);
    expect(talerForPoints(2)).toBe(4);
    expect(talerForPoints(3)).toBe(6);
    expect(talerForPoints(5)).toBe(10);
  });

  it("folgt der bestehenden Punkteregel", () => {
    expect(talerForPoints(rulePoints("SHARED", "daily", 4))).toBe(DAILY_POINTS * 2);
    expect(talerForPoints(rulePoints("PRIVATE", "weekly", 4))).toBe(PRIVATE_POINTS * 2);
    expect(talerForPoints(rulePoints("SHARED", "weekly", 5))).toBe(10);
  });

  it("gibt für null Punkte oder Unsinn keine Taler", () => {
    expect(talerForPoints(0)).toBe(0);
    expect(talerForPoints(-3)).toBe(0);
    expect(talerForPoints(Number.NaN)).toBe(0);
  });
});
