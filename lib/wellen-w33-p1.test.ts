import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { fortsetzungAusBericht, pruefeLaufberichtSchema, schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

function lauf(laufNr: number, erfolg: boolean, extra: Record<string, unknown> = {}) {
  return {
    lauf: laufNr,
    dauerS: 100.5,
    startLast: 1.2,
    endeLast: 1.4,
    exit: erfolg ? 0 : 1,
    erfolg,
    verworfen: false,
    gruen: erfolg ? 37 : 36,
    rot: erfolg ? 0 : 1,
    roteGruende: erfolg ? [] : [{ name: "w8-p1", grund: "Exit 1", tail: "rot" }],
    ausgabeEnde: erfolg ? "Alles grün." : "Rot (1)",
    ...extra,
  };
}

function bericht(laeufe: unknown) {
  return {
    erstellt: new Date().toISOString(),
    burner: 12,
    startlastGrenze: 1.2,
    maxWarteS: 30,
    startTrotz: false,
    versuche: 2,
    gueltigeZiel: 2,
    zeitlimitMs: 360000,
    rotProbe: false,
    abklingen: { standardS: 66, maxRestLast: 4, ueberschriebenS: null, gesamtS: 0 },
    laeufe,
    gewaehlt: null,
    gueltige: [],
    roteGueltige: [],
  };
}

describe("W33 P1: Wrapper-Bericht pruefen und fortsetzen", () => {
  it("akzeptiert einen gueltigen Bericht und setzt nach dem letzten vollstaendigen Versuch fort", () => {
    const gueltig = bericht([lauf(1, true), lauf(2, false)]);
    const pruefung = pruefeLaufberichtSchema(gueltig);
    expect(pruefung.ok).toBe(true);
    expect(pruefung.bericht.laeufe).toHaveLength(2);
    expect(pruefung.bericht.gewaehlt).toBe(1);
    const plan = fortsetzungAusBericht(pruefung.bericht, { gueltigeZiel: 2 });
    expect(plan.letzterLauf).toBe(2);
    expect(plan.naechsterLauf).toBe(3);
    expect(plan.gueltige).toEqual([1]);
    expect(plan.abgeschlossen).toBe(false);
  });

  it("verwirft einen kaputten Eintrag, ohne den ganzen Lauf zu killen", () => {
    const roh = bericht([lauf(1, false), { lauf: 2, dauerS: "kaputt" }, lauf(3, true), null]);
    const pruefung = pruefeLaufberichtSchema(roh);
    expect(pruefung.ok).toBe(false);
    expect(pruefung.bericht).not.toBeNull();
    expect(pruefung.bericht.laeufe.map((l: { lauf: number }) => l.lauf)).toEqual([1, 3]);
    expect(pruefung.kaputteLaeufe).toHaveLength(2);
    expect(pruefung.kaputteLaeufe[0].index).toBe(1);
    const plan = fortsetzungAusBericht(pruefung.bericht, { gueltigeZiel: 2 });
    expect(plan.naechsterLauf).toBe(4);
    expect(plan.gueltige).toEqual([3]);
  });

  it("lehnt einen kaputten Wurzelbericht ab und schreibt die Fortsetzung atomar", () => {
    expect(pruefeLaufberichtSchema(null).bericht).toBeNull();
    expect(pruefeLaufberichtSchema({ laeufe: [] }).bericht).toBeNull();
    expect(pruefeLaufberichtSchema(bericht("keine Liste")).bericht).toBeNull();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w33-p1-test-"));
    try {
      const datei = path.join(tmp, "burner-laeufe.json");
      const gesamt = bericht([lauf(1, false)]);
      schreibeLaufbericht(datei, gesamt);
      const gelesen = JSON.parse(fs.readFileSync(datei, "utf8"));
      const pruefung = pruefeLaufberichtSchema(gelesen);
      expect(pruefung.ok).toBe(true);
      expect(fortsetzungAusBericht(pruefung.bericht, { gueltigeZiel: 1 }).naechsterLauf).toBe(2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
