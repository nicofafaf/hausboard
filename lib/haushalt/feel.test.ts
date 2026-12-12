import { describe, expect, it } from "vitest";
import {
  BUMP_MS,
  COUNT_MS,
  FEEL_MS,
  SHEET_MS,
  addPoints,
  barHeight,
  changedPeople,
  countValue,
  percentOf,
  shouldAnimate,
} from "./feel";

describe("Dauern", () => {
  it("liegen zwischen 180 und 260 ms", () => {
    for (const ms of [FEEL_MS, SHEET_MS, BUMP_MS]) {
      expect(ms).toBeGreaterThanOrEqual(180);
      expect(ms).toBeLessThanOrEqual(260);
    }
  });

  it("zählen höchstens 600 ms", () => {
    expect(COUNT_MS).toBeLessThanOrEqual(600);
  });
});

describe("Balken nach dem Erledigen", () => {
  it("wächst um genau die Punkte der Aufgabe", () => {
    expect(addPoints(7, 5)).toBe(12);
    expect(addPoints(0, 3)).toBe(3);
    expect(addPoints(12, 0)).toBe(12);
  });

  it("rechnet den Anteil neu", () => {
    expect(percentOf(addPoints(7, 5), 25)).toBeCloseTo(12 / 25);
    expect(percentOf(5, 0)).toBe(0);
  });

  it("bleibt zwischen 4 und 44 px", () => {
    expect(barHeight(0, 10)).toBe(4);
    expect(barHeight(5, 10)).toBe(22);
    expect(barHeight(10, 10)).toBe(44);
    expect(barHeight(10, 0)).toBe(4);
  });
});

describe("Zählanimation", () => {
  it("endet genau bei der Zielzahl", () => {
    expect(countValue(25, 1)).toBe(25);
    expect(countValue(7, 1)).toBe(7);
  });

  it("beginnt bei 0 und steigt nur", () => {
    expect(countValue(25, 0)).toBe(0);
    let last = -1;
    for (let step = 0; step <= 10; step += 1) {
      const value = countValue(25, step / 10);
      expect(value).toBeGreaterThanOrEqual(last);
      last = value;
    }
    expect(last).toBe(25);
  });

  it("bleibt außerhalb von 0 bis 1 stabil", () => {
    expect(countValue(25, -1)).toBe(0);
    expect(countValue(25, 2)).toBe(25);
  });
});

describe("TV: wer leuchtet auf", () => {
  const people = [
    { personId: "nico", points: 3 },
    { personId: "selina", points: 5 },
  ];

  it("nennt nur die Person mit neuem Stand", () => {
    expect(changedPeople({ nico: 1, selina: 5 }, people)).toEqual(["nico"]);
    expect(changedPeople({ nico: 3, selina: 5 }, people)).toEqual([]);
  });

  it("leuchtet beim ersten Bild nicht", () => {
    expect(changedPeople({}, people)).toEqual([]);
  });
});

describe("Reduzierte Bewegung", () => {
  it("schaltet jede Animation ab", () => {
    expect(shouldAnimate(true)).toBe(false);
    expect(shouldAnimate(false)).toBe(true);
  });
});
