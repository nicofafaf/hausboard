import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { PG_TEMPLATE_LOCK_MAX_MS, PG_TEMPLATE_VERSION, pgTemplateCacheDir, raeumePgTemplatesAuf } from "../scripts/lib/tv-check-env.mjs";

function template(tmp: string, name: string, version: string) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "template.json"), JSON.stringify({ version, erstelltMs: Date.now() }));
  return dir;
}

describe("W31 P4: dauerhafter DB-Cache und Lock-Alter", () => {
  it("Standard-Cache liegt ausserhalb von /tmp und ist projektlokal", () => {
    const vorher = process.env.HAUSBOARD_TV_DB_CACHE;
    delete process.env.HAUSBOARD_TV_DB_CACHE;
    const standard = pgTemplateCacheDir();
    expect(path.resolve(standard).startsWith(path.resolve(os.tmpdir()) + path.sep)).toBe(false);
    expect(standard.endsWith(path.join(".cache", "tv-db"))).toBe(true);
    expect(PG_TEMPLATE_LOCK_MAX_MS).toBe(120000);
    if (vorher === undefined) delete process.env.HAUSBOARD_TV_DB_CACHE;
    else process.env.HAUSBOARD_TV_DB_CACHE = vorher;
  });
  it("entfernt alte Locks ueber der Altersgrenze, schont frische Locks", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w31-p4-test-"));
    try {
      const aktuell = template(tmp, "hausboard-tv-db-template-aktuell", PG_TEMPLATE_VERSION);
      const alt = template(tmp, "hausboard-tv-db-template-alt", "w28-pg-template-1");
      const altLock = `${alt}.lock`;
      fs.mkdirSync(altLock);
      const altZeit = new Date(Date.now() - PG_TEMPLATE_LOCK_MAX_MS - 10000);
      fs.utimesSync(altLock, altZeit, altZeit);
      const frisch = template(tmp, "hausboard-tv-db-template-frisch", "w28-pg-template-1");
      fs.mkdirSync(`${frisch}.lock`);
      const entfernt = raeumePgTemplatesAuf({ tmpDir: tmp, aktuell, version: PG_TEMPLATE_VERSION });
      expect(fs.existsSync(aktuell)).toBe(true);
      expect(fs.existsSync(altLock)).toBe(false);
      expect(fs.existsSync(alt)).toBe(false);
      expect(fs.existsSync(frisch)).toBe(true);
      expect(fs.existsSync(`${frisch}.lock`)).toBe(true);
      expect(entfernt).toContain("hausboard-tv-db-template-alt.lock");
      expect(entfernt).toContain("hausboard-tv-db-template-alt");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
