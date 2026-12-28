import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const wurzel = process.cwd();

function lies(relativ: string): string {
  return readFileSync(path.join(wurzel, relativ), "utf8");
}

function schriftgroessen(css: string): number[] {
  return [...css.matchAll(/font-size:\s*([\d.]+)px/g)].map((treffer) => Number(treffer[1]));
}

describe("KOPFGELD Oberflächenvertrag", () => {
  it("TV: mindestens 28 px Schrift, ruhige Bewegung, keine verbotenen CSS-Wege", () => {
    const css = lies("components/kopfgeld/kopfgeld-tv.css");
    const groessen = schriftgroessen(css);
    expect(groessen.length).toBeGreaterThan(10);
    expect(Math.min(...groessen)).toBeGreaterThanOrEqual(28);
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).not.toMatch(/:has\(/);
    expect(css).not.toMatch(/color-mix\(/);
    expect(css).not.toMatch(/@container/);
    expect(css).toContain("#0b0d10");
    expect(css).toContain("#c9a227");
    expect(css).toContain("#f2efe9");
  });

  it("Handy: mindestens 16 px Schrift, keine Scrollseite, keine verbotenen CSS-Wege", () => {
    const css = lies("components/kopfgeld/kopfgeld-handy.css");
    const groessen = schriftgroessen(css);
    expect(groessen.length).toBeGreaterThan(10);
    expect(Math.min(...groessen)).toBeGreaterThanOrEqual(16);
    expect(css).toMatch(/\.kfhand-page\s*\{[^}]*position:\s*fixed/s);
    expect(css).toMatch(/\.kfhand-page\s*\{[^}]*overflow:\s*hidden/s);
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).not.toMatch(/:has\(/);
    expect(css).not.toMatch(/color-mix\(/);
    expect(css).not.toMatch(/@container/);
  });

  it("Handy: Klickziele mindestens 44 px und getrennte Sichten", () => {
    const css = lies("components/kopfgeld/kopfgeld-handy.css");
    const bloecke = [...css.matchAll(/\.(kfhand__[a-z0-9-]+)\s*\{([^}]*)\}/g)];
    const ziele = bloecke.filter((b) => /aktion|wahl|kleinbtn|bankbtn|tap|wuerfelknopf/.test(b[1]!));
    expect(ziele.length).toBeGreaterThan(5);
    for (const [, name, inhalt] of ziele) {
      const treffer = /min-height:\s*([\d.]+)px/.exec(inhalt!);
      if (treffer) expect(Number(treffer[1]), name).toBeGreaterThanOrEqual(44);
    }
    const hand = lies("components/kopfgeld/KopfgeldHand.tsx");
    expect(hand).toContain("data-kopfgeld-status");
    expect(hand).toContain("KopfgeldHandDuel");
    expect(lies("components/kopfgeld/KopfgeldHandDuel.tsx")).toContain("data-duell-tap");
    for (const datei of ["KopfgeldHand.tsx", "KopfgeldHandDuel.tsx"]) {
      const quelle = lies(`components/kopfgeld/${datei}`);
      expect(quelle).not.toContain("/api/tv/");
      expect(quelle).not.toContain("TV-Aktion");
      expect(quelle).not.toMatch(/type:\s*"(START|RESTART|SET_SETTINGS)"/);
    }
  });

  it("Klang: reine Web-Audio-Synthese, ein Schalter für Ton und Haptik", () => {
    const klang = lies("components/kopfgeld/kfKlang.ts");
    expect(klang).toContain("AudioContext");
    expect(klang).toContain("navigator.vibrate");
    expect(klang).toContain("kopfgeld:stumm");
    expect(klang).not.toMatch(/\.mp3|\.wav|\.ogg|new Audio\(/);
  });
});
