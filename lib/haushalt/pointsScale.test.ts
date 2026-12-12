import { describe, expect, it } from "vitest";
import { isPointLevel, normalizePoints } from "./pointsScale";

describe("Punkte-Skala", () => {
  it("rechnet die alten Werte um: 5 → 1, 10 → 3, 15 → 5", () => {
    expect(normalizePoints(5)).toBe(1);
    expect(normalizePoints(10)).toBe(3);
    expect(normalizePoints(15)).toBe(5);
  });

  it("lässt die drei Stufen stehen", () => {
    expect(normalizePoints(1)).toBe(1);
    expect(normalizePoints(3)).toBe(3);
    expect(normalizePoints(5)).toBe(1); // 5 ist der alte Wert, keine Stufe
  });

  it("legt andere Werte auf die nächste Stufe", () => {
    expect(normalizePoints(0)).toBe(1);
    expect(normalizePoints(2)).toBe(1);
    expect(normalizePoints(4)).toBe(3);
    expect(normalizePoints(8)).toBe(5);
    expect(normalizePoints(12)).toBe(5);
    expect(normalizePoints(Number.NaN)).toBe(1);
  });

  it("erkennt die drei Stufen", () => {
    expect(isPointLevel(1)).toBe(true);
    expect(isPointLevel(3)).toBe(true);
    expect(isPointLevel(5)).toBe(true);
    expect(isPointLevel(10)).toBe(false);
  });

  it("bleibt in der Summe plausibel: gleiche Reihenfolge, kleinere Zahl", () => {
    const old = [5, 10, 15];
    const sumOld = old.reduce((sum, value) => sum + value, 0);
    const mapped = old.map(normalizePoints);
    expect(mapped).toEqual([1, 3, 5]);
    expect(mapped[0]).toBeLessThan(mapped[1]);
    expect(mapped[1]).toBeLessThan(mapped[2]);
    // Klein, normal, groß bleibt unterscheidbar; die Summe fällt von 30 auf 9.
    expect(sumOld).toBe(30);
    expect(mapped.reduce((sum, value) => sum + value, 0)).toBe(9);
  });
});
