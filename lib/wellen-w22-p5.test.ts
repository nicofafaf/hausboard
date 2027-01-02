import { describe, expect, it } from "vitest";

// W22 P5: Trefferfehler im Bildcache sind ein roter Pruefpunkt.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildcacheStatus } from "../scripts/lib/bildcache.mjs";

describe("W22 P5: Bildcache-Trefferfehler rot", () => {
  it("macht den Lauf bei Trefferfehlern rot und bleibt sonst gruen", () => {
    expect(bildcacheStatus({ trefferfehler: 0 })).toMatchObject({ rot: false, trefferfehler: 0 });
    expect(bildcacheStatus({ trefferfehler: 2 })).toMatchObject({ rot: true, trefferfehler: 2 });
    expect(bildcacheStatus({ trefferfehler: 2 }).meldung).toMatch(/Trefferfehler/);
  });
});
