import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheProtokollAuswertung, bildcacheProtokollBereinigen, bildcacheProtokollEintrag, istBildcacheAltlauf, schreibeBildcacheProtokoll } from "../scripts/lib/bildcache-kurz.mjs";

const alt = { zeit: "a", ok: true, trefferquote: 0, metrik: { kopien: 0, trefferfehler: 2 } };
const alt2 = { zeit: "b", ok: false, trefferquote: 0, metrik: { kopien: 0, trefferfehler: 2 } };
const neu1 = { zeit: "c", ok: true, trefferquote: 0.25, metrik: { kopien: 2, trefferfehler: 2 } };
const neu2 = { zeit: "d", ok: true, trefferquote: 0.2, metrik: { kopien: 2, trefferfehler: 2 } };

describe("W35 P2: Bildcache-Protokoll bereinigen und getrennt auswerten", () => {
  it("erkennt Altlaeufe ohne Kopien und trennt sie von gueltigen Laeufen", () => {
    expect(istBildcacheAltlauf(alt)).toBe(true);
    expect(istBildcacheAltlauf(neu1)).toBe(false);
    const bereinigt = bildcacheProtokollBereinigen({ laeufe: [alt, neu1, alt2, neu2] });
    expect(bereinigt.laeufe.map((e: { zeit: string }) => e.zeit)).toEqual(["c", "d"]);
    expect(bereinigt.altOhneKopien.map((e: { zeit: string }) => e.zeit)).toEqual(["a", "b"]);
  });

  it("weist letzte 5 und alle getrennt aus, ohne Altlaeufe die Mittelwert-Quote zu verfaelschen", () => {
    const aus = bildcacheProtokollAuswertung({ laeufe: [alt, alt2, neu1, neu2] });
    expect(aus.altOhneKopien.anzahl).toBe(2);
    expect(aus.letzte5.anzahl).toBe(2);
    expect(aus.letzte5.mittlereTrefferquote).toBe(0.225);
    expect(aus.alle.anzahl).toBe(2);
    expect(aus.alle.mittlereTrefferquote).toBe(0.225);
    expect(aus.alle.kopienSumme).toBe(4);
    expect(aus.anzahl).toBe(2);
    expect(aus.mittlereTrefferquote).toBe(0.225);
  });

  it("bereinigt beim Schreiben und speichert Altlaeufe getrennt", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w35-p2-test-"));
    try {
      const datei = path.join(tmp, "bildcache-rotprobe.json");
      fs.writeFileSync(datei, JSON.stringify({ laeufe: [alt, alt2, neu1] }, null, 2));
      const eintrag = bildcacheProtokollEintrag({
        ok: true,
        zeit: "2027-01-02T15:00:00.000Z",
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
      expect(daten.laeufe).toHaveLength(2);
      expect(daten.laeufe.every((e: { metrik: { kopien: number } }) => e.metrik.kopien > 0)).toBe(true);
      expect(daten.altOhneKopien).toHaveLength(2);
      expect(daten.auswertung.letzte5.anzahl).toBe(2);
      expect(daten.auswertung.alle.anzahl).toBe(2);
      expect(daten.auswertung.altOhneKopien.anzahl).toBe(2);
      expect(daten.auswertung.letzte5.mittlereTrefferquote).toBe(0.25);
      expect(r.auswertung.letzte5.anzahl).toBe(2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
