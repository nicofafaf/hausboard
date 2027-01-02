import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { aktualisiereUebersichtAbschluss, archiviereLaufbericht, rotationBilanzTrend, schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

function bericht(over: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    erstellt: new Date().toISOString(),
    burner: 1,
    startlastGrenze: 1.2,
    maxWarteS: 30,
    startTrotz: false,
    versuche: 1,
    gueltigeZiel: 1,
    zeitlimitMs: 948000,
    zeitlimitQuelle: "verlauf",
    rotProbe: false,
    abgeschlossen: true,
    abschlussMeldung: "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1).",
    abklingen: { standardS: 66, maxRestLast: 4, ueberschriebenS: null, gesamtS: 0 },
    laeufe: [
      {
        lauf: 1,
        dauerS: 436.55,
        startLast: 2.55,
        endeLast: 9.16,
        exit: 0,
        erfolg: true,
        verworfen: false,
        gruen: 37,
        rot: 0,
        roteGruende: [],
        ausgabeEnde: "Alles grün.",
        zeitlimitMs: 948000,
        zeitlimitQuelle: "verlauf",
      },
    ],
    gewaehlt: 1,
    gueltige: [1],
    roteGueltige: [],
    ...over,
  };
}

describe("W39 P5: Zeitlimit je Lauf im Archiv und Rotationstrend der letzten zehn Laeufe", () => {
  it("speichert Zeitlimit je Lauf und die eigene Rotationsbilanz im Archiv", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p5-archiv-"));
    try {
      const outFile = path.join(tmp, "wellen", "burner-laeufe.json");
      const archivDir = path.join(tmp, "wellen", "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      for (let i = 1; i <= 11; i += 1) {
        const datei = path.join(archivDir, `burner-laeufe-2027-01-01T00-00-${String(i).padStart(2, "0")}-000Z.json`);
        fs.writeFileSync(datei, JSON.stringify(bericht()));
        const zeit = new Date(Date.UTC(2027, 0, 1, 0, 0, i));
        fs.utimesSync(datei, zeit, zeit);
      }
      const gesamt = bericht({ zuletztAktualisiert: "2027-01-02T18:00:00.000Z" });
      schreibeLaufbericht(outFile, gesamt);
      const r = archiviereLaufbericht(outFile, gesamt, { basisDir: tmp, laufDauerS: 436.55 });
      expect(r.rotation).toMatchObject({ maxDateien: 10, bestand: 10, entferntAnzahl: 2 });
      const archiv = JSON.parse(fs.readFileSync(r.datei, "utf8"));
      expect(archiv.laeufe[0].zeitlimitMs).toBe(948000);
      expect(archiv.laeufe[0].zeitlimitQuelle).toBe("verlauf");
      expect(archiv.rotation).toMatchObject({ maxDateien: 10, bestand: 10, entferntAnzahl: 2 });
      const uebersichtDatei = path.join(tmp, "wellen", "uebersicht.json");
      fs.writeFileSync(uebersichtDatei, JSON.stringify({ ok: true }));
      aktualisiereUebersichtAbschluss(uebersichtDatei, gesamt, r);
      const u = JSON.parse(fs.readFileSync(uebersichtDatei, "utf8"));
      expect(u.abschluss.rotationTrend).toMatchObject({ maxDateien: 10, bestandAktuell: 10, laeufe: expect.any(Number) });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("trendet die Rotationsbilanz der letzten zehn Laeufe", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p5-trend-"));
    try {
      const archivDir = path.join(tmp, "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      const werte = [1, 2, 3, 4, 5, 1, 2, 3, 4, 2, 5, 1];
      werte.forEach((entferntAnzahl, i) => {
        const datei = path.join(archivDir, `burner-laeufe-2027-01-${String(i + 1).padStart(2, "0")}T00-00-00-000Z.json`);
        fs.writeFileSync(
          datei,
          JSON.stringify({
            rotation: { maxDateien: 10, bestand: 10, entferntAnzahl, entfernt: [] },
            laeufe: [{ lauf: 1, dauerS: 100 + i, zeitlimitMs: 948000, zeitlimitQuelle: "verlauf" }],
          }),
        );
        const zeit = new Date(Date.UTC(2027, 0, i + 1));
        fs.utimesSync(datei, zeit, zeit);
      });
      const t = rotationBilanzTrend(archivDir, 10);
      expect(t.laeufe).toBe(10);
      expect(t.bilanz).toHaveLength(10);
      expect(t.bilanz.map((b: { entferntAnzahl: number }) => b.entferntAnzahl)).toEqual([3, 4, 5, 1, 2, 3, 4, 2, 5, 1]);
      expect(t.entferntSumme).toBe(30);
      expect(t.entferntMittel).toBe(3);
      expect(t.entferntMax).toBe(5);
      expect(t.bestandAktuell).toBe(10);
      expect(t.trend).toBe("fallend");
      expect(t.trendAenderung).toBe(-4);
      expect(t.bilanz.at(-1)).toMatchObject({ zeitlimitMs: 948000, zeitlimitQuelle: "verlauf" });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
