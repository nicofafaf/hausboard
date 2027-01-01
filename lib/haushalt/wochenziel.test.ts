import { describe, expect, it } from "vitest";
import {
  WOCHENZIEL_STANDARD,
  fortschritt,
  parseWochenziel,
  serializeWochenziel,
  tageBisSonntag,
  wochenzielSchluessel,
} from "./wochenziel";

describe("W5 Wochenziel", () => {
  it("liest Ziele mit Standard, kein Ziel und Grenzen", () => {
    expect(parseWochenziel(null)).toBe(WOCHENZIEL_STANDARD);
    expect(parseWochenziel("")).toBe(0);
    expect(parseWochenziel("0")).toBe(0);
    expect(parseWochenziel("7")).toBe(7);
    expect(parseWochenziel("500")).toBe(99);
    expect(parseWochenziel("abc")).toBe(WOCHENZIEL_STANDARD);
    expect(parseWochenziel("3.4")).toBe(3);
  });

  it("schreibt Ziele hin und zurück", () => {
    expect(serializeWochenziel(0)).toBe("");
    expect(serializeWochenziel(8)).toBe("8");
    expect(parseWochenziel(serializeWochenziel(12))).toBe(12);
  });

  it("rechnet den Fortschritt ruhig und gedeckelt", () => {
    expect(fortschritt(3, 5)).toEqual({ ziel: 5, geschafft: 3, prozent: 60, text: "3 von 5", offen: 2 });
    expect(fortschritt(9, 5)).toEqual({ ziel: 5, geschafft: 9, prozent: 100, text: "9 von 5", offen: 0 });
    expect(fortschritt(0, 5).prozent).toBe(0);
    expect(fortschritt(4, 0)).toEqual({ ziel: 0, geschafft: 4, prozent: 0, text: "4 geschafft", offen: 0 });
  });

  it("bildet den Setting-Schlüssel je Person", () => {
    expect(wochenzielSchluessel("nico")).toBe("wochenziel:nico");
    expect(wochenzielSchluessel("selina")).not.toBe(wochenzielSchluessel("nico"));
  });

  it("zählt die Tage bis Sonntag inklusive heute", () => {
    expect(tageBisSonntag("2026-12-21")).toBe(7);
    expect(tageBisSonntag("2026-12-26")).toBe(2);
    expect(tageBisSonntag("2026-12-27")).toBe(1);
  });
});
