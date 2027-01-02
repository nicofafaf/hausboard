import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { schreibeLaufbericht } from "../scripts/lib/burner-start.mjs";

describe("W32 P1: Wrapper-Bericht je Versuch sichern", () => {
  it("schreibt den Zwischenstand atomar und legt den Ordner an", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w32-p1-test-"));
    try {
      const datei = path.join(tmp, "tief", "burner-laeufe.json");
      const gesamt = { laeufe: [{ lauf: 1, erfolg: true }], gewaehlt: 1, gueltige: [1] };
      schreibeLaufbericht(datei, gesamt);
      expect(JSON.parse(fs.readFileSync(datei, "utf8"))).toEqual(gesamt);
      expect(fs.readdirSync(path.dirname(datei))).toEqual(["burner-laeufe.json"]);
      const neu = { ...gesamt, laeufe: [...gesamt.laeufe, { lauf: 2, erfolg: false }] };
      schreibeLaufbericht(datei, neu);
      expect(JSON.parse(fs.readFileSync(datei, "utf8")).laeufe).toHaveLength(2);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
