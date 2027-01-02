import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_LASTPROFIL, HYDRATION_LAST_STUFEN, SPRACHMARKE_FAELLE, hydrationFaelle, hydrationFaelleFuerStufe } from "../scripts/lib/hydration-matrix.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { eigeneReserve } from "../scripts/lib/lastmessung.mjs";

describe("W37 P4: Hydrationsmatrix mit /tv/einkauf, /tv/budget und Stufe 24", () => {
  it("hat zwoelf Routen und 36 Faelle mit Zeitbudget 360 s", () => {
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
      "/tv/uebersicht",
      "/tv/einkauf",
      "/tv/budget",
    ]);
    expect(hydrationFaelle()).toHaveLength(36);
    expect(HYDRATION_LAST_STUFEN).toEqual([0, 2, 4, 8, 12, 16, 20, 24]);
    expect(HYDRATION_LASTPROFIL.stufen).toEqual([0, 2, 4, 8, 12, 16, 20, 24]);
    expect(HYDRATION_LASTPROFIL.maxLaufzeitS).toBe(360);
    expect(HYDRATION_LASTPROFIL.zeitbudgetS).toBe(360);
  });

  it("verteilt die Routen auf acht Stufen; Stufe 20 /tv/einkauf, Stufe 24 /tv/budget", () => {
    const stufen = HYDRATION_LAST_STUFEN.map((n: number) => hydrationFaelleFuerStufe(n));
    expect(stufen.map((s: { faelle: unknown[] }) => s.faelle.length)).toEqual([6, 6, 6, 6, 3, 3, 3, 3]);
    expect(new Set(stufen.flatMap((s: { routen: string[] }) => s.routen)).size).toBe(12);
    expect(stufen[6].routen).toEqual(["/tv/einkauf"]);
    expect(stufen[7].routen).toEqual(["/tv/budget"]);
  });

  it("laesst eigene Burnerlast in der 1-min-Last nachklingen, statt sie als fremd zu zaehlen", () => {
    expect(eigeneReserve(24, 12)).toBe(20.4);
    expect(eigeneReserve(20.4, 12)).toBe(17.34);
    expect(eigeneReserve(12, 12)).toBe(12);
    expect(eigeneReserve(0, 4)).toBe(4);
  });

  it("nutzt fuer /tv/einkauf und /tv/budget dieselben Begriffe wie fuer /tv", () => {
    const byRoute = Object.fromEntries(SPRACHMARKE_FAELLE.map((f: { route: string }) => [f.route, f]));
    for (const route of ["/tv/einkauf", "/tv/budget"]) {
      expect(byRoute[route].erwartet).toEqual(byRoute["/tv"].erwartet);
      expect(byRoute[route].verboten).toEqual(byRoute["/tv"].verboten);
    }
  });
});
