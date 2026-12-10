import { describe, expect, it } from "vitest";
import { BOARD_NODES } from "./board-graph";
import {
  BRETT_BOARD,
  BRETT_FLUSS_HALB,
  BRETT_SCHLEUSE,
  BRETT_WASSER_Y,
  abkuerzungBahn,
  bodenHoehe,
  bruecken,
  feldHoehe,
  flussMitte,
  kursBahn,
  kursFelder,
  kursPunkt,
  kursTangente,
  wegHoehe,
} from "./brett-kurs";

function naechsterAbstand(x: number, z: number, bahn: { x: number; z: number }[]): number {
  let kleinster = Infinity;
  for (const punkt of bahn) {
    const d = Math.hypot(punkt.x - x, punkt.z - z);
    if (d < kleinster) kleinster = d;
  }
  return kleinster;
}

describe("brett-kurs", () => {
  it("legt alle 20 Felder in Laufreihenfolge auf den Kurs", () => {
    const felder = kursFelder();
    expect(felder).toHaveLength(BOARD_NODES.length);
    felder.forEach((feld, index) => {
      expect(feld.id).toBe(BOARD_NODES[index].id);
      expect(feld.index).toBe(index);
      expect(feld.effect).toBe(BOARD_NODES[index].effect.kind);
    });
    const bahn = kursBahn(2000);
    for (const feld of felder) {
      expect(naechsterAbstand(feld.x, feld.z, bahn)).toBeLessThan(0.003);
    }
  });

  it("schließt den Rundkurs und bleibt auf dem Brett", () => {
    const anfang = kursPunkt(0);
    const ende = kursPunkt(1);
    expect(Math.hypot(ende.x - anfang.x, ende.z - anfang.z)).toBeLessThan(1e-9);
    for (let i = 0; i <= 400; i += 1) {
      const p = kursPunkt(i / 400);
      expect(Math.abs(p.x)).toBeLessThan(BRETT_BOARD.width / 2);
      expect(Math.abs(p.z)).toBeLessThan(BRETT_BOARD.depth / 2);
    }
  });

  it("kurvt weich: keine 90-Grad-Ecke zwischen zwei Feldern", () => {
    // Der Winkel zwischen aufeinanderfolgenden Tangenten bleibt klein.
    let groesster = 0;
    let vorher = kursTangente(0);
    for (let i = 1; i <= 400; i += 1) {
      const jetzt = kursTangente(i / 400);
      const dot = Math.max(-1, Math.min(1, vorher.x * jetzt.x + vorher.z * jetzt.z));
      groesster = Math.max(groesster, Math.acos(dot));
      vorher = jetzt;
    }
    expect((groesster * 180) / Math.PI).toBeLessThan(12);
  });

  it("gräbt den Fluss ins Gelände und hebt die Ufer an", () => {
    const x = 0.2;
    const mitte = flussMitte(x);
    const bett = bodenHoehe(x, mitte);
    expect(bett).toBeLessThan(BRETT_WASSER_Y - 0.005);
    const uferNord = bodenHoehe(x, mitte - BRETT_FLUSS_HALB - 0.04);
    const uferSued = bodenHoehe(x, mitte + BRETT_FLUSS_HALB + 0.04);
    // Die Böschung liegt schon kurz hinter der Wasserlinie über dem Wasser.
    expect(uferNord).toBeGreaterThan(BRETT_WASSER_Y + 0.005);
    expect(uferSued).toBeGreaterThan(uferNord);
    // Der Wartberg liegt höher als das flache Nordufer.
    expect(bodenHoehe(-0.34, -0.38)).toBeGreaterThan(bodenHoehe(0.2, -0.38));
  });

  it("führt den Weg auf zwei Brücken über den Fluss", () => {
    const brueckenListe = bruecken();
    expect(brueckenListe).toHaveLength(2);
    expect(new Set(brueckenListe.map((b) => b.art))).toEqual(new Set(["stein", "holz"]));
    for (const bruecke of brueckenListe) {
      expect(Math.abs(bruecke.z - flussMitte(bruecke.x))).toBeLessThan(0.02);
      expect(bruecke.deckY).toBeGreaterThan(BRETT_WASSER_Y + 0.015);
      // Auf dem Deck liegt der Weg höher als das Wasser, daneben wieder am Ufer.
      expect(wegHoehe(bruecke.x, bruecke.z)).toBeCloseTo(bruecke.deckY, 2);
    }
  });

  it("setzt die Felder auf Gelände, Brückendeck und Schleuse", () => {
    const felder = kursFelder();
    const aufBruecke = felder[8];
    expect(aufBruecke.y).toBeGreaterThan(BRETT_WASSER_Y + 0.015);
    const finale = felder[felder.length - 1];
    expect(finale.id).toBe("local-schleuse-horkheim");
    expect(finale.x).toBeCloseTo(BRETT_SCHLEUSE.x, 6);
    expect(finale.y).toBeCloseTo(BRETT_SCHLEUSE.y, 6);
    for (const feld of felder) {
      expect(feld.y).toBeGreaterThanOrEqual(bodenHoehe(feld.x, feld.z) - 1e-9);
    }
    // Felder am Ufer stehen über dem Wasser.
    expect(feldHoehe(felder[3].x, felder[3].z)).toBeGreaterThan(BRETT_WASSER_Y);
  });

  it("gibt der Abkürzung eine eigene Linie von Feld zu Feld", () => {
    const bahn = abkuerzungBahn(4, 9, 20);
    expect(bahn).toHaveLength(21);
    const felder = kursFelder();
    expect(bahn[0].x).toBeCloseTo(felder[4].x, 6);
    expect(bahn[20].z).toBeCloseTo(felder[9].z, 6);
    // Die Abkürzung überquert den Fluss genau einmal.
    let wechsel = 0;
    for (let i = 1; i < bahn.length; i += 1) {
      const vorher = bahn[i - 1].z - flussMitte(bahn[i - 1].x);
      const jetzt = bahn[i].z - flussMitte(bahn[i].x);
      if (vorher <= 0 && jetzt > 0) wechsel += 1;
    }
    expect(wechsel).toBe(1);
  });
});
