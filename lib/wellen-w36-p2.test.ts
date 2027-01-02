import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheProtokollAuswertung, bildcacheProtokollBereinigen, bildcacheProtokollEintrag, schreibeBildcacheProtokoll } from "../scripts/lib/bildcache-kurz.mjs";

const punkte1 = [
  { id: "fehlerzustande-handy-de", shots: 2, kopien: 1, trefferfehler: 1, trefferquote: 0.5 },
  { id: "handy-en-start", shots: 2, kopien: 1, trefferfehler: 1, trefferquote: 0.5 },
];
const punkte2 = [
  { id: "fehlerzustande-handy-de", shots: 2, kopien: 0, trefferfehler: 1, trefferquote: 0 },
  { id: "handy-en-start", shots: 2, kopien: 1, trefferfehler: 1, trefferquote: 0.5 },
];
const lauf1 = { zeit: "c", ok: true, trefferquote: 0.5, metrik: { screenshots: 4, kopien: 2, trefferfehler: 2 }, punkte: punkte1 };
const lauf2 = { zeit: "d", ok: true, trefferquote: 0.25, metrik: { screenshots: 4, kopien: 1, trefferfehler: 2 }, punkte: punkte2 };
const altbestand = { zeit: "a", ok: true, trefferquote: 0, metrik: { screenshots: 6, kopien: 0, trefferfehler: 2 }, punkte: [] };
const altbestand2 = { zeit: "b", ok: true, trefferquote: 0, metrik: { screenshots: 6, kopien: 0, trefferfehler: 2 }, punkte: [] };
const fehl1 = { zeit: "x", ok: false, trefferquote: 0, metrik: { screenshots: 0, kopien: 0, trefferfehler: 0 }, punkte: [] };
const fehl2 = { zeit: "y", ok: false, trefferquote: 0, metrik: { screenshots: 0, kopien: 0, trefferfehler: 0 }, punkte: [] };

describe("W36 P2: Bildcache je Bildpunkt und getrennte Fehlversuche", () => {
  it("weist Trefferquote je Bildpunkt aus", () => {
    const aus = bildcacheProtokollAuswertung({ laeufe: [lauf1, lauf2] });
    expect(aus.jeBildpunkt["fehlerzustande-handy-de"]).toMatchObject({
      anzahl: 2,
      shotsSumme: 4,
      kopienSumme: 1,
      trefferfehlerSumme: 2,
      trefferquote: 0.25,
      mittlereTrefferquote: 0.25,
      letzteTrefferquote: 0,
    });
    expect(aus.jeBildpunkt["handy-en-start"]).toMatchObject({
      anzahl: 2,
      shotsSumme: 4,
      kopienSumme: 2,
      trefferfehlerSumme: 2,
      trefferquote: 0.5,
      mittlereTrefferquote: 0.5,
      letzteTrefferquote: 0.5,
    });
    expect(aus.letzte5.jeBildpunkt["fehlerzustande-handy-de"].trefferquote).toBe(0.25);
    expect(aus.alle.jeBildpunkt["handy-en-start"].trefferquote).toBe(0.5);
  });

  it("trennt Altbestaende und Fehlversuche ohne Kopien", () => {
    const aus = bildcacheProtokollAuswertung({ laeufe: [altbestand, altbestand2, fehl1, fehl2, lauf1] });
    expect(aus.altOhneKopien).toMatchObject({
      anzahl: 4,
      altbestand: 2,
      fehlversuche: 2,
      kopienSumme: 0,
      trefferfehlerSumme: 4,
    });
    const bereinigt = bildcacheProtokollBereinigen({ laeufe: [altbestand, fehl1] });
    expect(bereinigt.altOhneKopien.map((e: { quelle: string }) => e.quelle)).toEqual(["altbestand", "fehlversuch"]);
    expect(bereinigt.altbestand).toHaveLength(1);
    expect(bereinigt.fehlversuche).toHaveLength(1);
  });

  it("schreibt Bildpunkt-Quoten und getrennte Altbestaende/Fehlversuche in das Protokoll", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w36-p2-test-"));
    try {
      const datei = path.join(tmp, "bildcache-rotprobe.json");
      fs.writeFileSync(datei, JSON.stringify({ laeufe: [altbestand, fehl1] }, null, 2));
      const eintrag = bildcacheProtokollEintrag({
        ok: true,
        zeit: "2027-01-02T16:00:00.000Z",
        dauerS: 8,
        unter20s: true,
        metrik: { screenshots: 8, kopien: 2, trefferfehler: 2, kontexte: 2 },
        faelle: [
          { fall: "fehlerzustande-handy-de", shots: 4, kopien: 1, trefferfehler: 1, trefferquote: 0.25 },
          { fall: "handy-en-start", shots: 4, kopien: 1, trefferfehler: 1, trefferquote: 0.25 },
        ],
      });
      const r = schreibeBildcacheProtokoll(datei, eintrag);
      const daten = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(daten.altOhneKopien).toHaveLength(2);
      expect(daten.altbestand).toHaveLength(1);
      expect(daten.fehlversuche).toHaveLength(1);
      expect(daten.auswertung.altOhneKopien).toMatchObject({ anzahl: 2, altbestand: 1, fehlversuche: 1 });
      expect(daten.auswertung.jeBildpunkt["fehlerzustande-handy-de"]).toMatchObject({ anzahl: 1, shotsSumme: 4, kopienSumme: 1, trefferquote: 0.25 });
      expect(daten.auswertung.alle.jeBildpunkt["handy-en-start"].trefferquote).toBe(0.25);
      expect(r.auswertung.jeBildpunkt["handy-en-start"].kopienSumme).toBe(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
