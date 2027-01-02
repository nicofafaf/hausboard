import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { hydrationSchwerlastEintrag, schreibeHydrationSchwerlastVerlauf } from "../scripts/lib/hydration-matrix.mjs";

function ergebnis(dauerS: number, lastWaehrend: number, lastNachher: number, over: Record<string, unknown> = {}) {
  return {
    generatedAt: "2027-01-02T18:00:00.000Z",
    sprachmarke: {
      ok: true,
      dauerS,
      budgetS: 360,
      schwerlast: true,
      retries: 0,
      speicher: { heapSpitzeBytes: 1000, rssSpitzeBytes: 2000, proben: 10 },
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
      ...over,
    },
  };
}

describe("W41 P2: Schwerlast-Verlauf mit Fehlerquote, Retries, Speicher und Warnungen", () => {
  it("nimmt Fehlerquote, Retries und Heap-/Speicherspitze in den Eintrag auf", () => {
    const e = hydrationSchwerlastEintrag(
      ergebnis(52.8, 21.05, 28.95, {
        retries: 3,
        speicher: { heapSpitzeBytes: 123456789, rssSpitzeBytes: 234567890, proben: 40 },
      }),
    );
    expect(e.fehlerquote).toBe(0);
    expect(e.retries).toBe(3);
    expect(e.heapSpitzeBytes).toBe(123456789);
    expect(e.rssSpitzeBytes).toBe(234567890);

    const teil = ergebnis(52.8, 21.05, 28.95);
    teil.sprachmarke.teilbericht.faelleOk = 11;
    const e2 = hydrationSchwerlastEintrag(teil);
    expect(e2.fehlerquote).toBeCloseTo(0.0833, 4);
  });

  it("warnt bei steigendem Dauer- oder Lasttrend und speichert die Warnungen", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w41-p2-"));
    try {
      const datei = path.join(tmp, "hydration-schwerlast-verlauf.json");
      const r1 = schreibeHydrationSchwerlastVerlauf(datei, hydrationSchwerlastEintrag(ergebnis(40, 18, 22)));
      expect(r1.verlauf.warnungen).toEqual([]);
      const r2 = schreibeHydrationSchwerlastVerlauf(
        datei,
        hydrationSchwerlastEintrag(ergebnis(48.07, 20.53, 28.05, { retries: 2, speicher: { heapSpitzeBytes: 3000, rssSpitzeBytes: 4000, proben: 20 } })),
      );
      expect(r2.verlauf.aktuell.heapSpitzeBytes).toBe(3000);
      expect(r2.verlauf.warnungen.join(" | ")).toContain("Dauer steigt");
      expect(r2.verlauf.warnungen.join(" | ")).toContain("Last waehrend steigt");
      expect(r2.verlauf.warnungen.join(" | ")).toContain("Last nachher steigt");
      expect(r2.verlauf.warnung).toContain("Dauer steigt");
      const gespeichert = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(gespeichert.warnungen).toHaveLength(3);
      expect(gespeichert.laeufe[1]).toMatchObject({ heapSpitzeBytes: 3000, rssSpitzeBytes: 4000, retries: 2 });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
