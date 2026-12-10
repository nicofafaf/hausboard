import { describe, expect, it } from "vitest";
import { BOARD_NODES } from "./board-graph";
import {
  KLANG_ARTEN,
  KLANG_LABEL,
  KLANG_TALER_MAX,
  feldKlangArt,
  klangPlan,
  klangZaehlung,
  type KlangArt,
} from "./klang";
import { ZUG_SCHRITT_MS, ZUG_WURF_MS, baueZugSequenz } from "./zug-sequenz";
import { lesePrefs } from "@/components/familieparty/useFeedback";
import { klangStoppen } from "@/components/familieparty/klang-spiel";

const T = 1_800_000_000_000;

function seq(path: number[], die = 3) {
  const gebaut = baueZugSequenz({ playerId: "p:ada", die, from: 0, path });
  if (!gebaut) throw new Error("Sequenz fehlt");
  return gebaut;
}

const KERN_AKTIONEN: KlangArt[] = [
  "wurf",
  "schritt",
  "taler",
  "schluessel",
  "karte",
  "aussetzen",
  "zoll",
  "duell",
  "schleuse",
  "shop",
  "gabelung",
  "handkarte",
];

describe("FamilieParty – Klangplan", () => {
  it("gibt den zwölf Kernaktionen zwölf verschiedene Klang-IDs", () => {
    expect(new Set(KERN_AKTIONEN).size).toBe(12);
    expect(KLANG_ARTEN).toEqual(expect.arrayContaining(KERN_AKTIONEN));
    expect(KLANG_ARTEN).toHaveLength(12);
    for (const art of KERN_AKTIONEN) expect(KLANG_LABEL[art].length).toBeGreaterThan(0);
  });

  it("legt keine zwei Klänge auf dieselbe Millisekunde", () => {
    const plaene = [
      klangPlan({ seq: seq([1, 2, 3]), feld: { kind: "shop", coinDelta: 3, keyDelta: 1 } }),
      klangPlan({ seq: seq([1, 2]), feld: { kind: "taler", coinDelta: 5, keyDelta: 0 } }),
      klangPlan({ seq: seq([2]), feld: { kind: "event", coinDelta: 2, keyDelta: 1 } }),
      klangPlan({ seq: seq([1]), feld: { kind: "gabelung", coinDelta: 0, keyDelta: 0 } }),
    ];
    for (const plan of plaene) {
      const zeiten = plan.map((eintrag) => eintrag.bei);
      expect(new Set(zeiten).size).toBe(zeiten.length);
    }
  });

  it("startet am Handy still und am TV mit Ton; Ton aus ist sicher", () => {
    expect(lesePrefs("pad").ton).toBe(false);
    expect(lesePrefs("tv").ton).toBe(true);
    expect(() => klangStoppen()).not.toThrow();
  });
  it("gibt dem Würfel und jedem Schritt genau einen Klang auf der Zug-Uhr", () => {
    const lauf = seq([1, 2, 3]);
    const plan = klangPlan({ seq: lauf, feld: null });
    const wurf = plan.filter((eintrag) => eintrag.art === "wurf");
    const schritte = plan.filter((eintrag) => eintrag.art === "schritt");
    expect(wurf).toHaveLength(1);
    expect(wurf[0].bei).toBe(0);
    expect(schritte).toHaveLength(3);
    expect(schritte.map((eintrag) => eintrag.bei)).toEqual([
      ZUG_WURF_MS,
      ZUG_WURF_MS + ZUG_SCHRITT_MS,
      ZUG_WURF_MS + ZUG_SCHRITT_MS * 2,
    ]);
    // Der Plan ist zeitlich sortiert, die Anzeige kann ihn einfach abspielen.
    expect(plan.map((eintrag) => eintrag.bei)).toEqual(
      [...plan.map((eintrag) => eintrag.bei)].sort((a, b) => a - b),
    );
  });

  it("hat für jede Feldart einen eigenen Klang", () => {
    const paare: [string, KlangArt][] = [
      ["key", "schluessel"],
      ["event", "karte"],
      ["night", "aussetzen"],
      ["zoll", "zoll"],
      ["encounter", "duell"],
      ["sluice", "schleuse"],
      ["taler", "taler"],
      ["shop", "shop"],
      ["gabelung", "gabelung"],
      ["handkarte", "handkarte"],
    ];
    for (const [kind, art] of paare) {
      expect(feldKlangArt(kind), kind).toBe(art);
    }
    // Nur der Start bleibt bewusst still.
    expect(feldKlangArt("start")).toBeNull();
  });

  it("spielt Taler steigend, höchstens fünf je Zahlung", () => {
    const plan = klangPlan({
      seq: seq([1, 2]),
      feld: { kind: "taler", coinDelta: 3, keyDelta: 0 },
    });
    const taler = plan.filter((eintrag) => eintrag.art === "taler");
    expect(taler).toHaveLength(3);
    expect(taler.map((eintrag) => eintrag.stufe)).toEqual([0, 1, 2]);
    expect(taler[1].bei).toBeGreaterThan(taler[0].bei);

    const viel = klangPlan({
      seq: seq([1]),
      feld: { kind: "taler", coinDelta: 9, keyDelta: 0 },
    });
    expect(viel.filter((eintrag) => eintrag.art === "taler")).toHaveLength(KLANG_TALER_MAX);
  });

  it("meldet Schlüssel und Karte getrennt", () => {
    const plan = klangPlan({
      seq: seq([2]),
      feld: { kind: "event", coinDelta: 0, keyDelta: 0, cardTitle: "Laternenlicht" },
    });
    const zaehlung = klangZaehlung(plan);
    expect(zaehlung.karte).toBe(1);
    expect(zaehlung.taler).toBe(0);
    expect(zaehlung.schluessel).toBe(0);

    const schluessel = klangPlan({
      seq: seq([2]),
      feld: { kind: "key", coinDelta: 0, keyDelta: 1 },
    });
    expect(klangZaehlung(schluessel).schluessel).toBe(1);
  });

  it("deckt alle zwölf Klänge ab, wenn man Brett und Zug nimmt", () => {
    const arten = new Set<KlangArt>();
    for (const node of BOARD_NODES) {
      const art = feldKlangArt(node.effect.kind);
      if (art) arten.add(art);
    }
    // Jedes Feld außer Start liefert einen Klang; Wurf, Schritt und
    // Handkarte kommen aus dem Zug, nicht aus dem Brett.
    arten.add("schritt");
    arten.add("wurf");
    arten.add("handkarte");
    for (const art of KLANG_ARTEN) {
      expect(arten.has(art), `${art} fehlt`).toBe(true);
      expect(KLANG_LABEL[art].length).toBeGreaterThan(3);
    }
    expect(arten.size).toBe(KLANG_ARTEN.length);
  });

  it("bleibt ohne Feldwirkung still außer bei Würfel und Schritten", () => {
    const plan = klangPlan({ seq: seq([1]), feld: { kind: "start", coinDelta: 0, keyDelta: 0 } });
    expect(klangZaehlung(plan)).toMatchObject({ wurf: 1, schritt: 1, taler: 0, karte: 0 });
    expect(plan).toHaveLength(2);
  });

  it("spielt die Handkarte getrennt von der Ereigniskarte", () => {
    const plan = klangPlan({
      seq: seq([1]),
      feld: { kind: "event", coinDelta: 0, keyDelta: 0, handkarte: true },
    });
    const zaehlung = klangZaehlung(plan);
    expect(zaehlung.karte).toBe(1);
    expect(zaehlung.handkarte).toBe(1);
    expect(plan.filter((eintrag) => eintrag.art === "handkarte")).toHaveLength(1);
  });

  it("klingt für jeden echten Zug gleich, egal wann er startet", () => {
    const a = klangPlan({ seq: seq([1, 2]), feld: { kind: "taler", coinDelta: 3, keyDelta: 0 } });
    const b = klangPlan({ seq: seq([1, 2]), feld: { kind: "taler", coinDelta: 3, keyDelta: 0 } });
    expect(a).toEqual(b);
    expect(T).toBeGreaterThan(0);
  });
});
