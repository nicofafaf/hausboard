import { describe, expect, it } from "vitest";
import {
  TEAR_SNAP_AT,
  tearDistance,
  tearNotchesOpen,
  tearProgress,
  tearRelease,
  tearStage,
  tearTension,
  tearTimeline,
  tearTravel,
} from "./tear";

describe("Riss-Modell", () => {
  it("folgt dem Finger eins zu eins", () => {
    expect(tearProgress(0, 400)).toBe(0);
    expect(tearProgress(100, 400)).toBe(0.25);
    expect(tearProgress(200, 400)).toBe(0.5);
    expect(tearProgress(400, 400)).toBe(1);
    expect(tearProgress(900, 400)).toBe(1);
  });

  it("nimmt die größere Achse, damit unten und rechts gleich zählen", () => {
    expect(tearDistance(40, 120)).toBe(120);
    expect(tearDistance(-30, -10)).toBe(0);
  });

  it("reist mindestens 200 Pixel", () => {
    expect(tearTravel(300)).toBe(200);
    expect(tearTravel(900)).toBe(450);
  });

  it("schnappt bei 55 Prozent ein", () => {
    expect(tearStage(0)).toBe("zu");
    expect(tearStage(0.3)).toBe("riss");
    expect(tearStage(TEAR_SNAP_AT)).toBe("schnapp");
    expect(tearRelease(0.54)).toBe("zurueck");
    expect(tearRelease(0.55)).toBe("offen");
  });

  it("bricht sieben Kerben auf und spannt sich", () => {
    expect(tearNotchesOpen(0)).toBe(0);
    expect(tearNotchesOpen(0.5)).toBe(3);
    expect(tearNotchesOpen(1)).toBe(7);
    expect(tearTension(0)).toBeLessThan(tearTension(1));
    expect(tearTension(1)).toBe(1);
  });

  it("läuft für den Knopf in fester Zeit bis zum Ende", () => {
    expect(tearTimeline(0, 500, 1500)).toBeCloseTo(0.333, 2);
    expect(tearTimeline(0.9, 500, 1500)).toBe(1);
  });
});
