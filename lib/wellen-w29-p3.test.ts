import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { PG_TEMPLATE_VERSION, raeumePgTemplatesAuf, pgTemplateKey } from "../scripts/lib/tv-check-env.mjs";

function template(tmp: string, name: string, meta: Record<string, unknown> | null, alterMs = 0) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir, { recursive: true });
  if (meta) fs.writeFileSync(path.join(dir, "template.json"), JSON.stringify(meta));
  if (alterMs > 0) {
    const zeit = new Date(Date.now() - alterMs);
    fs.utimesSync(dir, zeit, zeit);
  }
  return dir;
}

describe("W29 P3: versioniertes DB-Template und Aufraeumen", () => {
  it("Schluessel enthaelt die Template-Version", () => {
    const vorher = process.env.HAUSBOARD_SEED_PRUEFDATEN;
    process.env.HAUSBOARD_SEED_PRUEFDATEN = "1";
    const a = pgTemplateKey();
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(PG_TEMPLATE_VERSION).toBe("w29-pg-template-1");
    if (vorher === undefined) delete process.env.HAUSBOARD_SEED_PRUEFDATEN;
    else process.env.HAUSBOARD_SEED_PRUEFDATEN = vorher;
  });
  it("entfernt alte Versionen, alte Locks und alte Build-Ordner, behaelt die aktuelle", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w29-p3-test-"));
    try {
      const aktuell = template(tmp, "hausboard-tv-db-template-aktuell", { version: PG_TEMPLATE_VERSION, erstelltMs: Date.now() });
      const alteVersion = template(tmp, "hausboard-tv-db-template-alt", { version: "w28-pg-template-1", erstelltMs: Date.now() });
      const zuAlt = template(tmp, "hausboard-tv-db-template-mitmeta", { version: PG_TEMPLATE_VERSION, erstelltMs: Date.now() - 8 * 24 * 3600 * 1000 });
      const ohneMetaAlt = template(tmp, "hausboard-tv-db-template-ohne", null, 2 * 3600 * 1000);
      const gesperrt = template(tmp, "hausboard-tv-db-template-lock", { version: "alt", erstelltMs: Date.now() });
      fs.mkdirSync(`${gesperrt}.lock`);
      const buildAlt = path.join(tmp, "hausboard-tv-db-build-alt");
      fs.mkdirSync(buildAlt);
      const zeit = new Date(Date.now() - 3 * 3600 * 1000);
      fs.utimesSync(buildAlt, zeit, zeit);
      const fremd = path.join(tmp, "anderer-ordner");
      fs.mkdirSync(fremd);
      const entfernt = raeumePgTemplatesAuf({ tmpDir: tmp, aktuell, version: PG_TEMPLATE_VERSION });
      expect(fs.existsSync(aktuell)).toBe(true);
      expect(fs.existsSync(alteVersion)).toBe(false);
      expect(fs.existsSync(zuAlt)).toBe(false);
      expect(fs.existsSync(ohneMetaAlt)).toBe(false);
      expect(fs.existsSync(gesperrt)).toBe(true);
      expect(fs.existsSync(buildAlt)).toBe(false);
      expect(fs.existsSync(fremd)).toBe(true);
      expect(entfernt).toContain("hausboard-tv-db-template-alt");
      expect(entfernt).not.toContain("hausboard-tv-db-template-aktuell");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
