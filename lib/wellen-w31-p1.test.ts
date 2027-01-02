import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { eigenesAbklingen } from "../scripts/lib/burner-start.mjs";

describe("W31 P1: Abklingen der eigenen Burner zwischen Wrapper-Versuchen", () => {
  it("wartet bei 12 Burnern bis der Eigenanteil hoechstens 4 ist", () => {
    const r = eigenesAbklingen(12);
    expect(r.maxRestLast).toBe(4);
    expect(r.s).toBe(66);
    expect(r.ms).toBe(66000);
  });
  it("wartet nicht, wenn die eigene Last schon unter der Restgrenze liegt", () => {
    expect(eigenesAbklingen(4).ms).toBe(0);
    expect(eigenesAbklingen(0).ms).toBe(0);
  });
  it("rechnet mit eigener Restgrenze und Zeitkonstante", () => {
    const r = eigenesAbklingen(12, { maxRestLast: 2 });
    expect(r.s).toBe(Math.round(60 * Math.log(6)));
    const kurz = eigenesAbklingen(12, { maxRestLast: 4, tauS: 30 });
    expect(kurz.s).toBe(33);
  });
});
