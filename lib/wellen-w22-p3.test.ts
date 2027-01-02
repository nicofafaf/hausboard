import { describe, expect, it } from "vitest";

// W22 P3: Kuenstliche Verzoegerung erzwingt Zeitlimit, Neuladen und zweiten Versuch.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { limitiereSeite } from "../scripts/lib/eval-limit.mjs";

describe("W22 P3: Verzoegerung Ende-zu-Ende", () => {
  it("laesst den ersten Aufruf absichtlich haengen und wird nach Neuladen gruen", async () => {
    const alterWert = process.env.HAUSBOARD_PRUEF_VERZOEGERUNG;
    process.env.HAUSBOARD_PRUEF_VERZOEGERUNG = "1";
    const ablauf: string[] = [];
    let nr = 0;
    const roh = {
      goto: async () => { nr += 1; ablauf.push(`goto${nr}`); return null; },
      reload: async () => { ablauf.push("reload"); },
      waitForFunction: async () => null,
      waitForSelector: async () => null,
      waitForNavigation: async () => null,
      screenshot: async () => Buffer.from(""),
    };
    const page = limitiereSeite(roh, { limitMs: 25, versuche: 2 });
    await page.goto("https://example.test/");
    expect(ablauf).toEqual(["reload", "goto1"]);
    if (alterWert === undefined) delete process.env.HAUSBOARD_PRUEF_VERZOEGERUNG;
    else process.env.HAUSBOARD_PRUEF_VERZOEGERUNG = alterWert;
  });
});
