import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { fremdStartanteil, startLastEcht } from "../scripts/lib/burner-start.mjs";

describe("W29 P5: Startlast auf Fremdanteil stuetzen", () => {
  it("zieht eigene Burner von Last und laufbereiten Prozessen ab", () => {
    expect(fremdStartanteil(13.4, 15, 12)).toEqual({ last: 1.4, runnable: 3, eigene: 12 });
    expect(fremdStartanteil(16.5, 20, 12)).toEqual({ last: 4.5, runnable: 8, eigene: 12 });
    expect(fremdStartanteil(8, 5, 12)).toEqual({ last: 0, runnable: 0, eigene: 12 });
  });
  it("startet bei abgeklungener eigener Last sofort, wartet nur bei echter Fremdlast", () => {
    const abgeklungen = fremdStartanteil(24, 14, 12);
    expect(startLastEcht(abgeklungen.last, abgeklungen.runnable, { startlast: 1.2 }).echt).toBe(false);
    const fremd = fremdStartanteil(25, 18, 12);
    expect(startLastEcht(fremd.last, fremd.runnable, { startlast: 1.2 })).toEqual({ echt: true, grund: "host-last" });
  });
  it("fremd-unter-grenze wenn eigene Burner allein die Last tragen", () => {
    const eigen = fremdStartanteil(12.4, 12, 12);
    expect(eigen.last).toBe(0.4);
    expect(startLastEcht(eigen.last, eigen.runnable, { startlast: 1.2 }).grund).toBe("last-unter-grenze");
  });
});
