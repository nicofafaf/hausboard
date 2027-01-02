import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BILDCACHE_ALTBESTAND_FRIST_TAGE, bildcacheProtokollAuswertung, bildcacheProtokollBereinigen } from "../scripts/lib/bildcache-kurz.mjs";

const punkt = (id: string, quote: number, kopien: number, shots = 2) => ({ id, shots, kopien, trefferfehler: 1, trefferquote: quote });
const lauf = (zeit: string, quoteA: number, kopienA: number) => ({
  zeit,
  ok: true,
  trefferquote: quoteA,
  metrik: { screenshots: 4, kopien: kopienA + 1, trefferfehler: 2 },
  punkte: [punkt("fehlerzustande-handy-de", quoteA, kopienA), punkt("handy-en-start", 0.5, 1)],
});

describe("W37 P2: Bildpunkt-Zeitreihe und Altbestand-Frist", () => {
  it("fuehrt je Bildpunkt eine Zeitreihe und die letzten 5 Quoten", () => {
    const laeufe = [0.5, 0.25, 0.5, 0.0, 0.5, 0.75].map((q, i) => lauf(`2027-01-0${i + 1}T12:00:00.000Z`, q, q > 0 ? 1 : 0));
    const aus = bildcacheProtokollAuswertung({ laeufe });
    const a = aus.jeBildpunkt["fehlerzustande-handy-de"];
    expect(a.zeitreihe).toHaveLength(6);
    expect(a.zeitreihe.map((e: { trefferquote: number }) => e.trefferquote)).toEqual([0.5, 0.25, 0.5, 0.0, 0.5, 0.75]);
    expect(a.zeitreihe[0]).toMatchObject({ zeit: "2027-01-01T12:00:00.000Z", kopien: 1, shots: 2, trefferfehler: 1 });
    expect(a.letzte5Quoten).toEqual([0.25, 0.5, 0.0, 0.5, 0.75]);
    expect(aus.letzte5.jeBildpunkt["fehlerzustande-handy-de"].zeitreihe).toHaveLength(5);
    expect(aus.letzte5.jeBildpunkt["fehlerzustande-handy-de"].letzte5Quoten).toEqual([0.25, 0.5, 0.0, 0.5, 0.75]);
  });

  it("duennt Altbestaende nach der definierten Frist aus, Fehlversuche bleiben getrennt", () => {
    expect(BILDCACHE_ALTBESTAND_FRIST_TAGE).toBe(14);
    const alt = { zeit: "2027-01-01T00:00:00.000Z", ok: true, trefferquote: 0, metrik: { screenshots: 6, kopien: 0, trefferfehler: 2 }, punkte: [] };
    const neu = { zeit: "2027-01-10T00:00:00.000Z", ok: true, trefferquote: 0, metrik: { screenshots: 6, kopien: 0, trefferfehler: 2 }, punkte: [] };
    const fehl = { zeit: "2027-01-01T00:00:00.000Z", ok: false, trefferquote: 0, metrik: { screenshots: 0, kopien: 0, trefferfehler: 0 }, punkte: [] };
    const jetztMs = Date.parse("2027-01-20T00:00:00.000Z");
    const bereinigt = bildcacheProtokollBereinigen({ altOhneKopien: [alt, neu, fehl] }, { jetztMs });
    expect(bereinigt.altbestand.map((e: { zeit: string }) => e.zeit)).toEqual(["2027-01-10T00:00:00.000Z"]);
    expect(bereinigt.fehlversuche).toHaveLength(1);
    expect(bereinigt.altOhneKopien).toHaveLength(2);
    expect(bereinigt.altbestandAusgeduennt).toBe(1);
    const aus = bildcacheProtokollAuswertung({ altOhneKopien: [alt, neu, fehl] }, 10, { jetztMs });
    expect(aus.altOhneKopien).toMatchObject({ anzahl: 2, altbestand: 1, fehlversuche: 1, ausgeduennt: 1 });
  });
});
