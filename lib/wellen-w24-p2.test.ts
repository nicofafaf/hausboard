import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildSchluessel } from "../scripts/lib/bildcache.mjs";

describe("W24 P2: Bildcache-Schluessel mit expliziter Blickpunkt-Kennung", () => {
  it("gleiche Kennung ergibt gleichen Schluessel trotz anderer Scrollhoehe", () => {
    const a = { href: "http://127.0.0.1/test-dialoge?test_dialog=fehler", x: 0, y: 0, w: 390, h: 844, dpr: 1, textHash: "1230:42", dialoge: 0 };
    const b = { ...a, y: 2106 };
    expect(bildSchluessel(a, "dev", "fehlerzustande-handy-de")).toBe(bildSchluessel(b, "dev", "fehlerzustande-handy-de"));
  });
  it("ohne Kennung bleibt die Scrollhoehe Teil des Schluessels", () => {
    const a = { href: "http://127.0.0.1/x", x: 0, y: 0, w: 390, h: 844, dpr: 1, textHash: "1:1", dialoge: 0 };
    expect(bildSchluessel(a, "dev")).not.toBe(bildSchluessel({ ...a, y: 50 }, "dev"));
  });
  it("verschiedene Kennungen ergeben verschiedene Schluessel", () => {
    const a = { href: "http://127.0.0.1/x", x: 0, y: 0, w: 390, h: 844, dpr: 1, textHash: "1:1", dialoge: 0 };
    expect(bildSchluessel(a, "dev", "a")).not.toBe(bildSchluessel(a, "dev", "b"));
  });
});
