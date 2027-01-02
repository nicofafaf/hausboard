import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { lastProbePunkt, lastProbeZusammenfassung } from "../scripts/lib/lastmessung.mjs";

describe("W25 P1: Lastprotokoll waehrend des Laufs", () => {
  it("teilt einen Messpunkt in eigen und fremd und rundet die Zeit", () => {
    const p = lastProbePunkt(10049.6, 9.0, 4, 7);
    expect(p.tMs).toBe(10050);
    expect(p.last).toMatchObject({ gesamt: 9, eigen: 4, fremd: 5, art: "gemischt" });
    expect(p.runnable).toBe(7);
    expect(p.momentan).toMatchObject({ gesamt: 7, eigen: 4, fremd: 3 });
  });
  it("fasst Punkte mit Maximum und Mittel der Fremdlast zusammen", () => {
    const punkte = [
      lastProbePunkt(0, 3, 2, 3),
      lastProbePunkt(10000, 8, 2, 5),
      lastProbePunkt(20000, 7, 2, 4),
    ];
    const z = lastProbeZusammenfassung(punkte);
    expect(z.punkte).toBe(3);
    expect(z.eigenMax).toBe(2);
    expect(z.fremdMax).toBe(6);
    expect(z.fremdMittel).toBe(4);
    expect(z.momentanFremdMax).toBe(3);
    expect(z.momentanFremdMittel).toBe(2);
  });
  it("liefert fuer leere Listen Nullwerte", () => {
    expect(lastProbeZusammenfassung([])).toEqual({ punkte: 0, eigenMax: 0, fremdMax: 0, fremdMittel: 0, momentanFremdMax: 0, momentanFremdMittel: 0, momentanHarnessMax: 0, momentanHarnessMittel: 0 });
  });
});
