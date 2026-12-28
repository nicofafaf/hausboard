import { describe, expect, it } from "vitest";
import {
  AUFTRAEGE,
  AUFTRAG_IDS,
  auftragErfuellt,
  erfuelltAlle,
  erzeugeCode,
  erzeugeHinweise,
  istEindeutigLoesbar,
  regelErfuellt,
  textKurzPruefung,
  zaehleLoesungen,
  zieheAuftraege,
  type AuftragFakten,
} from "./hinweise";
import type { HinweisRegel, NullstundeSchwierigkeit } from "./types";
import { saboteurAnzahl } from "./types";

function rngAus(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("Hinweis-Regeln und Solver", () => {
  it("prüft jede Regelart richtig", () => {
    const code = [3, 7, 1, 9];
    const regeln: HinweisRegel[] = [
      { art: "EXAKT", pos: 1, wert: 7 },
      { art: "PARITAET", pos: 0, gerade: false },
      { art: "VERGLEICH", a: 0, b: 1, groesser: false },
      { art: "SUMME", positionen: [0, 1], summe: 10 },
      { art: "DIFFERENZ", a: 2, b: 3, diff: 8 },
      { art: "AUSSCHLUSS", pos: 2, werte: [0, 5] },
      { art: "REIHENFOLGE", ketten: [2, 0, 1], aufsteigend: true },
      { art: "REIHENFOLGE", ketten: [3, 1, 0], aufsteigend: false },
    ];
    for (const regel of regeln) expect(regelErfuellt(regel, code)).toBe(true);
    expect(regelErfuellt({ art: "EXAKT", pos: 1, wert: 8 }, code)).toBe(false);
    expect(regelErfuellt({ art: "PARITAET", pos: 0, gerade: true }, code)).toBe(false);
    expect(regelErfuellt({ art: "VERGLEICH", a: 0, b: 1, groesser: true }, code)).toBe(false);
    expect(regelErfuellt({ art: "SUMME", positionen: [0, 1], summe: 11 }, code)).toBe(false);
    expect(regelErfuellt({ art: "DIFFERENZ", a: 2, b: 3, diff: 7 }, code)).toBe(false);
    expect(regelErfuellt({ art: "AUSSCHLUSS", pos: 2, werte: [1, 5] }, code)).toBe(false);
    expect(regelErfuellt({ art: "REIHENFOLGE", ketten: [0, 2, 3], aufsteigend: true }, code)).toBe(false);
    expect(erfuelltAlle(regeln, code)).toBe(true);
  });

  it("zählt Lösungen mit Backtracking und bricht bei der Grenze ab", () => {
    // Nur „Zylinder 1 ist 4“ → 10 Lösungen für zwei Stellen.
    const eine = zaehleLoesungen([{ art: "EXAKT", pos: 0, wert: 4 }], 2, 20);
    expect(eine.anzahl).toBe(10);
    const zwei = zaehleLoesungen(
      [
        { art: "EXAKT", pos: 0, wert: 4 },
        { art: "PARITAET", pos: 1, gerade: true },
      ],
      2,
      20,
    );
    expect(zwei.anzahl).toBe(5);
    const eindeutig = zaehleLoesungen(
      [
        { art: "EXAKT", pos: 0, wert: 4 },
        { art: "EXAKT", pos: 1, wert: 8 },
        { art: "VERGLEICH", a: 0, b: 1, groesser: false },
      ],
      2,
    );
    expect(eindeutig.anzahl).toBe(1);
    expect(eindeutig.loesung).toEqual([4, 8]);
  });

  it("erzeugt Codes ohne doppelte Ziffern", () => {
    const rng = rngAus(11);
    for (let i = 0; i < 200; i += 1) {
      const code = erzeugeCode(i % 2 === 0 ? 4 : 5, rng);
      expect(code).toHaveLength(i % 2 === 0 ? 4 : 5);
      expect(new Set(code).size).toBe(code.length);
      for (const d of code) {
        expect(d).toBeGreaterThanOrEqual(0);
        expect(d).toBeLessThanOrEqual(9);
      }
    }
  });
});

describe("Hinweis-Generator", () => {
  it("gibt jedem Loyalisten mindestens einen Hinweis, Saboteure bekommen keinen", () => {
    const rng = rngAus(3);
    const code = erzeugeCode(4, rng);
    const loyalisten = ["p1", "p2", "p3"];
    const res = erzeugeHinweise({ code, loyalisten, schwierigkeit: "STANDARD", rng });
    expect(res.anzahlLoesungen).toBe(1);
    expect(res.loesung).toEqual(code);
    for (const id of loyalisten) expect(res.verteilung[id].length).toBeGreaterThanOrEqual(1);
    expect(Object.keys(res.verteilung).sort()).toEqual([...loyalisten].sort());
    const texte = res.hinweise.map((h) => h.text);
    expect(new Set(texte).size).toBe(texte.length);
    for (const h of res.hinweise) {
      expect(h.textKurz.length).toBeLessThanOrEqual(46);
      expect(h.text.length).toBeGreaterThan(4);
      expect(regelErfuellt(h.regel, code)).toBe(true);
    }
    expect(istEindeutigLoesbar(res.hinweise, 4, code)).toBe(true);
  });

  it("nimmt in ESKALATION immer eine Reihenfolge-Regel auf", () => {
    const rng = rngAus(5);
    for (let i = 0; i < 40; i += 1) {
      const code = erzeugeCode(5, rng);
      const res = erzeugeHinweise({
        code,
        loyalisten: ["a", "b", "c", "d"],
        schwierigkeit: "ESKALATION",
        rng,
      });
      expect(res.hinweise.some((h) => h.typ === "REIHENFOLGE")).toBe(true);
      expect(res.anzahlLoesungen).toBe(1);
    }
  });

  it("Fuzz: 1000 Partien sind immer exakt lösbar und nie widersprüchlich", () => {
    const rng = rngAus(20261228);
    const schwierigkeiten: NullstundeSchwierigkeit[] = ["STANDARD", "ESKALATION"];
    let geprueft = 0;
    for (let part = 0; part < 1000; part += 1) {
      const spielerzahl = 3 + (part % 6); // 3 bis 8
      const schwierigkeit = schwierigkeiten[part % 2];
      const stellen = schwierigkeit === "ESKALATION" ? 5 : 4;
      const loyalistenAnzahl = spielerzahl - saboteurAnzahl(spielerzahl);
      const loyalisten = Array.from({ length: loyalistenAnzahl }, (_, i) => `p${i}`);
      const code = erzeugeCode(stellen, rng);
      const res = erzeugeHinweise({ code, loyalisten, schwierigkeit, rng });

      // Immer exakt lösbar, der Code ist die einzige Lösung.
      expect(res.anzahlLoesungen).toBe(1);
      expect(res.loesung).toEqual(code);
      const regeln = res.hinweise.map((h) => h.regel);
      expect(erfuelltAlle(regeln, code)).toBe(true);
      expect(zaehleLoesungen(regeln, stellen, 2).anzahl).toBe(1);
      expect(istEindeutigLoesbar(res.hinweise, stellen, code)).toBe(true);

      // Nie widersprüchlich: keine doppelte Regel, keine leeren Texte.
      const schluessel = new Set(regeln.map((r) => JSON.stringify(r)));
      expect(schluessel.size).toBe(regeln.length);
      for (const h of res.hinweise) {
        expect(regelErfuellt(h.regel, code)).toBe(true);
        expect(h.textKurz.trim().length).toBeGreaterThan(3);
        expect(h.textKurz.length).toBeLessThanOrEqual(46);
        expect(textKurzPruefung(h.textKurz)).toBe(true);
      }

      // Jeder Loyalist hat mindestens einen Hinweis, niemand zu viele.
      for (const id of loyalisten) {
        expect(res.verteilung[id].length).toBeGreaterThanOrEqual(1);
      }
      const verteilt = loyalisten.flatMap((id) => res.verteilung[id].map((h) => h.id)).sort((a, b) => a - b);
      expect(verteilt).toEqual(res.hinweise.map((h) => h.id).sort((a, b) => a - b));

      if (schwierigkeit === "ESKALATION") {
        expect(res.hinweise.some((h) => h.typ === "REIHENFOLGE")).toBe(true);
      }
      geprueft += 1;
    }
    expect(geprueft).toBe(1000);
  }, 60_000);
});

describe("Saboteur-Aufträge", () => {
  const basis: AuftragFakten = {
    ausgang: "LOYALISTEN_SIEG",
    grund: "TRESOR_OFFEN",
    sicherungenVerbraucht: 0,
    eigeneFalsch: 0,
    eigeneRichtig: 0,
    eigeneEingaben: 0,
    entlarvt: false,
    gesperrteUnschuldige: 0,
    eigenerLockdownSperrteUnschuldigen: false,
    stimmenGegenAndere: 0,
    letzteFalscheExplodierte: false,
    dauerMs: 100_000,
  };

  it("hat mindestens zehn Aufträge mit kurzen und langen Texten", () => {
    expect(AUFTRAG_IDS.length).toBeGreaterThanOrEqual(10);
    for (const id of AUFTRAG_IDS) {
      const auftrag = AUFTRAEGE[id];
      expect(auftrag.id).toBe(id);
      expect(auftrag.text.length).toBeGreaterThan(10);
      expect(auftrag.textKurz.length).toBeGreaterThan(5);
      expect(auftrag.textKurz.length).toBeLessThanOrEqual(46);
    }
  });

  it("zieht für zwei Saboteure zwei verschiedene Aufträge", () => {
    const rng = rngAus(99);
    for (let i = 0; i < 50; i += 1) {
      const auftraege = zieheAuftraege(2, rng);
      expect(auftraege).toHaveLength(2);
      expect(auftraege[0]).not.toBe(auftraege[1]);
    }
  });

  it("prüft die Aufträge gegen die Rundenfakten", () => {
    expect(auftragErfuellt("BRANDSTIFTER", basis)).toBe(false);
    expect(auftragErfuellt("BRANDSTIFTER", { ...basis, sicherungenVerbraucht: 2 })).toBe(true);
    expect(auftragErfuellt("FALSCHE_HAND", { ...basis, eigeneFalsch: 1 })).toBe(true);
    expect(auftragErfuellt("ZWEITE_HAND", { ...basis, eigeneFalsch: 1 })).toBe(false);
    expect(auftragErfuellt("ZWEITE_HAND", { ...basis, eigeneFalsch: 2 })).toBe(true);
    expect(auftragErfuellt("STILLE_HAND", { ...basis, eigeneRichtig: 1, sicherungenVerbraucht: 1 })).toBe(true);
    expect(auftragErfuellt("STILLE_HAND", { ...basis, eigeneRichtig: 1 })).toBe(false);
    expect(auftragErfuellt("ZAUNPFOSTEN", { ...basis, gesperrteUnschuldige: 1 })).toBe(true);
    expect(auftragErfuellt("KALTES_BLUT", { ...basis, eigenerLockdownSperrteUnschuldigen: true })).toBe(true);
    expect(auftragErfuellt("UNENTDECKT", basis)).toBe(true);
    expect(auftragErfuellt("UNENTDECKT", { ...basis, entlarvt: true })).toBe(false);
    expect(auftragErfuellt("UHRENTOD", { ...basis, grund: "ZEIT_ABGELAUFEN", ausgang: "SABOTEUR_SIEG" })).toBe(true);
    expect(auftragErfuellt("KNALL", { ...basis, grund: "TRESOR_EXPLODIERT", ausgang: "SABOTEUR_SIEG" })).toBe(true);
    expect(auftragErfuellt("SCHWEIGEND", basis)).toBe(true);
    expect(auftragErfuellt("SCHWEIGEND", { ...basis, eigeneEingaben: 1 })).toBe(false);
    expect(auftragErfuellt("ZWEIFEL", { ...basis, stimmenGegenAndere: 2 })).toBe(true);
    expect(auftragErfuellt("LETZTE_HAND", { ...basis, letzteFalscheExplodierte: true })).toBe(true);
    expect(auftragErfuellt("RENNEN", { ...basis, ausgang: "SABOTEUR_SIEG", grund: "KNALL" as never, dauerMs: 89_999 })).toBe(true);
    expect(auftragErfuellt("RENNEN", { ...basis, ausgang: "SABOTEUR_SIEG", dauerMs: 90_000 })).toBe(false);
    expect(auftragErfuellt("SABOTEUR_SIEG", { ...basis, ausgang: "SABOTEUR_SIEG" })).toBe(true);
  });
});
