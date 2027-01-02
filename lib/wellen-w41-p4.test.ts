import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { W9P2_ARCHIV_TTL_TAGE, fortschrittArchivZusammenfassung, schreibeFortschrittArchivVerlauf } from "../scripts/lib/w9p2-offline.mjs";

describe("W41 P4: W9P2-Archivverlauf mit 30-Tage-Loeschfrist und Groessenwarnung", () => {
  it("loescht Archivdateien aelter als 30 Tage und trendet die bereinigte Groesse", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w41-p4-"));
    try {
      const archiv = path.join(tmp, "archiv");
      fs.mkdirSync(archiv, { recursive: true });
      const alt = path.join(archiv, "w9-p2-fortschritt-2026-12-01T10-00-00-000Z.json");
      const frisch = path.join(archiv, "w9-p2-fortschritt-2027-01-01T10-00-00-000Z.json");
      fs.writeFileSync(alt, "alter-stand");
      fs.writeFileSync(frisch, "frisch");
      fs.utimesSync(alt, new Date("2026-12-01T10:00:00.000Z"), new Date("2026-12-01T10:00:00.000Z"));
      fs.utimesSync(frisch, new Date("2027-01-01T10:00:00.000Z"), new Date("2027-01-01T10:00:00.000Z"));
      const verlaufDatei = path.join(tmp, "w9-p2-fortschritt-archiv-verlauf.json");
      const jetztMs = Date.parse("2027-01-02T10:00:00.000Z");
      expect(W9P2_ARCHIV_TTL_TAGE).toBe(30);
      const r = schreibeFortschrittArchivVerlauf(
        verlaufDatei,
        fortschrittArchivZusammenfassung(archiv),
        { zeit: "2027-01-02T10:00:00.000Z", jetztMs, archivDir: archiv },
      );
      expect(r.bereinigung.ttlTage).toBe(30);
      expect(r.bereinigung.entfernt).toEqual([path.basename(alt)]);
      expect(r.bereinigung.entferntAnzahl).toBe(1);
      expect(fs.existsSync(alt)).toBe(false);
      expect(fs.existsSync(frisch)).toBe(true);
      expect(r.verlauf.aktuell).toMatchObject({
        anzahl: 1,
        aeltesteDatei: path.basename(frisch),
        groesseBytes: fs.statSync(frisch).size,
      });
      expect(r.verlauf.loeschfristTage).toBe(30);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("warnt bei wachsender Archivgroesse", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w41-p4-warn-"));
    try {
      const verlaufDatei = path.join(tmp, "w9-p2-fortschritt-archiv-verlauf.json");
      const zusammenfassung = (anzahl: number, groesseBytes: number) => ({
        anzahl,
        aeltesteDatei: "a.json",
        aeltesteZeit: "2027-01-01T10:00:00.000Z",
        neuesteDatei: "a.json",
        groesseBytes,
      });
      const r1 = schreibeFortschrittArchivVerlauf(verlaufDatei, zusammenfassung(1, 100), {
        zeit: "2027-01-01T10:00:00.000Z",
        jetztMs: Date.parse("2027-01-02T10:00:00.000Z"),
        archivDir: path.join(tmp, "kein-archiv"),
      });
      expect(r1.verlauf.warnungen).toEqual([]);
      const r2 = schreibeFortschrittArchivVerlauf(verlaufDatei, zusammenfassung(1, 350), {
        zeit: "2027-01-02T10:00:00.000Z",
        jetztMs: Date.parse("2027-01-02T10:00:00.000Z"),
        archivDir: path.join(tmp, "kein-archiv"),
      });
      expect(r2.verlauf.warnungen).toHaveLength(1);
      expect(r2.verlauf.warnungen[0]).toContain("Groesse steigt");
      expect(r2.verlauf.warnungen[0]).toContain("250");
      expect(r2.verlauf.warnung).toContain("Groesse steigt");
      expect(JSON.parse(fs.readFileSync(verlaufDatei, "utf8")).warnungen).toHaveLength(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
