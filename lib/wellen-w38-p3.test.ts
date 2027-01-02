import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { FORTSCHRITT_SCHEMA_VERSION, fortschrittValidieren, ladeFortschritt, ladeTeilFortschritt, teilFortschrittEintrag, teilRoteGruende } from "../scripts/lib/w9p2-offline.mjs";

const aus = {
  ok: 6,
  rot: 0,
  results: [{ name: "a", ok: true, info: "gut" }],
  details: { budgetMs: 120000 },
  verschoben: false,
};

describe("W38 P3: Fortschritt mit Build-ID, Schema und roten Gruenden", () => {
  it("speichert Schema-Version und Build-ID im Teil-Fortschritt und sammelt rote Gruende", () => {
    expect(FORTSCHRITT_SCHEMA_VERSION).toBe(2);
    const e = teilFortschrittEintrag("update", aus, 12.34, { buildId: "build-a" });
    expect(e).toMatchObject({ schemaVersion: 2, buildId: "build-a", roteGruende: [] });
    expect(teilRoteGruende({ results: [{ name: "x", ok: false, info: "Kaputt" }, { name: "y", ok: true, info: "" }] })).toEqual([
      { name: "x", info: "Kaputt" },
    ]);
    expect(teilFortschrittEintrag("reconnect", { ...aus, rot: 1 }, 12.34, { buildId: "build-a" })).toBeNull();
  });

  it("verwirft alte, fremde oder beschaedigte Fortschritte automatisch", () => {
    expect(fortschrittValidieren({ schemaVersion: 2, buildId: "build-a", teile: {} }, { buildId: "build-b" })).toMatchObject({ ok: false, grund: "build-id" });
    expect(fortschrittValidieren({ schemaVersion: 1, buildId: "build-a", teile: {} }, { buildId: "build-a" })).toMatchObject({ ok: false, grund: "schema" });
    expect(fortschrittValidieren(null, { buildId: "build-a" })).toMatchObject({ ok: false, grund: "beschaedigt" });
    expect(fortschrittValidieren({ schemaVersion: 2, buildId: "build-a", teile: {} }, { buildId: "build-a" })).toMatchObject({ ok: true });
  });

  it("liest Fortschrittsdateien mit Build-Pruefung und entfernt ungueltige Dateien", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w38-p3-test-"));
    try {
      const datei = path.join(tmp, "fortschritt.json");
      fs.writeFileSync(datei, JSON.stringify({ schemaVersion: 1, buildId: "build-a", teile: { update: {} } }));
      expect(ladeFortschritt(datei, { buildId: "build-a" })).toMatchObject({ ok: false, grund: "schema" });
      expect(fs.existsSync(datei)).toBe(false);
      fs.writeFileSync(datei, "{kaputt");
      expect(ladeFortschritt(datei, { buildId: "build-a" })).toMatchObject({ ok: false, grund: "beschaedigt" });
      expect(fs.existsSync(datei)).toBe(false);
      const e = teilFortschrittEintrag("update", aus, 12.34, { buildId: "build-a" });
      fs.writeFileSync(datei, JSON.stringify({ schemaVersion: 2, buildId: "build-a", teile: { update: e }, roteGruende: { reconnect: [{ name: "x", info: "rot" }] } }));
      const gelesen = ladeFortschritt(datei, { buildId: "build-a" });
      expect(gelesen).toMatchObject({ ok: true, roteGruende: { reconnect: [{ name: "x", info: "rot" }] } });
      expect(fs.existsSync(datei)).toBe(true);
      expect(ladeTeilFortschritt(gelesen, "update")).toEqual(e);
      expect(ladeTeilFortschritt({ teile: { update: e } }, "update", { buildId: "build-b" })).toBeNull();
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
