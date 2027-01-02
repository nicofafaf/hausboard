import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { lastProbePunkt, lastProbeZusammenfassung } from "../scripts/lib/lastmessung.mjs";

describe("W26 P5: Lastprobe mit fremder Momentanlast", () => {
  it("nimmt die Momentanlast der fremden laufbereiten Prozesse mit auf", () => {
    const p = lastProbePunkt(10000, 20, 12, 19);
    expect(p.last).toMatchObject({ gesamt: 20, eigen: 12, fremd: 8 });
    expect(p.momentan).toMatchObject({ gesamt: 19, eigen: 12, fremd: 7 });
    expect(p.runnable).toBe(19);
  });
  it("wertet 1-min-Fremdlast und Momentan-Fremdlast gemeinsam aus", () => {
    const punkte = [
      lastProbePunkt(0, 12, 12, 13),
      lastProbePunkt(10000, 17, 12, 15),
      lastProbePunkt(20000, 21, 12, 20),
    ];
    const z = lastProbeZusammenfassung(punkte);
    expect(z).toEqual({
      punkte: 3,
      eigenMax: 12,
      fremdMax: 9,
      fremdMittel: 4.67,
      momentanFremdMax: 8,
      momentanFremdMittel: 4,
      momentanHarnessMax: 0,
      momentanHarnessMittel: 0,
    });
  });
});
