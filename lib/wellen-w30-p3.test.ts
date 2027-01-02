import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { pgTemplateCacheDir } from "../scripts/lib/tv-check-env.mjs";

describe("W30 P3: konfigurierbarer DB-Template-Cache", () => {
  it("nutzt HAUSBOARD_TV_DB_CACHE und faellt sonst auf tmp zurueck", () => {
    const vorher = process.env.HAUSBOARD_TV_DB_CACHE;
    process.env.HAUSBOARD_TV_DB_CACHE = "/tmp/hausboard-eigener-cache";
    expect(pgTemplateCacheDir()).toBe(path.resolve("/tmp/hausboard-eigener-cache"));
    process.env.HAUSBOARD_TV_DB_CACHE = "  ";
    const standard = pgTemplateCacheDir();
    expect(typeof standard).toBe("string");
    expect(standard.length).toBeGreaterThan(0);
    if (vorher === undefined) delete process.env.HAUSBOARD_TV_DB_CACHE;
    else process.env.HAUSBOARD_TV_DB_CACHE = vorher;
  });
});
