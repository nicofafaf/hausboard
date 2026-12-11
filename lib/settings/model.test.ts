import { describe, expect, it } from "vitest";
import {
  BOX_DEFAULTS,
  DISPLAY_DEFAULTS,
  HOUSEHOLD_DEFAULTS,
  eurosToCents,
  parseBoxSettings,
  parseDisplaySettings,
  parseHouseholdSettings,
  parsePersonProfiles,
} from "./model";

describe("Einstellungs-Modell", () => {
  it("fällt bei kaputtem JSON still auf die Vorgaben zurück", () => {
    expect(parseHouseholdSettings("{kaputt")).toEqual(HOUSEHOLD_DEFAULTS);
    expect(parseBoxSettings("null")).toEqual(BOX_DEFAULTS);
    expect(parseDisplaySettings("[]")).toEqual(DISPLAY_DEFAULTS);
    expect(parsePersonProfiles("[]")).toEqual({});
  });

  it("liest die Haushaltsadresse und ignoriert leere Werte", () => {
    const parsed = parseHouseholdSettings(
      JSON.stringify({ name: "  ", address: "Rathausstraße 39/1, 74172 Neckarsulm" }),
    );
    expect(parsed.name).toBe(HOUSEHOLD_DEFAULTS.name);
    expect(parsed.address).toBe("Rathausstraße 39/1, 74172 Neckarsulm");
  });

  it("rechnet Euro in Cent und begrenzt die Anzeige", () => {
    expect(eurosToCents("6,90", 0)).toBe(690);
    expect(eurosToCents("12.5", 0)).toBe(1250);
    expect(eurosToCents("kaputt", 990)).toBe(990);
    expect(parseDisplaySettings(JSON.stringify({ tvFontSize: 999, cardBrightness: 500 }))).toEqual({
      ...DISPLAY_DEFAULTS,
      cardBrightness: 140,
    });
  });

  it("prüft Personenfarben", () => {
    const profiles = parsePersonProfiles(
      JSON.stringify({
        nico: { color: "#8fd3bd", dislikes: "Pilze", allergies: "Nüsse" },
        selina: { color: "rot" },
      }),
    );
    expect(profiles.nico.color).toBe("#8fd3bd");
    expect(profiles.selina.color).toBe("#c9a227");
  });
});
