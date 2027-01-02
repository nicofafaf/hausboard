import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheProtokollAuswertung, bildcacheProtokollEintrag, schreibeBildcacheProtokoll, urteilBildcacheKurz } from "../scripts/lib/bildcache-kurz.mjs";

describe("W34 P5: Bildcache-Rotprobe mit echten Kopien-Treffern", () => {
  it("verlangt mindestens eine Kopie und Trefferquote groesser 0", () => {
    const faelle = [
      { fall: "fehlerzustande-handy-de", shots: 3, kopien: 1, trefferfehler: 1, trefferquote: 0.333 },
      { fall: "handy-en-start", shots: 3, kopien: 1, trefferfehler: 1, trefferquote: 0.333 },
    ];
    const ok = urteilBildcacheKurz({ dauerS: 8.5, trefferfehler: 2, kopien: 2, trefferquote: 0.333, faelle });
    expect(ok.ok).toBe(true);
    expect(ok.kopien).toBe(2);
    expect(ok.trefferquote).toBe(0.333);
    expect(urteilBildcacheKurz({ dauerS: 8.5, trefferfehler: 2, kopien: 0, trefferquote: 0, faelle }).ok).toBe(false);
    expect(urteilBildcacheKurz({ dauerS: 8.5, trefferfehler: 2, kopien: 2, trefferquote: 0, faelle }).ok).toBe(false);
  });

  it("wertet das Protokoll ueber die letzten Laeufe aus", () => {
    const eintraege = [0.333, 0.5, 0.25].map((q, i) => ({
      zeit: `2027-01-02T14:0${i}:00.000Z`,
      ok: true,
      trefferquote: q,
      metrik: { kopien: q * 4, trefferfehler: 2 },
    }));
    const aus = bildcacheProtokollAuswertung({ laeufe: eintraege }, 2);
    expect(aus.anzahl).toBe(2);
    expect(aus.letzteTrefferquote).toBe(0.25);
    expect(aus.mittlereTrefferquote).toBe(0.375);
    expect(aus.besteTrefferquote).toBe(0.5);
    expect(aus.kopienSumme).toBeGreaterThan(0);
  });

  it("schreibt die Auswertung mit in das Protokoll", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w34-p5-test-"));
    try {
      const datei = path.join(tmp, "bildcache-rotprobe.json");
      const eintrag = bildcacheProtokollEintrag({
        ok: true,
        zeit: "2027-01-02T14:00:00.000Z",
        dauerS: 8,
        unter20s: true,
        metrik: { screenshots: 6, kopien: 2, trefferfehler: 2, kontexte: 2 },
        faelle: [
          { fall: "fehlerzustande-handy-de", shots: 3, kopien: 1, trefferfehler: 1, trefferquote: 0.333 },
          { fall: "handy-en-start", shots: 3, kopien: 1, trefferfehler: 1, trefferquote: 0.333 },
        ],
      });
      expect(eintrag.trefferquote).toBe(0.333);
      const r = schreibeBildcacheProtokoll(datei, eintrag);
      const daten = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(r.auswertung.anzahl).toBe(1);
      expect(daten.auswertung.letzteTrefferquote).toBe(0.333);
      expect(daten.auswertung.kopienSumme).toBe(2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
