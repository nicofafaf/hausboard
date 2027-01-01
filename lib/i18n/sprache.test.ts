import { describe, expect, it } from "vitest";
import { SPRACHE_COOKIE, leseSprache, t, texteFuer } from "./sprache";
import { TEXTE } from "./texte";

describe("Sprache DE/EN", () => {
  it("Vorgabe ist Deutsch, nur en schaltet um", () => {
    expect(leseSprache(undefined)).toBe("de");
    expect(leseSprache(null)).toBe("de");
    expect(leseSprache("")).toBe("de");
    expect(leseSprache("fr")).toBe("de");
    expect(leseSprache("en")).toBe("en");
  });

  it("Cookie-Name ist eigen und ohne Fremdanbieter", () => {
    expect(SPRACHE_COOKIE).toBe("hausboard.sprache");
  });

  it("beide Sprachen haben denselben Schlüsselsatz", () => {
    const de = Object.keys(TEXTE.de).sort();
    const en = Object.keys(TEXTE.en).sort();
    expect(de.length).toBeGreaterThan(20);
    expect(en).toEqual(de);
    for (const key of de) {
      expect(TEXTE.de[key].trim().length).toBeGreaterThan(0);
      expect(TEXTE.en[key].trim().length).toBeGreaterThan(0);
    }
  });

  it("übersetzt kurze Sätze und fällt auf Deutsch zurück", () => {
    expect(t("de", "demo.hinweis")).toBe("Beispieldaten. Nichts wird gespeichert.");
    expect(t("en", "demo.hinweis")).toBe("Sample data. Nothing is saved.");
    expect(t("en", "konto.titel")).toBe("Delete account");
    expect(t("de", "gibt.es.nicht")).toBe("gibt.es.nicht");
    expect(texteFuer("en")("beta.text")).toBe("Beta – features may change.");
  });

  it("keine Emojis in den Texten", () => {
    const alle = [...Object.values(TEXTE.de), ...Object.values(TEXTE.en)].join(" ");
    expect(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(alle)).toBe(false);
  });
});
