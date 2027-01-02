import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheProtokollEintrag, schreibeBildcacheProtokoll } from "../scripts/lib/bildcache-kurz.mjs";

describe("W33 P5: Bildcache-Rotprobe im Wellenprotokoll", () => {
  it("protokolliert Trefferquote und Kopien je Bildpunkt samt Last und Burnern", () => {
    const eintrag = bildcacheProtokollEintrag({
      ok: true,
      zeit: "2027-01-02T13:00:00.000Z",
      dauerS: 8.1,
      unter20s: true,
      last: { start: 0.4, ende: 0.6, eigeneVorher: 0, eigeneNachher: 0 },
      metrik: { screenshots: 6, kopien: 2, trefferfehler: 2, kontexte: 2 },
      faelle: [
        { fall: "fehlerzustande-handy-de", route: "/test-dialoge?test_dialog=fehler", blickpunkt: "fehlerzustande-handy-de", shots: 3, kopien: 1, trefferfehler: 1, trefferquote: 0.333 },
        { fall: "handy-en-start", route: "/", blickpunkt: "handy-en-start", shots: 3, kopien: 1, trefferfehler: 1, trefferquote: 0.333 },
      ],
    });
    expect(eintrag.ok).toBe(true);
    expect(eintrag.dauerS).toBe(8.1);
    expect(eintrag.unter20s).toBe(true);
    expect(eintrag.trefferquote).toBe(0.333);
    expect(eintrag.punkte).toHaveLength(2);
    expect(eintrag.punkte[0]).toMatchObject({ id: "fehlerzustande-handy-de", kopien: 1, trefferfehler: 1, trefferquote: 0.333 });
    expect(eintrag.last).toMatchObject({ start: 0.4, ende: 0.6, eigeneVorher: 0, eigeneNachher: 0 });
  });
  it("haengt Laeufe dauerhaft an das Protokoll an und begrenzt die Historie", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w33-p5-test-"));
    try {
      const datei = path.join(tmp, "bildcache-rotprobe.json");
      const eintrag = { zeit: "a", ok: true, dauerS: 8, punkte: [] };
      schreibeBildcacheProtokoll(datei, eintrag, 2);
      schreibeBildcacheProtokoll(datei, { ...eintrag, zeit: "b" }, 2);
      schreibeBildcacheProtokoll(datei, { ...eintrag, zeit: "c" }, 2);
      const daten = JSON.parse(fs.readFileSync(datei, "utf8"));
      expect(daten.laeufe.map((l: { zeit: string }) => l.zeit)).toEqual(["b", "c"]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
