import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_LASTPROFIL, SPRACHMARKE_FAELLE, hydrationFaelle } from "../scripts/lib/hydration-matrix.mjs";

describe("W33 P4: Hydrationsmatrix erweitert", () => {
  it("kombiniert 600/1200/1800 ms mit zwoelf Routen (W37 P4 erweitert)", () => {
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
  });
  it("dokumentiert englische und verbotene deutsche Begriffe fuer die neuen Routen", () => {
    const byRoute = Object.fromEntries(SPRACHMARKE_FAELLE.map((f: { route: string }) => [f.route, f]));
    expect(byRoute["/mehr"].erwartet).toEqual(expect.arrayContaining(["More", "The plan", "Shopping list", "Dates"]));
    expect(byRoute["/mehr"].verboten).toEqual(expect.arrayContaining(["Mehr", "Der Plan", "Einkaufsliste", "Termine"]));
    expect(byRoute["/ausgaben"].erwartet).toEqual(expect.arrayContaining(["Costs", "What did it cost?", "Totals"]));
    expect(byRoute["/ausgaben"].verboten).toEqual(expect.arrayContaining(["Ausgaben", "Was hat es gekostet?", "Summen"]));
    expect(byRoute["/tv"].erwartet).toEqual(expect.arrayContaining(["Open on the television", "The TV view is built for the large screen"]));
    expect(byRoute["/tv"].verboten).toEqual(expect.arrayContaining(["Am Fernseher öffnen", "Die TV-Ansicht"]));
  });
  it("definiert das Lastprofil mit vier eigenen Burnern", () => {
    expect(HYDRATION_LASTPROFIL.eigeneBurner).toBe(4);
    expect(HYDRATION_LASTPROFIL.maxLaufzeitS).toBeGreaterThanOrEqual(120);
  });
});
