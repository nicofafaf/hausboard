import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { burnerZeitlimitAusDauern, leseLetzteLaufdauern } from "../scripts/lib/burner-limit.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { aktualisiereUebersichtAbschluss, archiviereLaufbericht, schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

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
    zeitlimitMs: 900000,
    rotProbe: false,
    abgeschlossen: true,
    abschlussMeldung: "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1).",
    abklingen: { standardS: 66, maxRestLast: 4, ueberschriebenS: null, gesamtS: 0 },
    laeufe: [
      { lauf: 1, dauerS: 473.54, exit: 0, erfolg: true, verworfen: false, gruen: 37, rot: 0, roteGruende: [] },
    ],
    gewaehlt: 1,
    gueltige: [1],
    roteGueltige: [],
    ...over,
  };
}

describe("W38 P5: automatisches Wrapper-Zeitlimit und Rotationsbilanz", () => {
  it("leitet das Zeitlimit aus den letzten Laufdauern ab", () => {
    const auto = burnerZeitlimitAusDauern([300, 473.54, 250]);
    expect(auto).toMatchObject({ basis: "verlauf", anzahl: 3, maxDauerS: 473.54, obergrenzeS: 948, ms: 948000 });
    expect(burnerZeitlimitAusDauern([100, 200])).toMatchObject({ obergrenzeS: 400, ms: 400000 });
    expect(burnerZeitlimitAusDauern([])).toMatchObject({ basis: "standard", ms: 480000 });
    expect(burnerZeitlimitAusDauern([10])).toMatchObject({ ms: 120000 });
  });

  it("liest die letzten Laufdauern aus aktivem Bericht und Archiv", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w38-p5-limit-"));
    try {
      const outFile = path.join(tmp, "wellen", "burner-laeufe.json");
      const archivDir = path.join(tmp, "wellen", "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      fs.writeFileSync(outFile, JSON.stringify(bericht({ laeufe: [{ lauf: 1, dauerS: 400, erfolg: true, verworfen: false }] })));
      const alt = path.join(archivDir, "burner-laeufe-2027-01-02T17-00-00-000Z.json");
      fs.writeFileSync(alt, JSON.stringify(bericht({ laeufe: [{ lauf: 1, dauerS: 473.54, erfolg: true, verworfen: false }] })));
      const dauern = leseLetzteLaufdauern(outFile, 5);
      expect(dauern).toEqual(expect.arrayContaining([400, 473.54]));
      expect(Math.max(...dauern)).toBe(473.54);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("weist die Rotationsbilanz in uebersicht.json aus", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w38-p5-rotation-"));
    try {
      const outFile = path.join(tmp, "wellen", "burner-laeufe.json");
      const archivDir = path.join(tmp, "wellen", "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      for (let i = 1; i <= 11; i += 1) {
        const datei = path.join(archivDir, `burner-laeufe-2027-01-01T00-00-${String(i).padStart(2, "0")}-000Z.json`);
        fs.writeFileSync(datei, "{}");
        const zeit = new Date(Date.UTC(2027, 0, 1, 0, 0, i));
        fs.utimesSync(datei, zeit, zeit);
      }
      const gesamt = bericht({ zuletztAktualisiert: "2027-01-02T18:00:00.000Z" });
      schreibeLaufbericht(outFile, gesamt);
      const r = archiviereLaufbericht(outFile, gesamt, { basisDir: tmp, laufDauerS: 473.54 });
      expect(r.maxDateien).toBe(10);
      expect(r.bestand).toBe(10);
      expect(r.entferntNamen).toHaveLength(2);
      expect(r.entferntNamen).toEqual(["burner-laeufe-2027-01-01T00-00-01-000Z.json", "burner-laeufe-2027-01-01T00-00-02-000Z.json"]);
      const uebersichtDatei = path.join(tmp, "wellen", "uebersicht.json");
      fs.writeFileSync(uebersichtDatei, JSON.stringify({ ok: true }));
      aktualisiereUebersichtAbschluss(uebersichtDatei, gesamt, r);
      const u = JSON.parse(fs.readFileSync(uebersichtDatei, "utf8"));
      expect(u.abschluss.rotation).toEqual({
        maxDateien: 10,
        bestand: 10,
        entferntAnzahl: 2,
        entfernt: ["burner-laeufe-2027-01-01T00-00-01-000Z.json", "burner-laeufe-2027-01-01T00-00-02-000Z.json"],
      });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
