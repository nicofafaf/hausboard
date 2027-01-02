import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { ARCHIV_MAX_DATEIEN, archiviereLaufbericht, schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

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
    zeitlimitMs: 360000,
    rotProbe: false,
    abgeschlossen: true,
    abschlussMeldung: "Abschluss: Ziel erreicht (1/1 gueltige Laeufe, gewaehlt Lauf 1).",
    abklingen: { standardS: 66, maxRestLast: 4, ueberschriebenS: null, gesamtS: 0 },
    laeufe: [
      {
        lauf: 1,
        dauerS: 192.17,
        startLast: 3.1,
        endeLast: 4.2,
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

describe("W37 P5: Wrapper-Laufdauer und Rotation 11 -> 10", () => {
  it("uebernimmt die Laufdauer direkt aus dem Wrapper in Meldung und Archiv", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w37-p5-test-"));
    try {
      const outFile = path.join(tmp, "wellen", "burner-laeufe.json");
      const gesamt = bericht({ zuletztAktualisiert: "2027-01-02T18:00:00.000Z", laufDauerS: null });
      schreibeLaufbericht(outFile, gesamt);
      const r = archiviereLaufbericht(outFile, gesamt, { basisDir: tmp, laufDauerS: 431.25 });
      expect(r.archiviert).toBe(true);
      expect(r.laufDauerS).toBe(431.25);
      expect(r.meldung).toContain("Laufdauer 431.25 s");
      expect(r.meldung).not.toContain("Laufdauer 192.17 s");
      const inhalt = JSON.parse(fs.readFileSync(r.datei, "utf8"));
      expect(inhalt.laufDauerS).toBe(431.25);
      expect(inhalt.abschlussMeldung).toContain("Laufdauer 431.25 s");
      expect(inhalt.abschlussMeldung).toContain(`Archiv ${r.relativerPfad}`);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("rotationsgrenze 10 entfernt bei 11 vorhandenen plus neuem Lauf genau zwei", () => {
    expect(ARCHIV_MAX_DATEIEN).toBe(10);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w37-p5-test-"));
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
      const r = archiviereLaufbericht(outFile, gesamt, { basisDir: tmp, laufDauerS: 222.5 });
      expect(r.entfernt).toHaveLength(2);
      const dateien = fs.readdirSync(archivDir).filter((n) => n.endsWith(".json"));
      expect(dateien).toHaveLength(10);
      expect(r.meldung).toContain("Laufdauer 222.5 s");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
