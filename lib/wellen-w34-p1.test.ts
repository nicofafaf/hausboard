import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { teileOfflineRouten, w9p2FremdLast, w9p2OfflineBudgetMs } from "../scripts/lib/w9p2-offline.mjs";

describe("W34 P1: Offline-Teil robust gegen Fremdlast", () => {
  it("teilt die Offline-Routen in zwei disjunkte Gruppen", () => {
    const routen = ["/", "/einkauf", "/personen", "/ausgaben", "/tv"];
    const gruppen = teileOfflineRouten(routen);
    expect(gruppen.map((g: { id: string }) => g.id)).toEqual(["A", "B"]);
    expect(gruppen[0].routen).toEqual(["/", "/einkauf", "/personen"]);
    expect(gruppen[1].routen).toEqual(["/ausgaben", "/tv"]);
    expect([...gruppen[0].routen, ...gruppen[1].routen]).toEqual(routen);
    expect(teileOfflineRouten([])).toEqual([{ id: "A", routen: [] }, { id: "B", routen: [] }]);
  });

  it("koppelt das Offline-Budget an die Fremdlast", () => {
    expect(w9p2OfflineBudgetMs(180000, 0)).toBe(180000);
    expect(w9p2OfflineBudgetMs(180000, 3.9)).toBe(180000);
    expect(w9p2OfflineBudgetMs(180000, 4)).toBe(270000);
    expect(w9p2OfflineBudgetMs(180000, 8)).toBe(300000);
    expect(w9p2OfflineBudgetMs(15000, 4)).toBe(22500);
    expect(w9p2OfflineBudgetMs(15000, 8)).toBe(30000);
    expect(w9p2OfflineBudgetMs(180000, 20)).toBe(300000);
  });

  it("berechnet die Fremdlast aus Gesamtlast minus eigenen Burnern", () => {
    expect(w9p2FremdLast(12.5, 8)).toBe(4.5);
    expect(w9p2FremdLast(3, 8)).toBe(0);
    expect(w9p2FremdLast("kaputt", 8)).toBe(0);
  });
});
