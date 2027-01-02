import { describe, expect, it } from "vitest";

// W22 P1: Seitenaufrufe mit Hartlimit, Neuladen und Wiederholung.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { limitiereSeite } from "../scripts/lib/eval-limit.mjs";

describe("W22 P1: limitiereSeite", () => {
  it("laedt nach Zeitlimit neu und wiederholt goto, waitForFunction und screenshot", async () => {
    const ablauf: string[] = [];
    let gotoNr = 0;
    let warteNr = 0;
    let shotNr = 0;
    const roh = {
      goto: async () => {
        gotoNr += 1;
        ablauf.push(`goto${gotoNr}`);
        if (gotoNr === 1) return new Promise(() => {});
        return null;
      },
      reload: async () => {
        ablauf.push("reload");
      },
      waitForFunction: async () => {
        warteNr += 1;
        ablauf.push(`wait${warteNr}`);
        if (warteNr === 1) return new Promise(() => {});
        return true;
      },
      waitForSelector: async () => null,
      waitForNavigation: async () => null,
      screenshot: async () => {
        shotNr += 1;
        ablauf.push(`shot${shotNr}`);
        if (shotNr === 1) return new Promise(() => {});
        return Buffer.from("");
      },
    };
    const page = limitiereSeite(roh, { limitMs: 30, versuche: 2, neuLaden: true });
    await page.goto("https://example.test/");
    await page.waitForFunction(() => true);
    await page.screenshot({ path: "/tmp/x.png" });
    expect(ablauf).toEqual(["goto1", "reload", "goto2", "wait1", "reload", "wait2", "shot1", "reload", "shot2"]);
  });
});
