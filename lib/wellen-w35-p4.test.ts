import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_LASTPROFIL, HYDRATION_LAST_STUFEN, SPRACHMARKE_FAELLE, hydrationFaelle, hydrationFaelleFuerStufe } from "../scripts/lib/hydration-matrix.mjs";

describe("W35 P4: Hydrationsmatrix mit Stufe 12 und /tv/buehne", () => {
  it("hat neun Routen und 27 Faelle", () => {
    expect(SPRACHMARKE_FAELLE.map((f: { route: string }) => f.route)).toEqual([
      "/",
      "/einkauf",
      "/personen",
      "/mehr",
      "/ausgaben",
      "/tv",
      "/einstellungen",
      "/tv/koppeln",
      "/tv/buehne",
    ]);
    expect(hydrationFaelle()).toHaveLength(27);
    expect(HYDRATION_LAST_STUFEN).toEqual([0, 2, 4, 8, 12]);
    expect(HYDRATION_LASTPROFIL.stufen).toEqual([0, 2, 4, 8, 12]);
  });

  it("verteilt die Routen auf fuenf Stufen; /tv/buehne laeuft auf Stufe 12", () => {
    const stufen = HYDRATION_LAST_STUFEN.map((n: number) => hydrationFaelleFuerStufe(n));
    expect(stufen.map((s: { eigeneBurner: number }) => s.eigeneBurner)).toEqual([0, 2, 4, 8, 12]);
    expect(stufen.map((s: { faelle: unknown[] }) => s.faelle.length)).toEqual([6, 6, 6, 6, 3]);
    const routen = stufen.flatMap((s: { routen: string[] }) => s.routen);
    expect(new Set(routen).size).toBe(9);
    expect(stufen[4].routen).toContain("/tv/buehne");
    expect(stufen.map((s: { faelle: unknown[] }) => s.faelle.length).reduce((a: number, b: number) => a + b, 0)).toBe(27);
  });

  it("nutzt fuer /tv/buehne dieselben Begriffe wie fuer /tv", () => {
    const byRoute = Object.fromEntries(SPRACHMARKE_FAELLE.map((f: { route: string }) => [f.route, f]));
    expect(byRoute["/tv/buehne"].erwartet).toEqual(byRoute["/tv"].erwartet);
    expect(byRoute["/tv/buehne"].verboten).toEqual(byRoute["/tv"].verboten);
  });
});
