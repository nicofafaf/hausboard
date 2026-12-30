import { describe, expect, it } from "vitest";
import {
  TEST_GERAET_ALT_MERKMAL,
  TEST_GERAET_PRAEFIX,
  TEST_HANDY_KENNUNG,
  istTestGeraet,
  zaehleGeraete,
} from "./testgeraete";

describe("Testkopplungen erkennen", () => {
  it("erkennt die Kennung des Test-Handys und den alten Headless-Chromium-Lauf", () => {
    expect(istTestGeraet(`${TEST_HANDY_KENNUNG} (live-push-check)`)).toBe(true);
    expect(istTestGeraet(`${TEST_GERAET_PRAEFIX}TV/1.0`)).toBe(true);
    expect(
      istTestGeraet(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36",
      ),
    ).toBe(true);
    expect(TEST_GERAET_PRAEFIX).toBe("HausBoard-Test-");
    expect(TEST_GERAET_ALT_MERKMAL).toBe("HeadlessChrome");
  });

  it("lässt echte Handys in Ruhe", () => {
    expect(
      istTestGeraet(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toBe(false);
    expect(
      istTestGeraet("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36"),
    ).toBe(false);
    expect(istTestGeraet("HausBoard-Testhandy")).toBe(false);
    expect(istTestGeraet("Test-Handy")).toBe(false);
    expect(istTestGeraet(null)).toBe(false);
    expect(istTestGeraet(undefined)).toBe(false);
    expect(istTestGeraet("")).toBe(false);
  });

  it("zählt nur gültige Kopplungen und trennt Test von echt", () => {
    const now = 1_000_000;
    expect(
      zaehleGeraete(
        [
          { deviceName: `${TEST_HANDY_KENNUNG} (live-push-check)`, expiresAt: now + 1000 },
          { deviceName: "Mozilla/5.0 (iPhone) Safari/604.1", expiresAt: now + 1000 },
          { deviceName: `${TEST_HANDY_KENNUNG} (alt)`, expiresAt: now - 1 },
          { deviceName: null, expiresAt: now + 1000 },
        ],
        now,
      ),
    ).toEqual({
      gesamt: 3,
      test: 1,
      testNamen: [`${TEST_HANDY_KENNUNG} (live-push-check)`],
    });
  });
});
