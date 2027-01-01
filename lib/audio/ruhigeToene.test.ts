import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GESTE_FENSTER_MS,
  KLANG_SCHLUESSEL,
  MAX_DAUER_MS,
  MAX_GAIN,
  RUHIGE_TOENE,
  RUHIGE_TON_ARTEN,
  darfTonSpielen,
  gesteAktuell,
  leseKlangPref,
  notenFuer,
  schreibeKlangPref,
  spieleRuhigenTon,
  tonDauerMs,
  type RuhigerTonArt,
} from "./ruhigeToene";

describe("Ruhige Töne", () => {
  afterEach(() => {
    try {
      localStorage.removeItem(KLANG_SCHLUESSEL);
    } catch {
      /* nichts */
    }
    vi.unstubAllGlobals();
  });

  it("hat genau vier ruhige Töne: erledigt, fehler, runde, sieg", () => {
    expect(RUHIGE_TON_ARTEN).toEqual(["erledigt", "fehler", "runde", "sieg"]);
    for (const art of RUHIGE_TON_ARTEN) {
      const spec = RUHIGE_TOENE[art];
      expect(spec.label.length).toBeGreaterThan(2);
      expect(spec.noten.length).toBeGreaterThanOrEqual(2);
      expect(["sine", "triangle"]).toContain(spec.welle);
    }
  });

  it("bleibt leise und kurz: Gain ≤ 0,06, Dauer ≤ 600 ms, Frequenzen 150–1200 Hz", () => {
    for (const art of RUHIGE_TON_ARTEN) {
      const spec = RUHIGE_TOENE[art];
      expect(spec.gain).toBeLessThanOrEqual(MAX_GAIN);
      expect(tonDauerMs(art)).toBeLessThanOrEqual(MAX_DAUER_MS);
      for (const note of notenFuer(art as RuhigerTonArt)) {
        expect(note.freq).toBeGreaterThanOrEqual(150);
        expect(note.freq).toBeLessThanOrEqual(1200);
        expect(note.ms).toBeLessThanOrEqual(300);
      }
    }
  });

  it("spielt ohne Geste nie (kein Autoplay), mit Geste nur im kurzen Fenster", () => {
    expect(darfTonSpielen({ geste: false, pref: "an" })).toBe(false);
    expect(darfTonSpielen({ geste: true, pref: "aus" })).toBe(false);
    expect(darfTonSpielen({ geste: true, pref: "an", letzteGesteMs: 1000, jetztMs: 1200 })).toBe(true);
    expect(
      darfTonSpielen({ geste: true, pref: "an", letzteGesteMs: 1000, jetztMs: 1000 + GESTE_FENSTER_MS + 1 }),
    ).toBe(false);
    expect(gesteAktuell(null, 5000)).toBe(false);
    expect(gesteAktuell(5000, 4000)).toBe(false);
  });

  it("merkt sich den Klang-Schalter in localStorage", () => {
    const speicher = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => speicher.get(key) ?? null,
      setItem: (key: string, wert: string) => void speicher.set(key, wert),
      removeItem: (key: string) => void speicher.delete(key),
    });
    expect(leseKlangPref()).toBe("an");
    schreibeKlangPref("aus");
    expect(speicher.get(KLANG_SCHLUESSEL)).toBe("aus");
    expect(leseKlangPref()).toBe("aus");
    schreibeKlangPref("an");
    expect(leseKlangPref()).toBe("an");
  });

  it("spielt ohne window oder ohne Geste keinen Ton", () => {
    expect(spieleRuhigenTon("erledigt")).toBe(false);
    expect(spieleRuhigenTon("sieg", { geste: false })).toBe(false);
    expect(spieleRuhigenTon("runde", { geste: true })).toBe(false);
  });
});
