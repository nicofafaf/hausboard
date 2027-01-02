import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_DELAYS_MS, SPRACHMARKE_FAELLE, hydrationFaelle, hydrationWarteMindestMs } from "../scripts/lib/hydration-matrix.mjs";

describe("W32 P4: Hydrationsmatrix fuer die Sprachmarke", () => {
  it("kombiniert 600/1200/1800 ms mit zwoelf Routen (W37 P4: plus /tv/einkauf, /tv/budget)", () => {
    expect(HYDRATION_DELAYS_MS).toEqual([600, 1200, 1800]);
    expect(SPRACHMARKE_FAELLE.map((f: { route: string }) => f.route)).toEqual(
      expect.arrayContaining(["/", "/einkauf", "/personen", "/mehr", "/ausgaben", "/tv", "/einstellungen", "/tv/koppeln", "/tv/buehne", "/tv/uebersicht", "/tv/einkauf", "/tv/budget"]),
    );
    const faelle = hydrationFaelle();
    expect(faelle).toHaveLength(36);
    expect(new Set(faelle.map((f: { key: string }) => f.key)).size).toBe(36);
    for (const delay of HYDRATION_DELAYS_MS) {
      expect(faelle.filter((f: { delayMs: number }) => f.delayMs === delay)).toHaveLength(12);
    }
  });
  it("dokumentiert je Route englische und verbotene deutsche Begriffe", () => {
    const byRoute = Object.fromEntries(SPRACHMARKE_FAELLE.map((f: { route: string }) => [f.route, f]));
    expect(byRoute["/"].erwartet).toEqual(expect.arrayContaining(["Today", "Control TV"]));
    expect(byRoute["/"].verboten).toEqual(expect.arrayContaining(["Heute", "Bereiche"]));
    expect(byRoute["/einkauf"].erwartet).toEqual(expect.arrayContaining(["What is missing?", "SHOPPING"]));
    expect(byRoute["/einkauf"].verboten).toEqual(expect.arrayContaining(["Was fehlt?", "Einkaufsliste"]));
    expect(byRoute["/personen"].erwartet).toEqual(expect.arrayContaining(["People", "Create person", "Role", "Save"]));
    expect(byRoute["/personen"].verboten).toEqual(expect.arrayContaining(["Personen", "Person anlegen", "Speichern", "Löschen"]));
    for (const fall of SPRACHMARKE_FAELLE) {
      expect(fall.erwartet.length).toBeGreaterThanOrEqual(3);
      expect(fall.verboten.length).toBeGreaterThanOrEqual(3);
    }
  });
  it("setzt die Mindestwartezeit passend zur Verzoegerungsstufe", () => {
    expect(hydrationWarteMindestMs(600)).toBe(360);
    expect(hydrationWarteMindestMs(1200)).toBe(720);
    expect(hydrationWarteMindestMs(1800)).toBe(1080);
  });
});
