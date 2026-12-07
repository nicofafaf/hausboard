/**
 * Das Konsolen-Skript (`scripts/codes.mjs`) läuft auch im Container, wo kein
 * `tsx` und kein TypeScript liegt. Deshalb bringt es seine eigene Hash-Funktion
 * mit – diese Tests halten beide Seiten zusammen.
 */
import { describe, expect, it } from "vitest";
import { generateCode as generateCodeApp, verifyCode } from "./codes";

// @ts-expect-error Das Skript ist bewusst .mjs (Laufzeit-Image ohne tsx).
import { generateCode, hashCode, parseArgs } from "../scripts/codes.mjs";

interface ScriptModule {
  generateCode: (digits?: number) => string;
  hashCode: (code: string) => string;
  parseArgs: (argv: string[]) => {
    mode: string | null;
    person: string | null;
    all: boolean;
    help: boolean;
  };
}

const script = { generateCode, hashCode, parseArgs } as unknown as ScriptModule;

describe("codes.mjs – Hash passt zur App", () => {
  it("erzeugt Hashes, die lib/codes.ts prüft", () => {
    const code = script.generateCode(5);
    const stored = script.hashCode(code);

    expect(stored.startsWith("s1$16384$8$1$")).toBe(true);
    expect(verifyCode(code, stored)).toBe(true);
    expect(verifyCode("00000" === code ? "11111" : "00000", stored)).toBe(false);
  });

  it("prüft Hashes aus der App", () => {
    const code = generateCodeApp(5);
    const stored = script.hashCode(code);
    expect(verifyCode(code, stored)).toBe(true);
  });

  it("erzeugt fünfstellige Zifferncodes mit führenden Nullen", () => {
    for (let index = 0; index < 25; index += 1) {
      const code = script.generateCode();
      expect(code).toMatch(/^\d{5}$/);
    }
  });
});

describe("codes.mjs – Argumente", () => {
  it("liest --person mit und ohne Gleichheitszeichen", () => {
    expect(script.parseArgs(["--person", "Nico"])).toMatchObject({ mode: "neu", person: "Nico" });
    expect(script.parseArgs(["--person=nico"])).toMatchObject({ mode: "neu", person: "nico" });
  });

  it("liest --alle und --status", () => {
    expect(script.parseArgs(["--alle"])).toMatchObject({ mode: "neu", all: true, person: null });
    expect(script.parseArgs(["--status"])).toMatchObject({ mode: "status" });
  });

  it("weist unbekannte Angaben ab, statt still nichts zu tun", () => {
    expect(() => script.parseArgs(["--persion", "Nico"])).toThrow(/Unbekannte Angabe/);
    expect(() => script.parseArgs(["--person"])).toThrow(/fehlt ein Name/);
  });
});
