import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheArchivIndex, bildcacheTrendStatus, schreibeBildcacheProtokoll } from "../scripts/lib/bildcache-kurz.mjs";

const lauf = { zeit: "2027-01-02T18:00:00.000Z", ok: true, trefferquote: 0.25, metrik: { screenshots: 4, kopien: 1, trefferfehler: 2 }, punkte: [] };
const alt = (zeit: string) => ({ zeit, quelle: "altbestand", ok: true, metrik: { screenshots: 4, kopien: 0, trefferfehler: 1 }, punkte: [] });

describe("W39 P2: Bildcache-Trendstatus und Rotationsindex des Jahresarchivs", () => {
  it("fuehrt Trendwarnungen als eigenen Status", () => {
    expect(bildcacheTrendStatus({ trendWarnungAnzahl: 0, trendWarnungen: [] })).toEqual({
      status: "ok",
      warnungAnzahl: 0,
      warnungen: [],
    });
    const warnungen = [{ id: "fehlerzustande-handy-de", richtung: "fallend", aenderungProzent: -40, warnung: "Trend fallend" }];
    expect(bildcacheTrendStatus({ trendWarnungAnzahl: 1, trendWarnungen: warnungen })).toEqual({
      status: "warnung",
      warnungAnzahl: 1,
      warnungen,
    });
    expect(bildcacheTrendStatus(null)).toEqual({ status: "ok", warnungAnzahl: 0, warnungen: [] });
  });

  it("weist das Jahresarchiv mit Rotationsindex (Jahr, Anzahl, letzte Auslagerung) aus", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p2-test-"));
    try {
      const archivDir = path.join(tmp, "wellen", "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      fs.writeFileSync(
        path.join(archivDir, "bildcache-altbestand-2026.json"),
        JSON.stringify({ jahr: 2026, eintraege: [alt("2026-12-20T12:00:00.000Z"), alt("2026-12-21T12:00:00.000Z")] }),
      );
      fs.writeFileSync(
        path.join(archivDir, "bildcache-altbestand-2027.json"),
        JSON.stringify({ jahr: 2027, eintraege: [alt("2026-12-30T12:00:00.000Z"), alt("2026-12-31T12:00:00.000Z"), alt("2027-01-01T12:00:00.000Z")] }),
      );
      const vorher = bildcacheArchivIndex(archivDir);
      expect(vorher).toHaveLength(2);
      expect(vorher[0]).toMatchObject({ jahr: 2026, anzahl: 2, letzteAuslagerung: "2026-12-21T12:00:00.000Z" });
      expect(vorher[1]).toMatchObject({ jahr: 2027, anzahl: 3, letzteAuslagerung: "2027-01-01T12:00:00.000Z" });

      const datei = path.join(tmp, "wellen", "bildcache-rotprobe.json");
      fs.writeFileSync(datei, JSON.stringify({ laeufe: [], altOhneKopien: [alt("2026-12-13T12:00:00.000Z")] }));
      const jetztMs = Date.parse("2027-01-02T12:00:00.000Z");
      const r = schreibeBildcacheProtokoll(datei, lauf, 50, { jetztMs });
      expect(r.altbestandAusgelagert).toBe(1);
      expect(r.jahresArchiv.rotationsIndex).toEqual([
        { jahr: 2026, anzahl: 3, letzteAuslagerung: "2027-01-02T12:00:00.000Z" },
        { jahr: 2027, anzahl: 3, letzteAuslagerung: "2027-01-01T12:00:00.000Z" },
      ]);
      const archiv2026 = JSON.parse(fs.readFileSync(path.join(archivDir, "bildcache-altbestand-2026.json"), "utf8"));
      expect(archiv2026.anzahl).toBe(3);
      expect(archiv2026.letzteAuslagerung).toBe("2027-01-02T12:00:00.000Z");
      const protokoll = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(protokoll.jahresArchiv.rotationsIndex).toEqual(r.jahresArchiv.rotationsIndex);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
