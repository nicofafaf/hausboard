import { describe, expect, it } from "vitest";
import { parseSpieleabendTage, serializeSpieleabendTage, spieleabendHeute, spieleabendAuswahlWert, SPIELEABEND_STANDARD } from "./spieleabend";

describe("W5 Spieleabend", () => {
  it("liest gültige Wochentage und verwirft Unsinn", () => {
    expect(parseSpieleabendTage("4")).toEqual([4]);
    expect(parseSpieleabendTage("6,0")).toEqual([0, 6]);
    expect(parseSpieleabendTage("4,4")).toEqual([4]);
    expect(parseSpieleabendTage("9,-1,x")).toEqual([]);
    expect(parseSpieleabendTage("")).toEqual([]);
  });

  it("setzt ohne Einstellung den bisherigen Stand", () => {
    expect(parseSpieleabendTage(null)).toEqual([...SPIELEABEND_STANDARD]);
    expect(parseSpieleabendTage(undefined)).toEqual([4, 5]);
  });

  it("schreibt und liest denselben Wert", () => {
    expect(serializeSpieleabendTage([6, 0, 6])).toBe("0,6");
    expect(spieleabendAuswahlWert([4])).toBe("4");
    expect(spieleabendAuswahlWert([])).toBe("");
    expect(parseSpieleabendTage(serializeSpieleabendTage([3]))).toEqual([3]);
  });

  it("trifft den eingestellten Wochentag", () => {
    // 2026-12-25 ist ein Freitag (weekdayIndex 4), 2026-12-26 ein Samstag (5).
    expect(spieleabendHeute("2026-12-25", [4])).toBe(true);
    expect(spieleabendHeute("2026-12-26", [4])).toBe(false);
    expect(spieleabendHeute("2026-12-26", [4, 5])).toBe(true);
    expect(spieleabendHeute("2026-12-25", [])).toBe(false);
  });
});
