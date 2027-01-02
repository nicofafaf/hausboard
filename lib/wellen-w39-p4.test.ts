import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { HYDRATION_LASTPROFIL, HYDRATION_SCHWERLAST_ROUTEN, HYDRATION_SCHWERLAST_STUFE, hydrationSchwerlastFaelle, hydrationTeilbericht, hydrationTeilberichtInUebersicht } from "../scripts/lib/hydration-matrix.mjs";

describe("W39 P4: Stufe-32-Schwerlastlauf mit vier TV-Routen und Teilbericht in uebersicht.json", () => {
  it("dokumentiert Stufe 32 mit vier TV-Routen und 12 Faellen", () => {
    expect(HYDRATION_SCHWERLAST_STUFE).toBe(32);
    expect(HYDRATION_SCHWERLAST_ROUTEN).toEqual(["/tv/einkauf", "/tv/budget", "/tv/buehne", "/tv/uebersicht"]);
    expect(HYDRATION_LASTPROFIL.schwerlast).toMatchObject({
      stufe: 32,
      routen: ["/tv/einkauf", "/tv/budget", "/tv/buehne", "/tv/uebersicht"],
      faelle: 12,
    });
    const faelle = hydrationSchwerlastFaelle();
    expect(faelle).toHaveLength(12);
    expect([...new Set(faelle.map((f: { route: string }) => f.route))]).toHaveLength(4);
  });

  it("uebernimmt den Teilbericht atomar in uebersicht.json und erhalten alte Felder", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w39-p4-uebersicht-"));
    try {
      const datei = path.join(tmp, "uebersicht.json");
      fs.writeFileSync(datei, JSON.stringify({ ok: true, bestehend: 1 }));
      const teil = hydrationTeilbericht({
        faelle: [{ key: "a", route: "/" }, { key: "b", route: "/tv" }],
        pfade: { a: { ok: true } },
        stufen: [{ eigeneBurner: 0, ok: true }],
        dauerS: 12.21,
        budgetS: 3,
        abgebrochen: true,
      });
      const r = hydrationTeilberichtInUebersicht(datei, teil, { budgetS: 3, dauerS: 12.21, buildId: "build-a", zeit: "2027-01-02T18:00:00.000Z" });
      expect(r).toMatchObject({ budgetUeberschritten: true, faelleGeprueft: 1, faelleGesamt: 2, faelleOffen: 1, budgetS: 3, dauerS: 12.21, buildId: "build-a" });
      const u = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(u.bestehend).toBe(1);
      expect(u.hydrationTeilbericht).toMatchObject({ budgetUeberschritten: true, faelleGeprueft: 1, faelleOffen: 1, budgetS: 3, dauerS: 12.21, buildId: "build-a" });
      expect(fs.readdirSync(tmp).filter((n) => n.includes(".tmp-"))).toHaveLength(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
