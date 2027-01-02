import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { aktualisiereUebersichtAbschluss, archiviereLaufbericht, findeLaufberichtFuerFortsetzung, schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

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
        dauerS: 100,
        startLast: 1,
        endeLast: 1,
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

describe("W35 P5: burner-12-lauf aufraeumen", () => {
  it("archiviert einen erfolgreichen Bericht und entfernt die aktive Datei", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w35-p5-test-"));
    try {
      const aktiv = path.join(tmp, "wellen", "burner-laeufe.json");
      const gesamt = bericht();
      schreibeLaufbericht(aktiv, gesamt);
      const r = archiviereLaufbericht(aktiv, gesamt);
      expect(r.archiviert).toBe(true);
      expect(fs.existsSync(aktiv)).toBe(false);
      expect(fs.existsSync(r.datei)).toBe(true);
      expect(r.datei).toContain("archiv");
      const archiviert = JSON.parse(fs.readFileSync(r.datei, "utf8"));
      expect(archiviert.abgeschlossen).toBe(true);
      expect(archiviert.abschlussMeldung).toContain("Ziel erreicht");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("archiviert nicht bei offenem Ziel und findet einen archivierten Bericht fuer die Fortsetzung", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w35-p5-test-"));
    try {
      const aktiv = path.join(tmp, "wellen", "burner-laeufe.json");
      const offen = bericht({ abgeschlossen: false, abschlussMeldung: "Abschluss: Ziel nicht erreicht (0/1 gueltige Laeufe, gewaehlt Lauf -).", gewaehlt: null, gueltige: [] });
      schreibeLaufbericht(aktiv, offen);
      const offenRes = archiviereLaufbericht(aktiv, offen);
      expect(offenRes.archiviert).toBe(false);
      expect(fs.existsSync(aktiv)).toBe(true);
      const gesamt = bericht();
      schreibeLaufbericht(aktiv, gesamt);
      const archiv = archiviereLaufbericht(aktiv, gesamt);
      const quelle = findeLaufberichtFuerFortsetzung(aktiv);
      expect(quelle.quelle).toBe("archiv");
      expect(quelle.datei).toBe(archiv.datei);
      expect(quelle.bericht.abschlussMeldung).toContain("Ziel erreicht");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("macht die Abschlussmeldung in uebersicht.json sichtbar", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w35-p5-test-"));
    try {
      const uebersichtDatei = path.join(tmp, "wellen", "uebersicht.json");
      fs.mkdirSync(path.dirname(uebersichtDatei), { recursive: true });
      fs.writeFileSync(uebersichtDatei, JSON.stringify({ gesamt: 37, gruen: 37, rot: 0, ergebnisse: [] }, null, 2));
      const gesamt = bericht();
      const r = aktualisiereUebersichtAbschluss(uebersichtDatei, gesamt, { archiviert: true, datei: "/tmp/archiv.json" });
      expect(r.ok).toBe(true);
      const u = JSON.parse(fs.readFileSync(uebersichtDatei, "utf8"));
      expect(u.gesamt).toBe(37);
      expect(u.abschluss.abgeschlossen).toBe(true);
      expect(u.abschluss.meldung).toContain("Ziel erreicht");
      expect(u.abschluss.archivDatei).toBe("/tmp/archiv.json");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
