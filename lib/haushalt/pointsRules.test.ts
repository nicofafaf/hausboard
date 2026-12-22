import { describe, expect, it } from "vitest";
import catalogJson from "../../data/tasks.json";
import type { Catalog } from "../catalog";
import { awardedPoints } from "../rhythm";
import { DAILY_POINTS, PRIVATE_POINTS, rulePoints } from "../pointsRules";

const catalog = catalogJson as unknown as Catalog;

describe("Punkteregeln für tägliche und private Aufgaben", () => {
  it("gibt allen täglichen Aufgaben Punkte, täglich > 0", () => {
    const daily = catalog.tasks.filter((task) => task.rhythm.type === "daily");
    expect(daily).toHaveLength(10);
    for (const task of daily) {
      expect(task.points, task.id).toBe(DAILY_POINTS);
      expect(task.points, task.id).toBeGreaterThan(0);
    }
  });

  it("gibt privaten Wochenaufgaben Punkte, aber weniger als gemeinsamen", () => {
    const privateWeekly = catalog.tasks.filter(
      (task) => task.scope === "private" && task.rhythm.type !== "daily",
    );
    expect(privateWeekly.length).toBeGreaterThanOrEqual(5);
    for (const task of privateWeekly) {
      expect(task.points, task.id).toBe(PRIVATE_POINTS);
    }

    const sharedWeekly = catalog.tasks.filter(
      (task) => task.scope === "shared" && task.rhythm.type === "weekly_rotation",
    );
    const comparable = sharedWeekly.filter((task) => task.points >= 3);
    expect(comparable.length).toBeGreaterThan(0);
    for (const task of comparable) {
      expect(task.points, task.id).toBeGreaterThan(PRIVATE_POINTS);
    }
  });

  it("setzt die Regel auch in der Berechnung durch: privat < gemeinsam", () => {
    const weekly = { type: "weekly" as const };
    expect(awardedPoints({ scope: "SHARED", points: 3 }, weekly)).toBe(3);
    expect(awardedPoints({ scope: "PRIVATE", points: 3 }, weekly)).toBe(2);
    expect(awardedPoints({ scope: "PRIVATE", points: 99 }, weekly)).toBeLessThan(
      awardedPoints({ scope: "SHARED", points: 3 }, weekly),
    );
    expect(awardedPoints({ scope: "SHARED", points: 0 }, { type: "daily" })).toBe(1);
    expect(awardedPoints({ scope: "PRIVATE", points: 0 }, { type: "daily" })).toBe(1);
    expect(rulePoints("PRIVATE", "weekly", 5)).toBe(PRIVATE_POINTS);
    // Katalog schreibt klein, DB groß – beide Wege ergeben dasselbe.
    expect(rulePoints("shared", "semiannual", 5)).toBe(5);
    expect(rulePoints("private", "weekly", 5)).toBe(PRIVATE_POINTS);
  });
});
