import { describe, expect, it } from "vitest";
import { SPRACHE_COOKIE, leseSprache, mitWerten, spracheAusCookieString, spracheImBrowser, t, texteFuer } from "./sprache";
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

  it("füllt Platzhalter mit Werten und lässt unbekannte leer", () => {
    expect(mitWerten("noch {b} von {t}", { b: 2, t: 5 })).toBe("noch 2 von 5");
    expect(mitWerten("Serie: {n} Tage", { n: 3 })).toBe("Serie: 3 Tage");
    expect(mitWerten("Wert {fehlt}!", {})).toBe("Wert !");
    expect(mitWerten("kein Platzhalter", { a: 1 })).toBe("kein Platzhalter");
  });

  it("liest die Sprache aus dem Cookie-Header", () => {
    expect(spracheAusCookieString(undefined)).toBe("de");
    expect(spracheAusCookieString("a=1; hausboard.sprache=en; b=2")).toBe("en");
    expect(spracheAusCookieString("hausboard.sprache=de")).toBe("de");
    expect(spracheAusCookieString("hausboard.sprache=fr")).toBe("de");
    expect(spracheAusCookieString("xhausboard.sprache=en")).toBe("de");
    expect(spracheImBrowser()).toBe("de");
  });

  it("Alltags-Texte: Start, Einkauf, Aufgaben, Einstellungen sind kurz und übersetzt", () => {
    const praefixe = ["start.", "einkauf.", "board.", "task.", "set.", "kha.", "ton.", "push."];
    const keys = Object.keys(TEXTE.de).filter((key) => praefixe.some((p) => key.startsWith(p)));
    expect(keys.length).toBeGreaterThan(120);
    for (const key of keys) {
      const de = TEXTE.de[key];
      const en = TEXTE.en[key];
      expect(de.trim().length).toBeGreaterThan(0);
      expect(en.trim().length).toBeGreaterThan(0);
      // Kurze Sätze: höchstens 120 Zeichen je Text.
      expect(de.length).toBeLessThanOrEqual(120);
      expect(en.length).toBeLessThanOrEqual(120);
    }
    // Fast alle Texte unterscheiden sich; einzelne Wörter wie „Joker“ sind gleich.
    const gleich = keys.filter((key) => TEXTE.en[key] === TEXTE.de[key]);
    expect(gleich.length).toBeLessThanOrEqual(3);
    // Platzhalter stimmen in beiden Sprachen überein.
    for (const key of keys) {
      const platz = (text: string) => (text.match(/\{[a-zA-Z0-9_]+\}/g) ?? []).sort().join(",");
      expect(platz(TEXTE.en[key])).toBe(platz(TEXTE.de[key]));
    }
    expect(TEXTE.en["start.spieleabend"]).toBe("Game night today");
    expect(TEXTE.en["einkauf.frage"]).toBe("What is missing?");
    expect(TEXTE.en["set.titel"]).toBe("Settings");
  });

  it("keine Emojis in den Texten", () => {
    const alle = [...Object.values(TEXTE.de), ...Object.values(TEXTE.en)].join(" ");
    expect(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(alle)).toBe(false);
  });
});
