import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { ARCHIV_MAX_DATEIEN, abschlussMeldungErweitert, aktualisiereUebersichtAbschluss, archiviereLaufbericht, schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

function bericht(over: Record<string, unknown> = {}) {
  return {
    schemaVersion: 1,
    erstellt: new Date().toISOString(),
    burner: 12,
    startlastGrenze: 1.2,
    maxWarteS: 30,
    startTrotz: false,
    versuche: 1,
    gueltigeZiel: 1,
    zeitlimitMs: 360000,
    rotProbe: false,
    abgeschlossen: true,
    abschlussMeldung: "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1).",
    abklingen: { standardS: 66, maxRestLast: 4, ueberschriebenS: null, gesamtS: 0 },
    laeufe: [
      {
        lauf: 1,
        dauerS: 192.17,
        startLast: 5.63,
        endeLast: 8.62,
        exit: 0,
        erfolg: true,
        verworfen: false,
        gruen: 37,
        rot: 0,
        roteGruende: [],
        ausgabeEnde: "Alles grün.",
      },
    ],
    gewaehlt: 1,
    gueltige: [1],
    roteGueltige: [],
    ...over,
  };
}

describe("W36 P5: Archivrotation und erweiterte Abschlussmeldung", () => {
  it("behaelt hoechstens die letzten 10 Archivdateien", () => {
    expect(ARCHIV_MAX_DATEIEN).toBe(10);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w36-p5-test-"));
    try {
      const outFile = path.join(tmp, "wellen", "burner-laeufe.json");
      const archivDir = path.join(tmp, "wellen", "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      for (let i = 1; i <= 12; i += 1) {
        const datei = path.join(archivDir, `burner-laeufe-2027-01-01T00-00-${String(i).padStart(2, "0")}-000Z.json`);
        fs.writeFileSync(datei, "{}");
        const zeit = new Date(Date.UTC(2027, 0, 1, 0, 0, i));
        fs.utimesSync(datei, zeit, zeit);
      }
      const gesamt = bericht({ zuletztAktualisiert: "2027-01-02T12:00:00.000Z", laufDauerS: 192.17 });
      schreibeLaufbericht(outFile, gesamt);
      const r = archiviereLaufbericht(outFile, gesamt, { basisDir: tmp });
      expect(r.archiviert).toBe(true);
      expect(r.entfernt).toHaveLength(3);
      expect(r.relativerPfad).toBe("wellen/archiv/burner-laeufe-2027-01-02T12-00-00-000Z.json");
      const dateien = fs.readdirSync(archivDir).filter((n) => n.endsWith(".json")).sort();
      expect(dateien).toHaveLength(10);
      expect(dateien).toContain("burner-laeufe-2027-01-02T12-00-00-000Z.json");
      expect(dateien).not.toContain("burner-laeufe-2027-01-01T00-00-01-000Z.json");
      expect(dateien).not.toContain("burner-laeufe-2027-01-01T00-00-03-000Z.json");
      const archiviert = JSON.parse(fs.readFileSync(r.datei, "utf8"));
      expect(archiviert.abschlussMeldung).toContain("Laufdauer 192.17 s");
      expect(archiviert.abschlussMeldung).toContain("Archiv wellen/archiv/burner-laeufe-2027-01-02T12-00-00-000Z.json");
      expect(fs.existsSync(outFile)).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("ergaenzt die Abschlussmeldung um Laufdauer und relativen Archivpfad", () => {
    expect(
      abschlussMeldungErweitert(
        "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1).",
        192.17,
        "screenshots/wellen/archiv/burner-laeufe-x.json",
      ),
    ).toBe(
      "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1); Laufdauer 192.17 s, Archiv screenshots/wellen/archiv/burner-laeufe-x.json.",
    );
    expect(abschlussMeldungErweitert("Abschluss: Ziel nicht erreicht.", null, null)).toBe("Abschluss: Ziel nicht erreicht.");
  });

  it("schreibt Laufdauer und relativen Archivpfad in die Uebersicht", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w36-p5-test-"));
    try {
      const uebersichtDatei = path.join(tmp, "uebersicht.json");
      fs.writeFileSync(uebersichtDatei, JSON.stringify({ gesamt: 37, gruen: 37, rot: 0, ergebnisse: [] }, null, 2));
      const gesamt = bericht({
        abschlussMeldung: "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1); Laufdauer 100 s, Archiv archiv/x.json.",
      });
      const r = aktualisiereUebersichtAbschluss(uebersichtDatei, gesamt, {
        archiviert: true,
        datei: "/tmp/a.json",
        relativerPfad: "archiv/x.json",
      });
      expect(r.ok).toBe(true);
      const u = JSON.parse(fs.readFileSync(uebersichtDatei, "utf8"));
      expect(u.abschluss.meldung).toContain("Laufdauer 100 s");
      expect(u.abschluss.meldung).toContain("Archiv archiv/x.json");
      expect(u.abschluss.archivPfad).toBe("archiv/x.json");
      expect(u.abschluss.archivDatei).toBe("/tmp/a.json");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
