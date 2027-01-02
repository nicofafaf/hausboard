import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { schreibeBildcacheProtokoll } from "../scripts/lib/bildcache-kurz.mjs";

const lauf = {
  zeit: "2027-01-02T18:00:00.000Z",
  ok: true,
  trefferquote: 0.25,
  metrik: { screenshots: 4, kopien: 1, trefferfehler: 2 },
  punkte: [],
};

describe("W41 P3: Bildcache-Archivrotation legt das Jahresarchiv automatisch an", () => {
  it("legt beim ersten Lauf eines neuen Jahres das fehlende Jahresarchiv an und warnt nicht mehr", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w41-p3-"));
    try {
      const datei = path.join(tmp, "wellen", "bildcache-rotprobe.json");
      const archivDir = path.join(tmp, "wellen", "archiv");
      fs.mkdirSync(archivDir, { recursive: true });
      fs.writeFileSync(
        path.join(archivDir, "bildcache-altbestand-2026.json"),
        JSON.stringify({ jahr: 2026, anzahl: 0, letzteAuslagerung: "2026-12-20T12:00:00.000Z", eintraege: [] }),
      );
      const jetztMs = Date.parse("2027-01-02T12:00:00.000Z");
      const r = schreibeBildcacheProtokoll(datei, lauf, 50, { jetztMs, archivDir });
      const ziel = path.join(archivDir, "bildcache-altbestand-2027.json");
      expect(fs.existsSync(ziel)).toBe(true);
      const jahr = JSON.parse(fs.readFileSync(ziel, "utf8"));
      expect(jahr).toMatchObject({
        jahr: 2027,
        anzahl: 0,
        eintraege: [],
        automatischAngelegt: true,
        letzteAuslagerung: "2027-01-02T12:00:00.000Z",
      });
      expect(r.jahresArchiv.angelegt).toEqual([ziel]);
      expect(r.jahresArchiv.warnungen.join(" ")).not.toContain("Jahreswechsel");
      expect(r.jahresArchiv.rotationsIndex.map((e: { jahr: number }) => e.jahr)).toEqual([2026, 2027]);

      // Ein vorhandenes Jahresarchiv bleibt unangetastet.
      fs.writeFileSync(ziel, JSON.stringify({ jahr: 2027, anzahl: 1, eintraege: [{ zeit: "2027-01-01T00:00:00.000Z" }] }));
      const r2 = schreibeBildcacheProtokoll(datei, lauf, 50, { jetztMs, archivDir });
      expect(r2.jahresArchiv.angelegt).toEqual([]);
      const unveraendert = JSON.parse(fs.readFileSync(ziel, "utf8"));
      expect(unveraendert.eintraege).toHaveLength(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
