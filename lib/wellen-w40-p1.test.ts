import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { burnerDauerTrend } from "../scripts/lib/burner-limit.mjs";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { aktualisiereUebersichtAbschluss } from "../scripts/lib/burner-start.mjs";

describe("W40 P1: Wrapper-Zeitlimit-Trend mit Median und 90%-Perzentil", () => {
  it("rechnet Median, 90%-Perzentil und Median-Trend der letzten zehn Laufdauern", () => {
    const t = burnerDauerTrend([100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
    expect(t.anzahl).toBe(10);
    expect(t.medianS).toBe(104.5);
    expect(t.p90S).toBe(108.1);
    expect(t.medianAltS).toBe(102);
    expect(t.medianNeuS).toBe(107);
    expect(t.trend).toBe("steigend");
    expect(t.warnung).toContain("Median steigt");
    const flach = burnerDauerTrend([100, 100, 100, 100]);
    expect(flach.trend).toBe("gleich");
    expect(flach.warnung).toBeNull();
    const fallend = burnerDauerTrend([120, 110, 100, 90]);
    expect(fallend.trend).toBe("fallend");
    expect(fallend.warnung).toBeNull();
    expect(burnerDauerTrend([])).toMatchObject({ anzahl: 0, medianS: null, p90S: null, trend: "zu-wenig-daten", warnung: null });
    expect(burnerDauerTrend([42])).toMatchObject({ anzahl: 1, medianS: 42, p90S: 42, trend: "zu-wenig-daten" });
  });

  it("schreibt den Zeitlimit-Trend in uebersicht.json", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w40-p1-"));
    try {
      const datei = path.join(tmp, "uebersicht.json");
      fs.writeFileSync(datei, JSON.stringify({ ok: true }));
      const trend = burnerDauerTrend([100, 101, 102, 103, 104, 105, 106, 107, 108, 109]);
      aktualisiereUebersichtAbschluss(datei, { abgeschlossen: true, abschlussMeldung: "fertig", zeitlimitTrend: trend }, null);
      const u = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(u.ok).toBe(true);
      expect(u.abschluss.zeitlimitTrend).toMatchObject({ medianS: 104.5, p90S: 108.1, trend: "steigend" });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
