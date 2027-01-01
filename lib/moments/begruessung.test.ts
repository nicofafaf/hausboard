import { describe, expect, it } from "vitest";
import {
  begruessungFaellig,
  begruessungSchluessel,
  grussText,
  poseFuerZeit,
  tageszeitAusStunde,
} from "./begruessung";

describe("W4 Begrüßung", () => {
  it("ordnet die Tageszeit der Stunde zu", () => {
    expect(tageszeitAusStunde(6)).toBe("morgen");
    expect(tageszeitAusStunde(9)).toBe("morgen");
    expect(tageszeitAusStunde(12)).toBe("tag");
    expect(tageszeitAusStunde(19)).toBe("abend");
    expect(tageszeitAusStunde(23)).toBe("nacht");
    expect(tageszeitAusStunde(2)).toBe("nacht");
  });

  it("formt kurze Grüße mit und ohne Namen", () => {
    expect(grussText("morgen", "Selina")).toBe("Guten Morgen, Selina.");
    expect(grussText("abend", null)).toBe("Guten Abend.");
    expect(grussText("tag", "  ")).toBe("Hallo.");
  });

  it("vergibt einen Schlüssel je Gerät und Person", () => {
    expect(begruessungSchluessel("handy", "selina")).toBe("hausboard.begruessung.handy.selina");
    expect(begruessungSchluessel("tv", null)).toBe("hausboard.begruessung.tv.gast");
    expect(begruessungSchluessel("rechner", "nico")).not.toBe(begruessungSchluessel("handy", "nico"));
  });

  it("zeigt die Begrüßung einmal pro Gerät und Tag", () => {
    expect(begruessungFaellig(null, "2026-12-22")).toBe(true);
    expect(begruessungFaellig("2026-12-22", "2026-12-22")).toBe(false);
    expect(begruessungFaellig("2026-12-21", "2026-12-22")).toBe(true);
  });

  it("wählt eine ruhige Pose", () => {
    expect(poseFuerZeit("morgen")).toBe("winken");
    expect(poseFuerZeit("abend")).toBe("stehen");
    expect(poseFuerZeit("nacht")).toBe("stehen");
  });
});
