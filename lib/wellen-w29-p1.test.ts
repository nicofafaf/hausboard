import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { useSprache } from "../components/i18n/useSprache";
import SpracheMarke from "../components/i18n/SpracheMarke";
import { setzeSprachmarke } from "../lib/i18n/sprachmarke";

function SprachProbe({ fest }: { fest?: "de" | "en" }) {
  return createElement("span", null, useSprache(fest));
}

describe("W29 P1: Sprachmarke nach der Hydration", () => {
  it("useSprache startet ohne fest mit de und respektiert fest", () => {
    expect(renderToStaticMarkup(createElement(SprachProbe, {}))).toContain("de");
    expect(renderToStaticMarkup(createElement(SprachProbe, { fest: "en" }))).toContain("en");
  });
  it("SpracheMarke rendert nichts und setzt data-sprache ueber die Hilfe", () => {
    expect(renderToStaticMarkup(createElement(SpracheMarke))).toBe("");
    const ziel = { dataset: {} as Record<string, string> };
    expect(setzeSprachmarke("en", ziel)).toBe(true);
    expect(ziel.dataset.sprache).toBe("en");
    expect(setzeSprachmarke("de", ziel)).toBe(true);
    expect(ziel.dataset.sprache).toBe("de");
  });
  it("setzeSprachmarke meldet fehlendes Ziel sauber", () => {
    expect(setzeSprachmarke("en", null)).toBe(false);
    expect(setzeSprachmarke("en", undefined)).toBe(false);
    expect(setzeSprachmarke("en", {} as { dataset?: Record<string, string | undefined> })).toBe(false);
  });
});
