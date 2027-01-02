import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_LAST_STUFEN, SPRACHMARKE_FAELLE, hydrationFaelle, hydrationFaelleFuerStufe } from "../scripts/lib/hydration-matrix.mjs";

describe("W34 P4: Hydrationsmatrix und Laststufen", () => {
  it("hat zwoelf Routen und 36 Faelle (W37 P4)", () => {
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
  });

  it("verteilt die Routen auf die Laststufen 0/2/4/8/12/16/20/24", () => {
    const stufen = HYDRATION_LAST_STUFEN.map((n: number) => hydrationFaelleFuerStufe(n));
    expect(stufen.map((s: { eigeneBurner: number }) => s.eigeneBurner)).toEqual([0, 2, 4, 8, 12, 16, 20, 24]);
    expect(stufen.map((s: { faelle: unknown[] }) => s.faelle.length)).toEqual([6, 6, 6, 6, 3, 3, 3, 3]);
    const routen = stufen.flatMap((s: { routen: string[] }) => s.routen);
    expect(new Set(routen).size).toBe(12);
    expect(routen).toContain("/einstellungen");
    expect(routen).toContain("/tv/koppeln");
  });

  it("dokumentiert die neuen Routen", () => {
    const byRoute = Object.fromEntries(SPRACHMARKE_FAELLE.map((f: { route: string }) => [f.route, f]));
    expect(byRoute["/einstellungen"].erwartet).toEqual(expect.arrayContaining(["Settings", "Household", "People", "Language"]));
    expect(byRoute["/einstellungen"].verboten).toEqual(expect.arrayContaining(["Einstellungen", "Haushalt", "Sprache"]));
    expect(byRoute["/tv/koppeln"].erwartet).toEqual(expect.arrayContaining(["Open on the television", "Control it on the phone"]));
    expect(byRoute["/tv/koppeln"].verboten).toEqual(expect.arrayContaining(["Am Fernseher öffnen"]));
  });
});
