import { describe, expect, it } from "vitest";
import { encodeAvatar, DEFAULT_AVATAR } from "../avatar";
import {
  BAERTE,
  BART_IDS,
  BRILLEN,
  BRILLEN_IDS,
  FIGUR_VERSION,
  FRISUREN,
  FRISUR_IDS,
  GRUNDGESICHTER,
  KEIN_BART,
  KEINE_BRILLE,
  KOERPER_REGELN,
  KOPF_REGELN,
  MAX_DREIECKE,
  REGLER_STEP,
  analysiereFoto,
  figurAusSeed,
  figurDreiecke,
  parseFigur,
  serialisiereFigur,
  standardFigur,
  wendeFotoVorschlagAn,
  zufallsFigur,
  type FotoDaten,
} from "./index";

function lcg(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function testFoto(opts: {
  haut?: [number, number, number];
  haar?: [number, number, number] | null;
  brille?: "keine" | "rund" | "eckig" | "sonnenbrille";
  bart?: "keine" | "voll";
  lang?: boolean;
}): FotoDaten {
  const breite = 80;
  const hoehe = 100;
  const pixel = new Uint8ClampedArray(breite * hoehe * 4);
  const haut = opts.haut ?? [226, 190, 160];
  const haar = opts.haar === undefined ? [70, 48, 34] : opts.haar;
  for (let y = 0; y < hoehe; y += 1) {
    for (let x = 0; x < breite; x += 1) {
      let [r, g, b] = haut;
      const fx = x / breite;
      const fy = y / hoehe;
      if (haar && fy < 0.2 && fx > 0.2 && fx < 0.8) [r, g, b] = haar;
      if (haar && opts.lang && fy >= 0.2 && fy < 0.85 && (fx < 0.2 || fx > 0.8)) [r, g, b] = haar;
      if (opts.brille === "sonnenbrille" && fy > 0.38 && fy < 0.48 && fx > 0.15 && fx < 0.85) [r, g, b] = [12, 12, 12];
      if (opts.brille === "eckig" && fy > 0.39 && fy < 0.47 && ((fx > 0.2 && fx < 0.42) || (fx > 0.58 && fx < 0.8))) [r, g, b] = [20, 18, 16];
      if (opts.bart === "voll" && fy > 0.72 && fx > 0.3 && fx < 0.7) [r, g, b] = [50, 36, 26];
      const i = (y * breite + x) * 4;
      pixel[i] = r;
      pixel[i + 1] = g;
      pixel[i + 2] = b;
      pixel[i + 3] = 255;
    }
  }
  return { breite, hoehe, pixel };
}

describe("W3 M1 – Figurmodell", () => {
  it("hat genau 9 Kopf-Regler, 2 Körper-Regler und Schritt 0,05 im Bereich -1..1", () => {
    expect(KOPF_REGELN).toHaveLength(9);
    expect(KOERPER_REGELN).toHaveLength(2);
    expect(REGLER_STEP).toBe(0.05);
    expect(new Set(KOPF_REGELN.map((r) => r.id)).size).toBe(9);
    expect(KOPF_REGELN.map((r) => r.id)).toEqual(
      expect.arrayContaining([
        "kopfbreite",
        "kinn",
        "nase",
        "augenform",
        "augenabstand",
        "mund",
        "brauen",
        "hautton",
      ]),
    );
  });

  it("hält alle Wechselteile bereit: 10 Frisuren, 4 Brillen, 6 Bärte, Kleidung", () => {
    expect(FRISUREN).toHaveLength(10);
    expect(new Set(FRISUR_IDS).size).toBe(10);
    expect(BRILLEN).toHaveLength(4);
    expect(new Set(BRILLEN_IDS).size).toBe(4);
    expect(BAERTE).toHaveLength(6);
    expect(new Set(BART_IDS).size).toBe(6);
    const standard = standardFigur();
    expect(FRISUR_IDS).toContain(standard.teile.frisur);
    expect([KEIN_BART, ...BART_IDS]).toContain(standard.teile.bart);
    expect([KEINE_BRILLE, ...BRILLEN_IDS]).toContain(standard.teile.brille);
  });

  it("hat 12 Grundgesichter mit gültigen Werten auf dem Raster", () => {
    expect(GRUNDGESICHTER).toHaveLength(12);
    expect(new Set(GRUNDGESICHTER.map((g) => g.name)).size).toBe(12);
    for (const preset of GRUNDGESICHTER) {
      for (const regler of [...KOPF_REGELN, ...KOERPER_REGELN]) {
        const wert = preset.werte.kopf[regler.id as never] ?? preset.werte.koerper[regler.id as never];
        expect(wert).toBeGreaterThanOrEqual(-1);
        expect(wert).toBeLessThanOrEqual(1);
        expect(Math.round(wert * 20) / 20).toBeCloseTo(wert, 6);
      }
    }
  });

  it("speichert nur Reglerwerte als JSON mit Versionsfeld", () => {
    const json = serialisiereFigur(standardFigur());
    const roh = JSON.parse(json);
    expect(roh.v).toBe(FIGUR_VERSION);
    expect(Object.keys(roh).sort()).toEqual(["koerper", "kopf", "teile", "v"]);
    expect(Object.keys(roh.kopf)).toHaveLength(9);
    expect(Object.keys(roh.koerper)).toHaveLength(2);
    expect(json).not.toMatch(/foto|bild|pixel|data:image/i);
    expect(Object.keys(roh.teile).sort()).toEqual([
      "bart",
      "brille",
      "frisur",
      "haarfarbe",
      "hose",
      "muster",
      "oberfarbe",
      "oberteil",
      "schuhe",
    ]);
  });

  it("ergänzt fehlende Felder mit Standardwerten und lässt alte oder kaputte Figuren nicht brechen", () => {
    const leer = parseFigur("{}");
    const standard = standardFigur();
    expect(leer.kopf).toEqual(standard.kopf);
    expect(leer.koerper).toEqual(standard.koerper);
    expect(leer.teile).toEqual(standard.teile);
    expect(parseFigur(null)).toEqual(standard);
    expect(parseFigur("kaputt")).toEqual(standard);
    expect(parseFigur("")).toEqual(standard);

    const teil = parseFigur({
      v: 1,
      kopf: { kinn: 0.37, nase: 9 },
      teile: { frisur: "lang", bart: "riesenbart", brille: "laser" },
    });
    expect(teil.kopf.kinn).toBe(0.35);
    expect(teil.kopf.nase).toBe(1);
    expect(teil.kopf.kopfbreite).toBe(0);
    expect(teil.teile.frisur).toBe("lang");
    expect(teil.teile.bart).toBe(KEIN_BART);
    expect(teil.teile.brille).toBe(KEINE_BRILLE);
    expect(teil.teile.oberteil).toBe("hemd");

    // Eine unbekannte künftige Version mit bekannten Feldern bleibt lesbar.
    const zukunft = parseFigur({ v: 99, kopf: { mund: 0.5 }, teile: { oberteil: "mantel" } });
    expect(zukunft.kopf.mund).toBe(0.5);
    expect(zukunft.teile.oberteil).toBe("mantel");

    // Raster und Grenzen
    expect(parseFigur({ kopf: { kinn: 0.024 } }).kopf.kinn).toBe(0);
    expect(parseFigur({ kopf: { kinn: 0.026 } }).kopf.kinn).toBe(0.05);
    expect(parseFigur({ kopf: { kinn: -7 } }).kopf.kinn).toBe(-1);
    expect(parseFigur({ kopf: { kinn: Number.NaN } }).kopf.kinn).toBe(0);
  });

  it("liest alte Seeds weiter und bildet sie stabil auf Figurenwerte ab", () => {
    const seed = encodeAvatar({ ...DEFAULT_AVATAR, skin: 4, hair: 2, glasses: 1, beard: 3 });
    const figur = figurAusSeed(seed);
    expect(figur.kopf.hautton).toBe(1);
    expect(figur.teile.frisur).toBe("lang");
    expect(figur.teile.brille).toBe("rund");
    expect(figur.teile.bart).toBe("vollbart");
    expect(parseFigur(seed)).toEqual(figur);
    expect(parseFigur(seed.slice(0, 1 + 13))).toBeTruthy();
    expect(figurAusSeed("kein-seed")).toEqual(standardFigur());
  });

  it("würfelt gültige Figuren auf dem Raster", () => {
    const a = zufallsFigur(lcg(7));
    const b = zufallsFigur(lcg(8));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    const sauber = parseFigur(JSON.parse(serialisiereFigur(a)));
    expect(sauber).toEqual(a);
    for (const wert of [...Object.values(a.kopf), ...Object.values(a.koerper)]) {
      expect(wert).toBeGreaterThanOrEqual(-1);
      expect(wert).toBeLessThanOrEqual(1);
      expect(Math.round(wert * 20) / 20).toBeCloseTo(wert, 6);
    }
  });

  it("bleibt mit jeder Frisur-, Bart- und Brillenkombination unter 30.000 Dreiecken", () => {
    let max = 0;
    for (const frisur of FRISUR_IDS) {
      for (const bart of [KEIN_BART, ...BART_IDS]) {
        for (const brille of [KEINE_BRILLE, ...BRILLEN_IDS]) {
          const figur = parseFigur({ teile: { frisur, bart, brille } });
          const dreiecke = figurDreiecke(figur);
          expect(dreiecke).toBeGreaterThan(0);
          expect(dreiecke).toBeLessThanOrEqual(MAX_DREIECKE);
          max = Math.max(max, dreiecke);
        }
      }
    }
    for (const preset of GRUNDGESICHTER) {
      expect(figurDreiecke(preset.werte)).toBeLessThanOrEqual(MAX_DREIECKE);
    }
    expect(max).toBeLessThanOrEqual(MAX_DREIECKE);
    expect(MAX_DREIECKE).toBe(30_000);
  });
});

describe("W3 M1 – Foto-Vorschlag auf dem Gerät", () => {
  it("erkennt hellen und dunklen Hautton aus den Bildpunkten", () => {
    const hell = analysiereFoto(testFoto({ haut: [236, 212, 190] }));
    const dunkel = analysiereFoto(testFoto({ haut: [96, 68, 50] }));
    expect(hell.kopf.hautton).toBeLessThan(-0.3);
    expect(dunkel.kopf.hautton).toBeGreaterThan(0.5);
    expect(Math.round((hell.kopf.hautton ?? 0) * 20) / 20).toBeCloseTo(hell.kopf.hautton ?? 0, 6);
  });

  it("erkennt Haarfarbe, Glatze, lange Haare, Brille und Bart", () => {
    const braun = analysiereFoto(testFoto({ haar: [90, 61, 43] }));
    expect(braun.teile.haarfarbe).toBe("braun");
    expect(braun.teile.frisur).toBe("kurz");

    const glatze = analysiereFoto(testFoto({ haar: [226, 190, 160] }));
    expect(glatze.teile.frisur).toBe("glatze");

    const lang = analysiereFoto(testFoto({ haar: [28, 26, 24], lang: true }));
    expect(lang.teile.frisur).toBe("lang");

    const sonne = analysiereFoto(testFoto({ brille: "sonnenbrille" }));
    expect(sonne.teile.brille).toBe("sonnenbrille");
    const eckig = analysiereFoto(testFoto({ brille: "eckig" }));
    expect(eckig.teile.brille).toBe("eckig");
    const ohne = analysiereFoto(testFoto({ brille: "keine", bart: "keine" }));
    expect(ohne.teile.brille).toBe("keine");
    expect(ohne.teile.bart).toBe("keine");

    const voll = analysiereFoto(testFoto({ bart: "voll" }));
    expect(voll.teile.bart).toBe("vollbart");
  });

  it("übernimmt den Vorschlag sofort als reine Reglerwerte und kommt mit kaputten Daten klar", () => {
    const vorher = standardFigur();
    const vorschlag = analysiereFoto(testFoto({ haut: [110, 80, 60], haar: [28, 26, 24], bart: "voll" }));
    const nachher = wendeFotoVorschlagAn(vorher, vorschlag);
    expect(nachher.teile.haarfarbe).toBe("schwarz");
    expect(nachher.teile.bart).toBe("vollbart");
    expect(nachher.kopf.hautton).toBe(vorschlag.kopf.hautton);
    // Das Original bleibt unverändert – ein Tipp „Rückgängig“ stellt es wieder her.
    expect(vorher).toEqual(standardFigur());
    expect(analysiereFoto({ breite: 0, hoehe: 0, pixel: [] })).toEqual({ kopf: {}, teile: {} });
    expect(analysiereFoto({ breite: 4, hoehe: 4, pixel: [1, 2, 3] })).toEqual({ kopf: {}, teile: {} });
  });
});
