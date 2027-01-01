import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HAPTIK_MUSTER,
  HAPTIK_RUHIG,
  HAPTIK_STUFEN,
  HAPTIK_STUFE_SCHLUESSEL,
  leseHaptikStufe,
  musterFuerStufe,
  schreibeHaptikStufe,
  vibriereMitStufe,
  type HaptikArt,
} from "./haptik";

const ARTEN = Object.keys(HAPTIK_MUSTER) as HaptikArt[];

describe("Haptik dreistufig", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("hat drei Stufen: aus, ruhig, voll", () => {
    expect(HAPTIK_STUFEN).toEqual(["aus", "ruhig", "voll"]);
  });

  it("gibt je Art Muster für ruhig und voll, aus bleibt leer", () => {
    for (const art of ARTEN) {
      expect(musterFuerStufe(art, "aus")).toBeNull();
      expect(musterFuerStufe(art, "voll")).toEqual(HAPTIK_MUSTER[art]);
      const ruhig = musterFuerStufe(art, "ruhig");
      expect(ruhig).toEqual(HAPTIK_RUHIG[art]);
      expect(ruhig?.length).toBe(1);
      expect((ruhig?.[0] ?? 99)).toBeLessThanOrEqual(30);
    }
  });

  it("merkt sich die Stufe in localStorage, Standard ruhig", () => {
    const speicher = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => speicher.get(key) ?? null,
      setItem: (key: string, wert: string) => void speicher.set(key, wert),
      removeItem: (key: string) => void speicher.delete(key),
    });
    expect(leseHaptikStufe()).toBe("ruhig");
    schreibeHaptikStufe("aus");
    expect(speicher.get(HAPTIK_STUFE_SCHLUESSEL)).toBe("aus");
    expect(leseHaptikStufe()).toBe("aus");
    schreibeHaptikStufe("voll");
    expect(leseHaptikStufe()).toBe("voll");
  });

  it("vibriert nur nach Stufe und nur wenn navigator.vibrate da ist", () => {
    expect(vibriereMitStufe("sieg", "voll")).toBe(false);
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    expect(vibriereMitStufe("sieg", "aus")).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
    expect(vibriereMitStufe("sieg", "ruhig")).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith([24]);
    expect(vibriereMitStufe("sieg", "voll")).toBe(true);
    expect(vibrate).toHaveBeenLastCalledWith([30, 20, 30]);
  });
});
