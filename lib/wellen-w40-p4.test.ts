import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { fortschrittArchivZusammenfassung, schreibeFortschrittArchivVerlauf } from "../scripts/lib/w9p2-offline.mjs";

describe("W40 P4: TTL-Archiv der W9P2-Fortschritte zusammenfassen und trenden", () => {
  it("zaehlt Dateien, nennt die aelteste Datei und summiert die Groesse", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w40-p4-"));
    try {
      const archiv = path.join(tmp, "archiv");
      fs.mkdirSync(archiv, { recursive: true });
      const alt = path.join(archiv, "w9-p2-fortschritt-2026-12-01T10-00-00-000Z.json");
      const neu = path.join(archiv, "w9-p2-fortschritt-2027-01-01T10-00-00-000Z.json");
      fs.writeFileSync(alt, "abcdef");
      fs.writeFileSync(neu, "abc");
      fs.writeFileSync(path.join(archiv, "fremd.json"), "ignore");
      fs.utimesSync(alt, new Date("2026-12-01T10:00:00.000Z"), new Date("2026-12-01T10:00:00.000Z"));
      fs.utimesSync(neu, new Date("2027-01-01T10:00:00.000Z"), new Date("2027-01-01T10:00:00.000Z"));
      const z = fortschrittArchivZusammenfassung(archiv);
      expect(z).toMatchObject({
        anzahl: 2,
        aeltesteDatei: path.basename(alt),
        aeltesteZeit: "2026-12-01T10:00:00.000Z",
        neuesteDatei: path.basename(neu),
        groesseBytes: 9,
      });
      expect(fortschrittArchivZusammenfassung(path.join(tmp, "fehlt"))).toMatchObject({ anzahl: 0, aeltesteDatei: null, groesseBytes: 0 });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("trendet Anzahl und Groesse ueber Laeufe", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w40-p4-verlauf-"));
    try {
      const datei = path.join(tmp, "w9-p2-fortschritt-archiv-verlauf.json");
      const r1 = schreibeFortschrittArchivVerlauf(datei, {
        anzahl: 1,
        aeltesteDatei: "a.json",
        aeltesteZeit: "2026-12-01T10:00:00.000Z",
        neuesteDatei: "a.json",
        groesseBytes: 100,
      }, { zeit: "2027-01-01T10:00:00.000Z" });
      expect(r1.verlauf.laeufe).toHaveLength(1);
      expect(r1.verlauf.trend.anzahl.richtung).toBe("zu-wenig-daten");
      const r2 = schreibeFortschrittArchivVerlauf(datei, {
        anzahl: 3,
        aeltesteDatei: "a.json",
        aeltesteZeit: "2026-12-01T10:00:00.000Z",
        neuesteDatei: "c.json",
        groesseBytes: 350,
      }, { zeit: "2027-01-02T10:00:00.000Z" });
      expect(r2.verlauf.laeufe).toHaveLength(2);
      expect(r2.verlauf.aktuell).toMatchObject({ anzahl: 3, groesseBytes: 350 });
      expect(r2.verlauf.trend.anzahl).toMatchObject({ richtung: "steigend", aenderung: 2 });
      expect(r2.verlauf.trend.groesseBytes).toMatchObject({ richtung: "steigend", aenderung: 250 });
      expect(JSON.parse(fs.readFileSync(datei, "utf8")).laeufe).toHaveLength(2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
