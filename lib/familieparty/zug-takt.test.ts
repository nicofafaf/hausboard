import { describe, expect, it } from "vitest";
import { klangPlan, klangZaehlung, type FeldKlang } from "./klang";
import {
  ZUG_FELD_MS,
  ZUG_MAX_MS,
  ZUG_MIN_MS,
  ZUG_SCHRITT_MS,
  ZUG_WURF_MS,
  ZUG_ZAHLUNG_MS,
  baueZugSequenz,
  zaehlwert,
  zahlungsAnteil,
  zugFrame,
  type ZugSequenz,
} from "./zug-sequenz";
import { ZUG_TAKT_MS, zugTaktNoetig, type ZugTaktStand } from "./zug-takt";

/** Ein Zug über vier Felder; dieselbe Form wie im Spiel. */
function vierFelder(): ZugSequenz {
  const seq = baueZugSequenz({
    playerId: "p:ada",
    die: 4,
    from: 2,
    path: [3, 4, 5, 6],
  });
  if (!seq) throw new Error("Sequenz fehlt");
  return seq;
}

/** Simuliert die Uhr mit 60 Bildern je Sekunde und sammelt die React-Bilder. */
function bilder(seq: ZugSequenz, schrittMs = 1000 / 60): ZugTaktStand[] {
  const gesammelt: ZugTaktStand[] = [];
  let prev: ZugTaktStand | null = null;
  for (let ms = 0; ms <= seq.dauerMs; ms += schrittMs) {
    const next: ZugTaktStand = { seqKey: seq.key, frame: zugFrame(seq, ms), ms };
    if (zugTaktNoetig(prev, next)) {
      gesammelt.push(next);
      prev = next;
    }
  }
  return gesammelt;
}

describe("Zug-Takt ohne DOM", () => {
  const seq = vierFelder();

  it("zählt die Schritte und die Zeiten wie die Sequenz", () => {
    expect(seq.schritte).toBe(4);
    expect(seq.wurfEnde).toBe(ZUG_WURF_MS);
    expect(seq.laufEnde).toBe(ZUG_WURF_MS + 4 * ZUG_SCHRITT_MS);
    expect(seq.zahlungEnde).toBe(seq.laufEnde + ZUG_ZAHLUNG_MS);
    expect(seq.dauerMs).toBe(
      Math.min(ZUG_MAX_MS, Math.max(ZUG_MIN_MS, seq.zahlungEnde + ZUG_FELD_MS)),
    );

    expect(zugFrame(seq, 0)).toMatchObject({ phase: "wurf", position: 2, schritt: 0 });
    expect(zugFrame(seq, ZUG_WURF_MS)).toMatchObject({ phase: "lauf", position: 2, schritt: 0 });
    expect(zugFrame(seq, ZUG_WURF_MS + ZUG_SCHRITT_MS)).toMatchObject({
      phase: "lauf",
      position: 3,
      schritt: 1,
    });
    expect(zugFrame(seq, seq.laufEnde)).toMatchObject({ phase: "zahlung", position: 6, schritt: 4 });
    expect(zugFrame(seq, seq.zahlungEnde)).toMatchObject({ phase: "feld", position: 6, schritt: 4 });
    expect(zugFrame(seq, seq.dauerMs)).toMatchObject({ phase: "fertig", fortschritt: 1 });
  });

  it("zeichnet viel seltener neu als die Uhr tickt", () => {
    const gemalt = bilder(seq);
    const uhrTakte = Math.floor(seq.dauerMs / (1000 / 60)) + 1;

    // Jedes Bild bringt einen sichtbaren Unterschied: neuer Würfelwert,
    // neuer Schritt, neue Phase oder ein neuer Zählerstand.
    expect(gemalt.length).toBeGreaterThan(10);
    expect(gemalt.length).toBeLessThan(45);
    expect(uhrTakte / gemalt.length).toBeGreaterThan(4);
  });

  it("gibt dem Zählwerk höchstens alle ZUG_TAKT_MS ein neues Bild", () => {
    const gemalt = bilder(seq);
    const zahlung = gemalt.filter((stand) => stand.frame.phase === "zahlung");

    expect(zahlung.length).toBeGreaterThan(3);
    for (let index = 1; index < zahlung.length; index += 1) {
      expect(zahlung[index].ms - zahlung[index - 1].ms).toBeGreaterThanOrEqual(ZUG_TAKT_MS);
    }
  });

  it("malt kein neues Bild, wenn sich nichts Sichtbares ändert", () => {
    const a: ZugTaktStand = { seqKey: seq.key, frame: zugFrame(seq, 500), ms: 500 };
    const b: ZugTaktStand = { seqKey: seq.key, frame: zugFrame(seq, 520), ms: 520 };
    expect(a.frame.phase).toBe("wurf");
    expect(b.frame.die).toBe(a.frame.die);
    expect(zugTaktNoetig(a, b)).toBe(false);
    expect(zugTaktNoetig(a, { ...b, seqKey: "anderer-zug" })).toBe(true);
  });

  it("zählt den Talerstand über die Zahlung auf den Serverstand hoch", () => {
    expect(zaehlwert(4, 6, 0)).toBe(4);
    expect(zaehlwert(4, 6, 0.5)).toBe(7);
    expect(zaehlwert(4, 6, 1)).toBe(10);
    expect(zahlungsAnteil(seq, seq.laufEnde)).toBe(0);
    expect(zahlungsAnteil(seq, seq.zahlungEnde)).toBe(1);
  });
});

describe("Klang und Zug-Sequenz rechnen unverändert", () => {
  const seq = vierFelder();

  it("hält die festen Zeiten der Sequenz", () => {
    expect(ZUG_WURF_MS).toBe(800);
    expect(ZUG_SCHRITT_MS).toBe(180);
    expect(ZUG_ZAHLUNG_MS).toBe(500);
    expect(ZUG_FELD_MS).toBe(900);
    expect(ZUG_MIN_MS).toBe(2000);
    expect(ZUG_MAX_MS).toBe(3000);
    expect(seq.dauerMs).toBe(2920);
    expect(seq.key).toBe("p:ada:4:2:3.4.5.6");
  });

  it("legt die Klänge auf dieselben Millisekunden", () => {
    const feld: FeldKlang = { kind: "schluessel", coinDelta: 3, keyDelta: 1, cardTitle: null };
    const plan = klangPlan({ seq, feld });

    expect(plan.map((eintrag) => [eintrag.art, eintrag.bei])).toEqual([
      ["wurf", 0],
      ["schritt", 800],
      ["schritt", 980],
      ["schritt", 1160],
      ["schritt", 1340],
      ["taler", 1520],
      ["taler", 1610],
      ["schluessel", 1640],
      ["taler", 1700],
    ]);
    expect(klangZaehlung(plan)).toMatchObject({ wurf: 1, schritt: 4, taler: 3, schluessel: 1 });
  });

  it("setzt Karte und Schlüssel wie zuvor hinter den Lauf", () => {
    const feld: FeldKlang = { kind: "event", coinDelta: 2, keyDelta: 1, cardTitle: "Markt" };
    const plan = klangPlan({ seq, feld });

    expect(plan.filter((eintrag) => eintrag.art === "karte")).toEqual([
      { art: "karte", bei: seq.laufEnde + 120, stufe: 0 },
    ]);
    expect(plan.filter((eintrag) => eintrag.art === "schluessel")).toEqual([
      { art: "schluessel", bei: seq.laufEnde + 260, stufe: 1 },
    ]);
    expect(plan.filter((eintrag) => eintrag.art === "taler")).toHaveLength(2);
  });
});
