import { describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// W21 P2: Trefferpruefung fuer Bildcache-Kopien.
// @ts-expect-error JS-Modul ohne Typdeklaration
import { bildSchluessel, pruefeBildCacheTreffer, speichereBildCache } from "../scripts/lib/bildcache.mjs";

describe("W21 P2: Bildcache-Trefferfehler", () => {
  it("meldet einen Trefferfehler, wenn die Kopie einen anderen Blickpunkt zeigt", () => {
    const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "w21-cache-"));
    const schluesselAlt = bildSchluessel({ href: "https://x/a", w: 390, h: 844, dpr: 1, x: 0, y: 0, dialoge: 0, textHash: "1:1" });
    const schluesselNeu = bildSchluessel({ href: "https://x/b", w: 390, h: 844, dpr: 1, x: 0, y: 0, dialoge: 0, textHash: "2:2" });
    const datei = path.join(ordner, "test.png");
    speichereBildCache(ordner, schluesselAlt, Buffer.from("alt"), datei);
    const ziel = path.join(ordner, "ziel.png");
    const falsch = pruefeBildCacheTreffer(ordner, schluesselNeu, ziel, datei);
    expect(falsch).toMatchObject({ treffer: false, trefferfehler: true });
    expect(fs.existsSync(ziel)).toBe(false);
    const richtig = pruefeBildCacheTreffer(ordner, schluesselAlt, ziel, datei);
    expect(richtig).toMatchObject({ treffer: true, trefferfehler: false });
    expect(fs.readFileSync(ziel, "utf8")).toBe("alt");
    fs.rmSync(ordner, { recursive: true, force: true });
  });
});
