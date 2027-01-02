import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { istNavigationsAbbruch, mitNavigationsRetry } from "../scripts/lib/w9p2-offline.mjs";

describe("W40 P5: Offline-Navigation mit Retry und Diagnose", () => {
  it("erkennt nur Navigationsabbrueche als wiederholbar", () => {
    expect(
      istNavigationsAbbruch(
        new Error('page.goto: Navigation to "http://127.0.0.1:1234/bereich/einstellungen" is interrupted by another navigation to "http://127.0.0.1:1234/bereich/einstellungen"'),
      ),
    ).toBe(true);
    expect(istNavigationsAbbruch(new Error("net::ERR_ABORTED"))).toBe(true);
    expect(istNavigationsAbbruch(new Error("Timeout 15000ms exceeded"))).toBe(false);
    expect(istNavigationsAbbruch(null)).toBe(false);
  });

  it("wiederholt Navigationsabbrueche, protokolliert Fehlversuche und liefert das Ergebnis", async () => {
    let aufrufe = 0;
    const r = await mitNavigationsRetry(
      async () => {
        aufrufe += 1;
        if (aufrufe < 3) {
          throw new Error(
            'page.goto: Navigation to "http://127.0.0.1:1234/bestaetigen" is interrupted by another navigation to "http://127.0.0.1:1234/bestaetigen"',
          );
        }
        return { status: 200 };
      },
      { maxVersuche: 4, warteMs: 1 },
    );
    expect(r.ok).toBe(true);
    expect(r.ergebnis).toEqual({ status: 200 });
    expect(r.versuche).toBe(3);
    expect(r.fehlversuche).toHaveLength(2);
    expect(r.fehlversuche[0].versuch).toBe(1);
    expect(r.fehlversuche[0].fehler).toContain("interrupted by another navigation");
    expect(r.fehler).toBeNull();
  });

  it("wiederholt andere Fehler nicht und nennt den letzten Fehler nach Ausschoepfung", async () => {
    let aufrufe = 0;
    const hart = await mitNavigationsRetry(
      async () => {
        aufrufe += 1;
        throw new Error("boom");
      },
      { maxVersuche: 4, warteMs: 1 },
    );
    expect(hart.ok).toBe(false);
    expect(hart.versuche).toBe(1);
    expect(aufrufe).toBe(1);
    expect(hart.fehler).toContain("boom");
    const weich = await mitNavigationsRetry(
      async () => {
        throw new Error("net::ERR_ABORTED");
      },
      { maxVersuche: 2, warteMs: 1 },
    );
    expect(weich.ok).toBe(false);
    expect(weich.versuche).toBe(2);
    expect(weich.fehler).toContain("ERR_ABORTED");
  });
});
