import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BILDCACHE_TREND_SCHWELLE_PROZENT, BILDCACHE_TREND_WARNUNG_QUOTE, bildcacheProtokollAuswertung, bildcacheTrend, schreibeBildcacheProtokoll } from "../scripts/lib/bildcache-kurz.mjs";

const lauf = (zeit: string, quote: number) => ({
  zeit,
  ok: true,
  trefferquote: quote,
  metrik: { screenshots: 4, kopien: 4 * quote, trefferfehler: 2 },
  punkte: [{ id: "fehlerzustande-handy-de", shots: 4, kopien: 4 * quote, trefferfehler: 2, trefferquote: quote }],
});
const alt = (zeit: string, quelle = "altbestand") => ({
  zeit,
  quelle,
  ok: true,
  metrik: { screenshots: 4, kopien: 0, trefferfehler: 1 },
  punkte: [],
});

describe("W38 P2: Bildpunkt-Trend und Jahresarchiv", () => {
  it("bewertet letzte 5 Quoten als steigend, fallend oder gleich und warnt unter der Schwelle", () => {
    expect(BILDCACHE_TREND_SCHWELLE_PROZENT).toBe(20);
    expect(BILDCACHE_TREND_WARNUNG_QUOTE).toBe(0.2);
    const stabil = bildcacheTrend([0.25, 0.25, 0.25, 0.25, 0.25]);
    expect(stabil.richtung).toBe("gleich");
    expect(stabil.aenderungProzent).toBe(0);
    expect(stabil.warnung).toBeNull();
    const fallend = bildcacheTrend([0.5, 0.4, 0.3, 0.2, 0.1]);
    expect(fallend.richtung).toBe("fallend");
    expect(fallend.aenderungProzent).toBe(-80);
    expect(fallend.warnung).toContain("fallend");
    expect(fallend.warnung).toContain("unter 0,2");
    const steigend = bildcacheTrend([0.1, 0.15, 0.2, 0.25, 0.3]);
    expect(steigend.richtung).toBe("steigend");
    expect(steigend.aenderungProzent).toBe(200);
    expect(steigend.warnung).toBeNull();
    const niedrig = bildcacheTrend([0.1, 0.1, 0.1, 0.1, 0.1]);
    expect(niedrig.richtung).toBe("gleich");
    expect(niedrig.warnung).toContain("unter 0,2");
  });

  it("nimmt den Trend und die Schwellenwarnung in die Bildpunkt-Auswertung auf", () => {
    const laeufe = [0.1, 0.1, 0.1, 0.1, 0.1].map((q, i) => lauf(`2027-01-0${i + 1}T12:00:00.000Z`, q));
    const aus = bildcacheProtokollAuswertung({ laeufe });
    expect(aus.jeBildpunkt["fehlerzustande-handy-de"].trend.richtung).toBe("gleich");
    expect(aus.jeBildpunkt["fehlerzustande-handy-de"].trend.warnung).toContain("unter 0,2");
    expect(aus.trendWarnungAnzahl).toBe(1);
    expect(aus.trendWarnungen).toEqual([
      expect.objectContaining({ id: "fehlerzustande-handy-de", warnung: expect.stringContaining("unter 0,2") }),
    ]);
    expect(aus.letzte5.jeBildpunkt["fehlerzustande-handy-de"].trend.warnung).toContain("unter 0,2");
  });

  it("lagert ausgeduennte Altbestaende in ein Jahresarchiv aus", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w38-p2-test-"));
    try {
      const datei = path.join(tmp, "wellen", "bildcache-rotprobe.json");
      fs.mkdirSync(path.dirname(datei), { recursive: true });
      const altAlt = alt("2026-12-13T12:00:00.000Z");
      const altFrisch = alt("2027-01-01T12:00:00.000Z");
      const fehl = alt("2026-12-13T12:00:00.000Z", "fehlversuch");
      fs.writeFileSync(datei, JSON.stringify({ laeufe: [], altOhneKopien: [altAlt, altFrisch, fehl] }));
      const jetztMs = Date.parse("2027-01-02T12:00:00.000Z");
      const r = schreibeBildcacheProtokoll(datei, lauf("2027-01-02T12:00:00.000Z", 0.25), 50, { jetztMs });
      expect(r.altbestandAusgeduennt).toBe(1);
      expect(r.altbestandAusgelagert).toBe(1);
      expect(r.jahresArchiv.dateien).toHaveLength(1);
      expect(r.jahresArchiv.dateien[0]).toContain(path.join("archiv", "bildcache-altbestand-2026.json"));
      expect(r.jahresArchiv.anzahl).toBe(1);
      const archiv = JSON.parse(fs.readFileSync(r.jahresArchiv.dateien[0], "utf8"));
      expect(archiv.jahr).toBe(2026);
      expect(archiv.eintraege).toHaveLength(1);
      expect(archiv.eintraege[0].zeit).toBe("2026-12-13T12:00:00.000Z");
      const protokoll = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(protokoll.altbestand.map((e: { zeit: string }) => e.zeit)).toEqual(["2027-01-01T12:00:00.000Z"]);
      expect(protokoll.fehlversuche).toHaveLength(1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
