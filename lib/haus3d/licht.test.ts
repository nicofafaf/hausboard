import { describe, expect, it } from "vitest";
import {
  TAGES_LICHT_UEBERGANG_MS,
  berlinerMinute,
  hausTagesLicht,
  tagesPhase,
} from "./licht";

function rgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [parseInt(value.slice(0, 2), 16), parseInt(value.slice(2, 4), 16), parseInt(value.slice(4, 6), 16)];
}

/** Kein Blau: der Blauanteil übersteigt nie den Rotanteil. */
function ohneBlau(hex: string): boolean {
  if (hex.toLowerCase() === "#0b0d10") return true; // Palettenhintergrund
  const [r, , b] = rgb(hex);
  return b <= r;
}

describe("Tageslicht am 3D-Haus", () => {
  it("ordnet die Tageszeiten richtig zu", () => {
    expect(tagesPhase(6 * 60)).toBe("morgen");
    expect(tagesPhase(12 * 60)).toBe("tag");
    expect(tagesPhase(19 * 60)).toBe("abend");
    expect(tagesPhase(23 * 60)).toBe("nacht");
    expect(tagesPhase(2 * 60)).toBe("nacht");
    expect(tagesPhase(-30)).toBe("nacht");
    expect(tagesPhase(1440 + 19 * 60)).toBe("abend");
  });

  it("ist nachts gedämpft, abends warm und tagsüber hell", () => {
    const nacht = hausTagesLicht(2 * 60);
    const tag = hausTagesLicht(12 * 60);
    const abend = hausTagesLicht(20 * 60);
    expect(nacht.phase).toBe("nacht");
    expect(nacht.helligkeit).toBeLessThan(tag.helligkeit);
    expect(nacht.keyIntensity).toBeLessThan(tag.keyIntensity);
    expect(abend.phase).toBe("abend");
    expect(abend.helligkeit).toBeLessThan(tag.helligkeit);
    expect(abend.helligkeit).toBeGreaterThan(nacht.helligkeit);
    expect(abend.windowGlow).toBeGreaterThan(tag.windowGlow);
    const abendKey = rgb(abend.keyColor);
    const tagKey = rgb(tag.keyColor);
    // Abends ist der Messinganteil größer (mehr Rot, weniger Blau) als tags.
    const waerme = (c: [number, number, number]) => c[0] - c[2];
    expect(waerme(abendKey)).toBeGreaterThan(waerme(tagKey));
  });

  it("läuft stetig ohne Sprünge über den Tag", () => {
    let vorher = hausTagesLicht(0);
    for (let minute = 5; minute < 1440; minute += 5) {
      const jetzt = hausTagesLicht(minute);
      expect(Math.abs(jetzt.keyIntensity - vorher.keyIntensity)).toBeLessThan(0.25);
      expect(Math.abs(jetzt.helligkeit - vorher.helligkeit)).toBeLessThan(0.05);
      expect(Math.abs(jetzt.schleierDeckung - vorher.schleierDeckung)).toBeLessThan(0.06);
      vorher = jetzt;
    }
    // 0 Uhr und 24 Uhr sind derselbe Zustand.
    expect(hausTagesLicht(0).keyIntensity).toBe(hausTagesLicht(1440).keyIntensity);
  });

  it("bleibt in der Palette: kein Blau, kein Neon", () => {
    for (let minute = 0; minute < 1440; minute += 37) {
      const licht = hausTagesLicht(minute);
      for (const hex of [licht.keyColor, licht.fillColor, licht.hemiSky, licht.schleier]) {
        expect(hex).toMatch(/^#[0-9a-f]{6}$/);
        expect(ohneBlau(hex)).toBe(true);
      }
      expect(licht.keyIntensity).toBeLessThanOrEqual(1.8);
      expect(licht.helligkeit).toBeLessThanOrEqual(1.05);
      expect(licht.schleierDeckung).toBeGreaterThanOrEqual(0);
      expect(licht.schleierDeckung).toBeLessThanOrEqual(0.5);
      expect(licht.uebergangMs).toBe(TAGES_LICHT_UEBERGANG_MS);
    }
  });

  it("rechnet die Berliner Uhrzeit aus einem Zeitpunkt", () => {
    // 12:00 UTC ist im Winter 13:00 in Berlin.
    expect(berlinerMinute(new Date("2026-01-15T12:00:00Z"))).toBe(13 * 60);
    // 12:00 UTC ist im Sommer 14:00 in Berlin.
    expect(berlinerMinute(new Date("2026-07-15T12:00:00Z"))).toBe(14 * 60);
  });
});
