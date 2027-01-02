import { describe, expect, it } from "vitest";
// @ts-expect-error JS-Modul ohne Typdeklaration
import { pruefeRotprobe } from "../scripts/lib/rotprobe.mjs";

function bericht(over = {}) {
  return {
    verwerfen: { aktiv: false, verworfen: false },
    bildcache: { rot: true, trefferfehler: 2, selbstprobe: { ok: true } },
    ergebnisse: [{ name: "w8-p1", wave: "w8", ok: true }],
    ...over,
  };
}

describe("W31 P2: getrennter lastarmer Rotprobe-Lauf", () => {
  it("akzeptiert gueltigen roten w8-Lauf mit Bildcache-Trefferfehlern", () => {
    const r = pruefeRotprobe(bericht(), 1);
    expect(r.ok).toBe(true);
    expect(r.gruende).toEqual([]);
    expect(r.wellen).toEqual(["w8"]);
    expect(r.trefferfehler).toBe(2);
  });
  it("lehnt gruenen Lauf, Verwerfen und fehlende Trefferfehler ab", () => {
    expect(pruefeRotprobe(bericht(), 0).ok).toBe(false);
    expect(pruefeRotprobe(bericht({ verwerfen: { aktiv: true, verworfen: true } }), 1).ok).toBe(false);
    expect(pruefeRotprobe(bericht({ bildcache: { rot: false, trefferfehler: 0, selbstprobe: { ok: true } } }), 1).ok).toBe(false);
    expect(pruefeRotprobe(bericht({ ergebnisse: [{ name: "w8-p1", wave: "w8", ok: true }, { name: "w5-p1", wave: "w5", ok: true }] }), 1).ok).toBe(false);
    expect(pruefeRotprobe(bericht({ ergebnisse: [] }), 1).ok).toBe(false);
    expect(pruefeRotprobe(null, 1).ok).toBe(false);
  });
});
