import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// W22 P2: Bildcache ueber Skriptgrenzen und Bericht.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildSchluessel, bildcacheBericht, pruefeBildCacheTreffer, speichereBildCache } from "../scripts/lib/bildcache.mjs";

describe("W22 P2: Dialog/Banner-Blickpunkt in zwei Skripten", () => {
  it("trifft bei gleichem Schluessel und meldet einen Trefferfehler bei anderem Blickpunkt", () => {
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "w22-cache-"));
    const blickpunkt = { href: "https://x/test-dialoge?test_dialog=moment", w: 390, h: 844, dpr: 1, x: 0, y: 0, dialoge: 1, textHash: "123:42" };
    const schluessel = bildSchluessel(blickpunkt);
    // Skript A (Dialog) legt den Blickpunkt ab.
    speichereBildCache(ordner, schluessel, Buffer.from("dialog-banner"));
    // Skript B (Banner) nutzt denselben Blickpunkt.
    const ziel = path.join(ordner, "banner.png");
    const treffer = pruefeBildCacheTreffer(ordner, schluessel, ziel);
    expect(treffer).toMatchObject({ treffer: true, trefferfehler: false });
    expect(fs.readFileSync(ziel, "utf8")).toBe("dialog-banner");
    // Anderer Blickpunkt mit gleicher Datei (Hashkollision/vertauschte Kopie).
    const datei = path.join(ordner, "gleich.png");
    speichereBildCache(ordner, schluessel, Buffer.from("dialog-banner"), datei);
    const falsch = pruefeBildCacheTreffer(ordner, bildSchluessel({ ...blickpunkt, href: "https://x/anderes" }), path.join(ordner, "falsch.png"), datei);
    expect(falsch).toMatchObject({ treffer: false, trefferfehler: true });
    const bericht = bildcacheBericht([
      { script: "w8-p1-check.mjs", kopien: 1, trefferfehler: 0 },
      { script: "w8-p4-check.mjs", kopien: 1, trefferfehler: 1 },
    ]);
    expect(bericht).toMatchObject({ kopien: 2, trefferfehler: 1, ok: false });
    expect(bericht.jeSkript["w8-p4-check.mjs"]).toEqual({ kopien: 1, trefferfehler: 1 });
    fs.rmSync(ordner, { recursive: true, force: true });
  });
});
