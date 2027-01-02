import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { LAUFBERICHT_SCHEMA_VERSION, fortsetzungAusBericht, fortsetzungsStatus, pruefeLaufberichtSchema } from "../scripts/lib/burner-start.mjs";

function lauf(laufNr: number, erfolg: boolean) {
  return {
    lauf: laufNr,
    dauerS: 100,
    startLast: 1,
    endeLast: 1,
    exit: erfolg ? 0 : 1,
    erfolg,
    verworfen: false,
    gruen: erfolg ? 37 : 36,
    rot: erfolg ? 0 : 1,
    roteGruende: erfolg ? [] : [{ name: "x", grund: "y", tail: "" }],
    ausgabeEnde: erfolg ? "Alles grün." : "Rot (1)",
  };
}

function bericht(over: Record<string, unknown> = {}) {
  return {
    schemaVersion: LAUFBERICHT_SCHEMA_VERSION,
    erstellt: new Date().toISOString(),
    burner: 12,
    startlastGrenze: 1.2,
    maxWarteS: 30,
    startTrotz: false,
    versuche: 2,
    gueltigeZiel: 1,
    zeitlimitMs: 360000,
    rotProbe: false,
    abgeschlossen: false,
    abklingen: { standardS: 66, maxRestLast: 4, ueberschriebenS: null, gesamtS: 0 },
    laeufe: [lauf(1, true)],
    gewaehlt: 1,
    gueltige: [1],
    roteGueltige: [],
    ...over,
  };
}

describe("W34 P2: burner-laeufe.json abschliessen", () => {
  it("schreibt schemaVersion und abgeschlossen und setzt abgeschlossen bei erreichtem Ziel", () => {
    const pruefung = pruefeLaufberichtSchema(bericht({ abgeschlossen: true }));
    expect(pruefung.ok).toBe(true);
    expect(pruefung.bericht.schemaVersion).toBe(LAUFBERICHT_SCHEMA_VERSION);
    expect(pruefung.bericht.abgeschlossen).toBe(true);
    const alt = bericht({ abgeschlossen: false });
    delete (alt as Record<string, unknown>).schemaVersion;
    const altPruefung = pruefeLaufberichtSchema(alt);
    expect(altPruefung.bericht.schemaVersion).toBe(LAUFBERICHT_SCHEMA_VERSION);
    expect(altPruefung.bericht.abgeschlossen).toBe(true);
  });

  it("startet bei bereits erreichtem Ziel keinen neuen Lauf", () => {
    const plan = fortsetzungAusBericht(bericht({ abgeschlossen: true }), { gueltigeZiel: 1 });
    expect(plan.abgeschlossen).toBe(true);
    const status = fortsetzungsStatus(plan);
    expect(status.startet).toBe(false);
    expect(status.abgeschlossen).toBe(true);
    expect(status.meldung).toContain("Ziel bereits erreicht");
    expect(status.meldung).not.toContain("naechster Lauf");
  });

  it("meldet bei offenem Ziel den naechsten Lauf und startet", () => {
    const offen = bericht({ gueltige: [], gewaehlt: null, laeufe: [lauf(1, false)], abgeschlossen: false });
    const plan = fortsetzungAusBericht(offen, { gueltigeZiel: 1 });
    const status = fortsetzungsStatus(plan);
    expect(plan.abgeschlossen).toBe(false);
    expect(status.startet).toBe(true);
    expect(status.naechsterLauf).toBe(2);
    expect(status.meldung).toContain("naechster Lauf 2");
  });
});
