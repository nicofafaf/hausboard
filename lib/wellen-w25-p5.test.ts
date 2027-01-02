import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheSelbstprobe } from "../scripts/lib/bildcache.mjs";

describe("W25 P5: Selbstprobe mit geaendertem Text bei gleicher Kennung", () => {
  it("loest beide Faelle als Trefferfehler aus", () => {
    const probe = bildcacheSelbstprobe();
    expect(probe.ok).toBe(true);
    expect(probe.faelle).toEqual({ schluessel: true, inhalt: true });
    expect(probe.trefferfehler).toBe(2);
    expect(probe.rot).toBe(true);
  });
});
