import { describe, expect, it } from "vitest";
import { makeRecoveryCode, normalizePhrase, validatePhrase } from "./phraseRules";
import { deviceNameFromAgent } from "./device";

describe("Sicherheitswort", () => {
  it("verlangt 12 bis 64 Zeichen", () => {
    expect(validatePhrase("kurz")).not.toBeNull();
    expect(validatePhrase("zwölf Zeichen")).toBeNull();
    expect(validatePhrase("äöü ß Leerzeichen sind erlaubt")).toBeNull();
    expect(validatePhrase("x".repeat(65))).not.toBeNull();
  });

  it("schneidet nur außen Leerzeichen ab", () => {
    expect(normalizePhrase("  mein langes Wort  ")).toBe("mein langes Wort");
  });

  it("erzeugt einen gruppierten Notfall-Code", () => {
    expect(makeRecoveryCode()).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  });
});

describe("Gerätename", () => {
  it("liest iPhone und Safari", () => {
    expect(
      deviceNameFromAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1",
      ),
    ).toBe("iPhone · Safari");
  });
});
