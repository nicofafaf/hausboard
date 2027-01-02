import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_LASTPROFIL, HYDRATION_SCHWERLAST_ROUTEN, HYDRATION_SCHWERLAST_STUFE, hydrationBudgetUeberschritten, hydrationFaelleFuerStufe, hydrationSchwerlastFaelle, hydrationTeilbericht } from "../scripts/lib/hydration-matrix.mjs";

describe("W38 P4: harte Laufzeitbremse, Teilbericht und Schwerlastlauf Stufe 28", () => {
  it("dokumentiert den Schwerlastlauf mit Stufe 28 und zwei TV-Routen", () => {
    expect(HYDRATION_SCHWERLAST_STUFE).toBe(28);
    expect(HYDRATION_SCHWERLAST_ROUTEN).toEqual(["/tv/einkauf", "/tv/budget"]);
    expect(HYDRATION_LASTPROFIL.schwerlast).toMatchObject({ stufe: 28, routen: ["/tv/einkauf", "/tv/budget"], faelle: 6 });
    const s = hydrationFaelleFuerStufe(28);
    expect(s).toMatchObject({ eigeneBurner: 28, routen: ["/tv/einkauf", "/tv/budget"], schwerlast: true });
    expect(s.faelle).toHaveLength(6);
    expect(hydrationSchwerlastFaelle()).toHaveLength(6);
  });

  it("prueft das Zeitbudget hart und baut einen Teilbericht", () => {
    expect(hydrationBudgetUeberschritten(360000, 360000)).toBe(false);
    expect(hydrationBudgetUeberschritten(360000, 360001)).toBe(true);
    const faelle = [{ key: "a", route: "/" }, { key: "b", route: "/tv" }, { key: "c", route: "/tv/budget" }];
    const pfade = { a: { ok: true }, b: { ok: false } };
    const teil = hydrationTeilbericht({
      faelle,
      pfade,
      stufen: [{ eigeneBurner: 0, ok: true }],
      dauerS: 5.2,
      budgetS: 5,
      abgebrochen: true,
    });
    expect(teil.budgetUeberschritten).toBe(true);
    expect(teil.faelleGesamt).toBe(3);
    expect(teil.faelleGeprueft).toBe(2);
    expect(teil.faelleOk).toBe(1);
    expect(teil.faelleOffen).toBe(1);
    expect(teil.offeneRouten).toEqual(["/tv/budget"]);
    expect(teil.stufenGeprueft).toBe(1);
    expect(teil.dauerS).toBe(5.2);
    expect(teil.budgetS).toBe(5);
    expect(teil.abgebrochen).toBe(true);
  });
});
