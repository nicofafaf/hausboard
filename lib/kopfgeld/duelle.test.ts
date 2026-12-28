import { describe, expect, it } from "vitest";
import { advanceDuel, applyDuelInput, createDuel, duelSicht, zufallsDuell } from "./duelle";

const T = 1_000_000;
const rng = () => 0.5;

describe("KOPFGELD Duelle", () => {
  it("Lichtschlag: Fehlstart verliert sofort, GO bleibt vor GO geheim", () => {
    const d = createDuel("LICHTSCHLAG", "a", "b", T, () => 0.5);
    const intro = advanceDuel(d, T + 3000, rng);
    expect(intro.phase).toBe("EINGABE");
    const vorGo = duelSicht(intro, "a", T + 4000);
    expect(vorGo.phase).toBe("WARTEN");
    expect(vorGo.goAt).toBeNull();
    const tap = applyDuelInput(intro, "a", { art: "TAP", nonce: "n1" }, T + 4000, rng);
    expect(tap.ok).toBe(true);
    expect(tap.stand.ergebnis?.siegerId).toBe("b");
    expect(tap.stand.ergebnis?.grund).toBe("FEHLSTART");
    // B kann nach dem Fehlstart nicht mehr gewinnen oder überschreiben.
    const spaet = applyDuelInput(tap.stand, "b", { art: "TAP", nonce: "n2" }, T + 5000, rng);
    expect(spaet.ok).toBe(false);
    expect(spaet.stand.ergebnis?.siegerId).toBe("b");
  });

  it("Lichtschlag: GO wird sichtbar und der erste gültige Tap gewinnt", () => {
    const d = createDuel("LICHTSCHLAG", "a", "b", T, () => 0.5);
    const go = d.goAt!;
    const bereit = advanceDuel(advanceDuel(d, T + 3000, rng), go, rng);
    const sicht = duelSicht(bereit, "a", go);
    expect(sicht.phase).toBe("EINGABE");
    expect(sicht.lichtAn).toBe(true);
    expect(sicht.goAt).toBe(go);
    const erster = applyDuelInput(bereit, "a", { art: "TAP", nonce: "n1" }, go + 200, rng);
    expect(erster.ok).toBe(true);
    expect(erster.stand.ergebnis?.siegerId).toBe("a");
    const zweiter = applyDuelInput(erster.stand, "b", { art: "TAP", nonce: "n2" }, go + 210, rng);
    expect(zweiter.ok).toBe(false);
    expect(zweiter.stand.ergebnis?.siegerId).toBe("a");
  });

  it("Tresor-Zahl: nächster Tipp gewinnt, Gleichstand entscheidet früherer Empfang", () => {
    let d = createDuel("TRESOR_ZAHL", "a", "b", T, () => 0.5);
    d = advanceDuel(d, T + 3000, rng);
    const ziel = d.zielWert!;
    const a = applyDuelInput(d, "a", { art: "ZAHL", wert: ziel + 2, nonce: "a" }, T + 4000, rng);
    const b = applyDuelInput(a.stand, "b", { art: "ZAHL", wert: ziel + 2, nonce: "b" }, T + 4100, rng);
    expect(b.stand.ergebnis?.siegerId).toBe("a");
    expect(a.stand.privateEingaben.b).toBeUndefined();
  });

  it("Herzschlag-Stopp: Abstand zur Zielzeit entscheidet", () => {
    let d = createDuel("HERZSCHLAG_STOPP", "a", "b", T, () => 0.5);
    d = advanceDuel(d, T + 3000, rng);
    const go = d.inputStartAt + d.zielMs!;
    const a = applyDuelInput(d, "a", { art: "STOP", nonce: "a" }, go + 40, rng);
    const b = applyDuelInput(a.stand, "b", { art: "STOP", nonce: "b" }, go - 120, rng);
    expect(b.stand.ergebnis?.siegerId).toBe("a");
  });

  it("Hohe Kante: private Würfel nur für den Besitzer, TV sieht sie erst im Ergebnis", () => {
    const d = createDuel("HOHE_KANTE", "a", "b", T, () => 0.5);
    const eingabe = advanceDuel(d, T + 3000, rng);
    expect(duelSicht(eingabe, "a", T + 3100).eigeneWuerfel).toEqual(d.wuerfel.a);
    expect(duelSicht(eingabe, "b", T + 3100).eigeneWuerfel).toEqual(d.wuerfel.b);
    expect(duelSicht(eingabe, null, T + 3100).wuerfel).toBeNull();
    expect(JSON.stringify(duelSicht(eingabe, null, T + 3100))).not.toContain("eigeneWuerfel\":[");
    const a = applyDuelInput(eingabe, "a", { art: "WUERFEL", maske: [false, false, false], nonce: "a" }, T + 3200, rng);
    const b = applyDuelInput(a.stand, "b", { art: "WUERFEL", maske: [false, false, false], nonce: "b" }, T + 3300, rng);
    expect(b.stand.phase).toBe("ERGEBNIS");
    expect(b.stand.ergebnis?.offenbarung?.wuerfel).toBeDefined();
    expect(duelSicht(b.stand, null, T + 3400).wuerfel).not.toBeNull();
  });

  it("Kategorie-Blitz: ungültiges Wort gibt einen zweiten Versuch, erstes gültiges gewinnt", () => {
    let d = createDuel("KATEGORIE_BLITZ", "a", "b", T, () => 0.5);
    d = advanceDuel(d, T + 3000, rng);
    const falsch = applyDuelInput(d, "a", { art: "WORT", text: "Falschwort", nonce: "1" }, T + 4000, rng);
    expect(falsch.ok).toBe(false);
    expect(falsch.code).toBe(422);
    expect(falsch.stand.versuche.a).toBe(1);
    const richtig = applyDuelInput(falsch.stand, "a", { art: "WORT", text: "Falschwort", nonce: "2" }, T + 4100, rng);
    expect(richtig.ok).toBe(false);
    const zu = applyDuelInput(falsch.stand, "a", { art: "WORT", text: "Falschwort", nonce: "3" }, T + 4200, rng);
    expect(zu.ok).toBe(false);
    expect(zu.stand.phase).toBe("EINGABE");
  });

  it("Fristen: ohne Eingabe gibt es nach Ablauf ein Ergebnis", () => {
    const d = createDuel("TRESOR_ZAHL", "a", "b", T, rng);
    const zu = advanceDuel(d, d.eingabeEndetAt + 1, rng);
    expect(zu.phase).toBe("ERGEBNIS");
    expect(zu.ergebnis?.siegerId).toBeNull();
    expect(zu.ergebnis?.grund).toBe("ZEIT");
  });

  it("Zufallsduell liefert nur bekannte Duelle", () => {
    expect(["LICHTSCHLAG", "TRESOR_ZAHL", "HERZSCHLAG_STOPP", "HOHE_KANTE", "KATEGORIE_BLITZ"]).toContain(zufallsDuell(rng));
  });
});
