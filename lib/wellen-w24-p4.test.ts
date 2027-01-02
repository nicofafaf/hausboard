import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheSelbstprobe } from "../scripts/lib/bildcache.mjs";

describe("W24 P4: Bildcache-Selbstprobe im Standardlauf", () => {
  it("loest mit vertauschtem Schluessel einen Trefferfehler aus", () => {
    const probe = bildcacheSelbstprobe();
    expect(probe.ok).toBe(true);
    expect(probe.trefferfehler).toBe(1);
    expect(probe.rot).toBe(true);
  });
});
