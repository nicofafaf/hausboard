import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { BILDCACHE_KURZ_FAELLE, BILDCACHE_KURZ_MAX_S, urteilBildcacheKurz } from "../scripts/lib/bildcache-kurz.mjs";

function ergebnis(over = {}) {
  return {
    dauerS: 8.5,
    trefferfehler: 2,
    kopien: 2,
    trefferquote: 0.333,
    faelle: BILDCACHE_KURZ_FAELLE.map((f: { id: string }) => ({ id: f.id, shots: 3 })),
    ...over,
  };
}

describe("W32 P5: kurze Bildcache-Rotprobe", () => {
  it("akzeptiert zwei rote Bildpunkte in unter 20 s", () => {
    expect(BILDCACHE_KURZ_MAX_S).toBe(20);
    expect(BILDCACHE_KURZ_FAELLE.map((f: { id: string }) => f.id)).toEqual(["fehlerzustande-handy-de", "handy-en-start"]);
    const r = urteilBildcacheKurz(ergebnis());
    expect(r.ok).toBe(true);
    expect(r.unter20s).toBe(true);
    expect(r.trefferfehler).toBe(2);
    expect(r.gruende).toEqual([]);
  });
  it("lehnt gruen, zu langsam, Kopien und fehlende Bildpunkte ab", () => {
    expect(urteilBildcacheKurz(ergebnis({ dauerS: 20 })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ dauerS: 25.4 })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ trefferfehler: 1 })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ kopien: 0, trefferquote: 0 })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ kopien: 2, trefferquote: 0 })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ faelle: [{ id: "handy-en-start", shots: 3 }] })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ faelle: [{ id: "handy-en-start", shots: 1 }, { id: "fehlerzustande-handy-de", shots: 3 }] })).ok).toBe(false);
    expect(urteilBildcacheKurz(ergebnis({ fehler: "Browser kaputt" })).ok).toBe(false);
    expect(urteilBildcacheKurz(null).ok).toBe(false);
  });
});
