import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { FORTSCHRITT_TTL_STUNDEN, ladeFortschritt, schreibeRotgruendeVerlauf } from "../scripts/lib/w9p2-offline.mjs";

describe("W39 P3: Rote Fortschrittsgruende aggregieren und TTL-Archiv", () => {
  it("archiviert alte Fortschritte nach der TTL statt sie nur zu loeschen", () => {
    expect(FORTSCHRITT_TTL_STUNDEN).toBeGreaterThan(0);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p3-test-"));
    try {
      const datei = path.join(tmp, "w9-p2-fortschritt.json");
      const daten = { schemaVersion: 2, buildId: "build-a", teile: { reconnect: { ok: true, rot: 0, results: [{ name: "x", ok: true }] } }, roteGruende: {} };
      fs.writeFileSync(datei, JSON.stringify(daten));
      const altZeit = new Date(Date.now() - (FORTSCHRITT_TTL_STUNDEN + 1) * 3600 * 1000);
      fs.utimesSync(datei, altZeit, altZeit);
      const r = ladeFortschritt(datei, { buildId: "build-a" });
      expect(r).toMatchObject({ ok: false, grund: "ttl" });
      expect(fs.existsSync(datei)).toBe(false);
      expect(r.archivDatei).toContain(path.join("archiv", "w9-p2-fortschritt-"));
      const archiv = JSON.parse(fs.readFileSync(r.archivDatei, "utf8"));
      expect(archiv.teile.reconnect.ok).toBe(true);
      expect(archiv.buildId).toBe("build-a");

      fs.writeFileSync(datei, JSON.stringify(daten));
      expect(ladeFortschritt(datei, { buildId: "build-a" })).toMatchObject({ ok: true });
      expect(fs.existsSync(datei)).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("aggregiert rote Gruende ueber Wellen", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p3-hist-"));
    try {
      const datei = path.join(tmp, "w9-p2-rotgruende-verlauf.json");
      const r1 = schreibeRotgruendeVerlauf(datei, {
        zeit: "2027-01-02T18:00:00.000Z",
        buildId: "build-a",
        roteGruende: {
          update: [{ name: "W9 P2 Teil Update-Banner", info: "Zeitbudget ueberschritten" }],
          reconnect: [],
        },
      });
      expect(r1.verlauf.gesamtAnzahl).toBe(1);
      expect(r1.verlauf.jeTeil.update.anzahl).toBe(1);
      const r2 = schreibeRotgruendeVerlauf(datei, {
        zeit: "2027-01-03T18:00:00.000Z",
        buildId: "build-b",
        roteGruende: {
          update: [
            { name: "W9 P2 Teil Update-Banner", info: "Zeitbudget ueberschritten" },
            { name: "W9 P2 Teil Update-Banner", info: "kein Ergebnis" },
          ],
          offline: [{ name: "W9 P2 Teil Offline", info: "Zeitbudget ueberschritten" }],
        },
      });
      expect(r2.verlauf.laeufe).toHaveLength(2);
      expect(r2.verlauf.gesamtAnzahl).toBe(4);
      expect(r2.verlauf.jeTeil.update).toMatchObject({ anzahl: 3, gruende: { "W9 P2 Teil Update-Banner": 3 } });
      expect(r2.verlauf.jeTeil.offline).toMatchObject({ anzahl: 1, gruende: { "W9 P2 Teil Offline": 1 } });
      expect(r2.verlauf.jeTeil.offline.letzte[0].info).toBe("Zeitbudget ueberschritten");
      expect(JSON.parse(fs.readFileSync(datei, "utf8")).gesamtAnzahl).toBe(4);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
