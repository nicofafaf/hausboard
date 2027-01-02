import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { burnerZeitlimitMs } from "../scripts/lib/burner-limit.mjs";

describe("W26 P3: Wrapper-Zeitlimit aus gemessener Obergrenze", () => {
  it("setzt den Standard auf 480 s (2 x 240 s)", () => {
    expect(burnerZeitlimitMs()).toBe(480000);
  });
  it("verdoppelt die gemessene Obergrenze", () => {
    expect(burnerZeitlimitMs(239.15)).toBe(478300);
  });
  it("bleibt mindestens bei 120 s", () => {
    expect(burnerZeitlimitMs(0)).toBe(480000);
    expect(burnerZeitlimitMs(10)).toBe(120000);
  });
});
