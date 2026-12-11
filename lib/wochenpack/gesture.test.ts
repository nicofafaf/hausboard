import { describe, expect, it } from "vitest";
import { TEAR_OPEN_AT, tearProgress, tearRelease, tearShift, tearTravel } from "./gesture";

describe("Aufreiß-Geste", () => {
  it("rechnet nur die Bewegung nach oben als Riss", () => {
    expect(tearProgress(0, 400)).toBe(0);
    expect(tearProgress(-80, 400)).toBe(0);
    expect(tearProgress(120, 400)).toBeCloseTo(0.3);
    expect(tearProgress(400, 400)).toBe(1);
  });

  it("öffnet erst nach genug Zug und schließt darunter wieder", () => {
    expect(TEAR_OPEN_AT).toBeGreaterThan(0.2);
    expect(tearRelease(TEAR_OPEN_AT - 0.01)).toBe("close");
    expect(tearRelease(TEAR_OPEN_AT)).toBe("open");
    expect(tearRelease(1)).toBe("open");
  });

  it("folgt dem Finger seitlich nur bis zur Papierkante", () => {
    expect(tearShift(0)).toBe(0);
    expect(tearShift(12)).toBe(12);
    expect(tearShift(-12)).toBe(-12);
    expect(tearShift(200)).toBeLessThanOrEqual(28);
    expect(tearShift(-200)).toBeGreaterThanOrEqual(-28);
  });

  it("lässt den Riss genau am Finger laufen", () => {
    expect(tearTravel(411)).toBe(411);
    expect(tearTravel(226)).toBe(226);
    expect(tearTravel(80)).toBe(160);
  });
});
