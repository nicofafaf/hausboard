import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { mitNavigationsRetry, navigationsRetryText } from "../scripts/lib/w9p2-offline.mjs";

describe("W41 P5: Retry-Diagnose mit Abbruch-URL und Retry-Dauer", () => {
  it("protokolliert URL und Dauer je Fehlversuch und die Retry-Gesamtdauer", async () => {
    const r = await mitNavigationsRetry(
      async (versuch: number) => {
        if (versuch === 1) {
          throw new Error(
            'page.goto: Navigation to "http://127.0.0.1:1234/bereich/einstellungen" is interrupted by another navigation to "http://127.0.0.1:1234/bereich/einstellungen"',
          );
        }
        if (versuch === 2) throw new Error("net::ERR_ABORTED");
        return { status: 200 };
      },
      { maxVersuche: 4, warteMs: 0, url: "http://127.0.0.1:1234/bestaetigen" },
    );
    expect(r.ok).toBe(true);
    expect(r.versuche).toBe(3);
    expect(r.fehlversuche).toHaveLength(2);
    expect(r.fehlversuche[0].url).toBe("http://127.0.0.1:1234/bereich/einstellungen");
    expect(r.fehlversuche[1].url).toBe("http://127.0.0.1:1234/bestaetigen");
    expect(typeof r.fehlversuche[0].dauerMs).toBe("number");
    expect(r.fehlversuche[0].dauerMs).toBeGreaterThanOrEqual(0);
    expect(typeof r.retryDauerMs).toBe("number");
    expect(r.retryDauerMs).toBeGreaterThanOrEqual(0);
    expect(r.gesamtDauerMs).toBeGreaterThanOrEqual(r.retryDauerMs);
    expect(r.url).toBe("http://127.0.0.1:1234/bestaetigen");
  });

  it("formatiert die Retry-Diagnose als eigene Zeile mit URL und Dauer", () => {
    expect(navigationsRetryText([])).toBe("keine");
    const text = navigationsRetryText([
      {
        route: "/bereich/einstellungen",
        url: "http://127.0.0.1:1234/bereich/einstellungen",
        versuche: 3,
        retryDauerMs: 615,
        ok: true,
        fehlversuche: [
          { versuch: 1, url: "http://127.0.0.1:1234/bereich/einstellungen", dauerMs: 300 },
          { versuch: 2, url: "http://127.0.0.1:1234/bereich/einstellungen", dauerMs: 315 },
        ],
      },
    ]);
    expect(text).toContain("/bereich/einstellungen");
    expect(text).toContain("http://127.0.0.1:1234/bereich/einstellungen");
    expect(text).toContain("3 Versuche");
    expect(text).toContain("615 ms");
  });
});
