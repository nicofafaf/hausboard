import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FIGUR_NACH_ID,
  FIGUR_ZUSTAENDE,
  SALON_FIGUREN,
  SALON_PLAETZE,
  figurFuerPfad,
  figurFuerPlatz,
  figurLabel,
} from "./figuren";
import { KLAENGE, MAX_GAIN, MAX_TON_MS, TON_SCHLUESSEL, istTonAn, setzeTon, spieleKlang } from "./klang";
import { HAPTIK_MUSTER, vibriere } from "./haptik";
import { JUICE, spieleMoment } from "./juice";
import { FIGUREN as RUHM_FIGUREN } from "@/lib/spiele/ruhm";

describe("Salon-Figuren", () => {
  it("hat genau sechs Figuren mit denselben Kennungen wie das Ruhmesregal", () => {
    expect(SALON_FIGUREN).toHaveLength(6);
    expect(new Set(SALON_FIGUREN.map((f) => f.id)).size).toBe(6);
    expect(SALON_FIGUREN.map((f) => f.id).sort()).toEqual(RUHM_FIGUREN.map((f) => f.id).sort());
    expect(SALON_FIGUREN.map((f) => f.name)).toEqual(RUHM_FIGUREN.map((f) => f.name));
  });

  it("hat fünf Pflicht-Zustände", () => {
    expect(FIGUR_ZUSTAENDE).toEqual(["IDLE", "AKTIV_BEREIT", "AKTION", "SIEG_FREUDE", "TREFFER_PECH"]);
  });

  it("gibt jeder Figur eigene Sage, Siegel, Klang und ruhige Atemfolge", () => {
    expect(new Set(SALON_FIGUREN.map((f) => f.siegel)).size).toBe(6);
    expect(new Set(SALON_FIGUREN.map((f) => f.klang.join("-"))).size).toBe(6);
    expect(new Set(SALON_FIGUREN.map((f) => f.sage)).size).toBe(6);
    for (const figur of SALON_FIGUREN) {
      expect(figur.sage.length).toBeGreaterThan(30);
      expect(figur.sage).not.toMatch(/[!?]{2,}|\p{Extended_Pictographic}/u);
      expect(figur.atemMs).toBeGreaterThanOrEqual(3000);
      expect(figur.atemMs).toBeLessThanOrEqual(7000);
      expect(figur.klang).toHaveLength(2);
    }
    expect(new Set(SALON_FIGUREN.map((f) => f.atemMs)).size).toBeGreaterThan(1);
  });

  it("ordnet die sieben Plätze in fester Reihenfolge zu und deckt alle Figuren ab", () => {
    expect(SALON_PLAETZE.map((p) => p.slug)).toEqual([
      "familieparty",
      "activity",
      "kopfgeld",
      "nullstunde",
      "schwarzmarkt",
      "kistenstaffel",
      "rueckblick",
    ]);
    expect(new Set(SALON_PLAETZE.map((p) => p.figur))).toEqual(
      new Set(SALON_FIGUREN.map((f) => f.id)),
    );
    expect(figurFuerPlatz("activity")?.name).toBe("Kleine Flamme");
    expect(figurFuerPlatz("kopfgeld")?.name).toBe("Schlüsselwart");
    expect(figurFuerPlatz("nullstunde")?.name).toBe("Mondwächter");
    expect(figurFuerPlatz("schwarzmarkt")?.name).toBe("Talerhüter");
    expect(figurFuerPlatz("rueckblick")?.name).toBe("Chronistin");
    expect(figurFuerPlatz("bestenliste")?.id).toBe("chronistin");
    expect(figurFuerPlatz("solo")?.id).toBe("mondwaechter");
    expect(figurFuerPlatz("gibtsnicht")).toBeNull();
  });

  it("findet die Figur zum Zielpfad für den Übergang", () => {
    expect(figurFuerPfad("/tv/activity")?.id).toBe("kleine-flamme");
    expect(figurFuerPfad("/tv/schwarzmarkt")?.id).toBe("talerhueter");
    expect(figurFuerPfad("/tv/kisten")?.id).toBe("talerhueter");
    expect(figurFuerPfad("/tv/offen")).toBeNull();
    expect(figurLabel("wettmeister", "AKTIV_BEREIT")).toBe("Wettmeister, AKTIV_BEREIT");
    expect(FIGUR_NACH_ID.chronistin.siegel).toBe("feder");
  });
});

describe("Klang-Engine", () => {
  afterEach(() => {
    try {
      localStorage.removeItem(TON_SCHLUESSEL);
    } catch {
      /* nichts */
    }
    vi.restoreAllMocks();
  });

  it("hält alle Signale unter 400 ms und unter Gain 0,055", () => {
    for (const definition of Object.values(KLAENGE)) {
      expect(definition.dauerMs).toBeLessThanOrEqual(MAX_TON_MS);
      for (const schritt of definition.schritte) {
        expect(schritt.gain).toBeLessThanOrEqual(MAX_GAIN);
        expect(schritt.startMs + schritt.dauerMs).toBeLessThanOrEqual(MAX_TON_MS);
      }
    }
  });

  it("schaltet global stumm und wieder an", () => {
    const speicher = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => speicher.get(key) ?? null,
      setItem: (key: string, wert: string) => void speicher.set(key, wert),
      removeItem: (key: string) => void speicher.delete(key),
    });
    expect(istTonAn()).toBe(true);
    setzeTon(false);
    expect(istTonAn()).toBe(false);
    expect(spieleKlang("fokus")).toBe(false);
    setzeTon(true);
    expect(istTonAn()).toBe(true);
    // Ohne window gibt es kein AudioContext: kein Ton, aber kein Fehler.
    expect(spieleKlang("sieg-akkord")).toBe(false);
  });
});

describe("Juice und Haptik", () => {
  it("hält Hitstop zwischen 80 und 220 ms und den Vorhang kurz", () => {
    expect(JUICE.hitstopMin).toBeGreaterThanOrEqual(80);
    expect(JUICE.hitstopStandard).toBe(120);
    expect(JUICE.hitstopSieg).toBe(200);
    expect(JUICE.hitstopMax).toBeLessThanOrEqual(220);
    expect(JUICE.vorhang).toBeLessThanOrEqual(500);
    expect(JUICE.funken.minStriche).toBe(8);
    expect(JUICE.funken.maxStriche).toBeLessThanOrEqual(16);
    expect(JUICE.goldstaub.max).toBeLessThanOrEqual(24);
    expect(JUICE.exit).toBeLessThan(JUICE.vorhang);
    expect(JUICE.stillstand).toBe(400);
  });

  it("gibt ruhige Vibrationsmuster nur, wenn navigator.vibrate da ist", () => {
    for (const muster of Object.values(HAPTIK_MUSTER)) {
      expect(muster.length).toBeGreaterThan(0);
      expect(muster.every((ms) => ms > 0 && ms <= 60)).toBe(true);
    }
    expect(vibriere("sieg")).toBe(false);
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    expect(vibriere("sieg")).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([30, 20, 30]);
    vi.unstubAllGlobals();
  });

  it("löst Momente synchron aus und kann still bleiben", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    const still = spieleMoment("sieg", { still: true });
    expect(still).toEqual({ klang: false, haptik: false });
    expect(vibrate).not.toHaveBeenCalled();
    const laut = spieleMoment("figur", { figur: "kleine-flamme" });
    expect(laut.haptik).toBe(true);
    expect(vibrate).toHaveBeenCalledWith([8]);
    vi.unstubAllGlobals();
  });
});
