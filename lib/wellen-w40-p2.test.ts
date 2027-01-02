import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { hydrationSchwerlastEintrag, schreibeHydrationSchwerlastVerlauf } from "../scripts/lib/hydration-matrix.mjs";

function ergebnis(dauerS: number, lastWaehrend: number, lastNachher: number) {
  return {
    generatedAt: "2027-01-02T18:00:00.000Z",
    sprachmarke: {
      ok: true,
      dauerS,
      budgetS: 360,
      schwerlast: true,
      teilbericht: {
        faelleGesamt: 12,
        faelleOk: 12,
        stufen: [
          {
            eigeneBurner: 32,
            routen: ["/tv/einkauf", "/tv/budget", "/tv/buehne", "/tv/uebersicht"],
            faelle: 12,
            ok: true,
            lastWaehrend,
            lastNachher,
          },
        ],
      },
    },
  };
}

describe("W40 P2: Hydrations-Schwerlastlauf mit Trend ueber Laeufe", () => {
  it("normalisiert ein w10-p1-Ergebnis zu einem Schwerlast-Eintrag", () => {
    const e = hydrationSchwerlastEintrag(ergebnis(48.07, 20.53, 28.05), { buildId: "build-x" });
    expect(e).toMatchObject({
      zeit: "2027-01-02T18:00:00.000Z",
      ok: true,
      dauerS: 48.07,
      budgetS: 360,
      stufe: 32,
      routen: ["/tv/einkauf", "/tv/budget", "/tv/buehne", "/tv/uebersicht"],
      faelleGesamt: 12,
      faelleOk: 12,
      lastWaehrend: 20.53,
      lastNachher: 28.05,
      buildId: "build-x",
    });
  });

  it("fuehrt den Verlauf und trendet Dauer sowie Last", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w40-p2-"));
    try {
      const datei = path.join(tmp, "hydration-schwerlast-verlauf.json");
      const r1 = schreibeHydrationSchwerlastVerlauf(datei, hydrationSchwerlastEintrag(ergebnis(40, 18, 22)));
      expect(r1.verlauf.laeufe).toHaveLength(1);
      expect(r1.verlauf.aktuell.dauerS).toBe(40);
      expect(r1.verlauf.trend.dauer.richtung).toBe("zu-wenig-daten");
      const r2 = schreibeHydrationSchwerlastVerlauf(datei, hydrationSchwerlastEintrag(ergebnis(48.07, 20.53, 28.05)));
      expect(r2.verlauf.laeufe).toHaveLength(2);
      expect(r2.verlauf.aktuell.dauerS).toBe(48.07);
      expect(r2.verlauf.trend.dauer).toMatchObject({ richtung: "steigend", aenderungS: 8.07 });
      expect(r2.verlauf.trend.lastWaehrend.richtung).toBe("steigend");
      expect(r2.verlauf.trend.lastNachher.richtung).toBe("steigend");
      const gespeichert = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(gespeichert.laeufe).toHaveLength(2);
      expect(gespeichert.aktuell.ok).toBe(true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
