import { describe, expect, it } from "vitest";
import { createDuel } from "./duelle";
import {
  addPlayer,
  advance,
  applyAction,
  createRoom,
  getClientView,
  kopfgeldWert,
  pruefeKopfgeld,
  setSettings,
  startGame,
} from "./engine";
import {
  KOPFGELD_INTERVENTION_MS,
  KOPFGELD_ROLL_PROMPT_MS,
  KOPFGELD_SUMMARY_MS,
  type KopfgeldAkteur,
  type KopfgeldRaum,
  type SabotageKarte,
} from "./types";

const T = 1_000_000;

function rngMit(...werte: number[]): () => number {
  let i = 0;
  return () => werte[Math.min(i++, werte.length - 1)] ?? 0.5;
}

function hand(raum: KopfgeldRaum, id: string, karten: SabotageKarte[]): void {
  raum.spieler.find((s) => s.id === id)!.hand = [...karten];
}

function starte(anzahl = 2, edition: "standard" | "trink" = "standard", jetzt = T): KopfgeldRaum {
  const raum = createRoom("1234", "tv:offen", jetzt);
  for (let i = 0; i < anzahl; i += 1) addPlayer(raum, { id: `p${i + 1}`, name: `Spieler ${i + 1}`, istGast: false }, jetzt);
  setSettings(raum, { length: "standard", edition }, jetzt);
  const res = startGame(raum, jetzt, rngMit(0.9, 0.8, 0.7, 0.6, 0.5, 0.4));
  expect(res.ok).toBe(true);
  return advance(raum, jetzt + 250, rngMit(0.5));
}

function oeffneFenster(raum: KopfgeldRaum, jetzt = T): void {
  if (!raum.zug) throw new Error("Zug fehlt");
  raum.phase = "INTERVENTION_WINDOW";
  raum.zug.startAt = jetzt;
  raum.zug.fenster = {
    offen: true,
    endetAt: jetzt + KOPFGELD_INTERVENTION_MS,
    restMs: KOPFGELD_INTERVENTION_MS,
    angebote: 0,
    gespielte: {},
    konter: null,
  };
  raum.zug.wurf = null;
  raum.phaseEndetAt = jetzt + KOPFGELD_INTERVENTION_MS;
}

const tv: KopfgeldAkteur = { art: "tv", tvId: "tv:offen" };
const als = (id: string): KopfgeldAkteur => ({ art: "hand", spielerId: id });

describe("KOPFGELD Engine – Start, Zug und Felder", () => {
  it("Start: 2 Chips, 0 Karten, Feld 1, kein Kopfgeld, Sitzreihenfolge", () => {
    const raum = starte(3);
    expect(raum.status).toBe("RUNNING");
    expect(raum.spieler.map((s) => [s.sitz, s.feld, s.chips, s.hand.length])).toEqual([
      [0, 1, 2, 0],
      [1, 1, 2, 0],
      [2, 1, 2, 0],
    ]);
    expect(new Set(raum.spieler.map((s) => s.missionId)).size).toBe(3);
    expect(raum.kopfgeld.traegerId).toBeNull();
    expect(raum.phase).toBe("ROLL_AND_MOVE");
  });

  it("Wurf, 360-ms-Feldschritt, Tresor +1 Chip, Rundenwechsel", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    p1.feld = 1;
    const res = applyAction(raum, als("p1"), { type: "ROLL", actionId: "w1" }, T + 300, rngMit(0.1));
    expect(res.ok).toBe(true);
    const wurf = res.raum.zug!.wurf!;
    expect(wurf.wert).toBe(1);
    expect(wurf.ankunftAt).toBe(T + 300 + 500 + 360);
    const gelandet = advance(res.raum, wurf.ankunftAt, rngMit(0.5));
    expect(gelandet.spieler[0]!.feld).toBe(2);
    expect(gelandet.phase).toBe("FIELD_RESOLVE");
    const tresor = advance(gelandet, gelandet.zug!.aufloesung!.endetAt, rngMit(0.5));
    expect(tresor.spieler[0]!.chips).toBe(3);
    expect(tresor.phase).toBe("ROUND_SUMMARY");
    const weiter = advance(tresor, tresor.phaseEndetAt, rngMit(0.5));
    expect(weiter.aktiverIndex).toBe(1);
    expect(weiter.phase).toBe("TURN_START");
    expect(weiter.spieler[0]!.chips).toBe(3);
  });

  it("Abgelaufene Würfelzeit: der Server würfelt selbst weiter", () => {
    const raum = starte(2);
    const ende = raum.phaseEndetAt;
    const spaet = ende + 2000;
    const auto = advance(raum, spaet, rngMit(0.4));
    expect(auto.zug?.wurf?.wert).toBe(3);
    expect(auto.phase).toBe("ROLL_AND_MOVE");
    expect(auto.zug?.wurf?.von).toBe(1);
    expect(auto.zug?.wurf?.ziel).toBe(4);
    expect(auto.zug?.wurf?.ankunftAt).toBe(spaet + 500 + 3 * 360);
  });

  it("Doppelte actionId würfelt nicht zweimal", () => {
    const raum = starte(2);
    const eins = applyAction(raum, als("p1"), { type: "ROLL", actionId: "same" }, T + 300, rngMit(0.9));
    const zwei = applyAction(eins.raum, als("p1"), { type: "ROLL", actionId: "same" }, T + 301, rngMit(0.0));
    expect(zwei.ok).toBe(true);
    expect(zwei.raum.zug!.wurf!.wert).toBe(eins.raum.zug!.wurf!.wert);
  });

  it("Fessel senkt den nächsten Wurf, blind verbirgt den Wert im Ereignis", () => {
    const raum = starte(2);
    const p = raum.spieler[0]!;
    p.fessel = 2;
    p.blind = true;
    const res = applyAction(raum, als("p1"), { type: "ROLL" }, T + 300, rngMit(0.9)); // 6
    expect(res.raum.zug!.wurf!.wert).toBe(6);
    expect(res.raum.zug!.wurf!.effektiv).toBe(4);
    expect(res.raum.zug!.wurf!.blind).toBe(true);
    expect(res.raum.spieler[0]!.fessel).toBe(0);
    expect(res.raum.spieler[0]!.blind).toBe(false);
  });

  it("Ziel erreicht startet nach 1200 ms das Finale", () => {
    const raum = starte(2);
    raum.spieler[0]!.feld = 35;
    raum.spieler[1]!.feld = 20;
    const roll = applyAction(raum, als("p1"), { type: "ROLL" }, T + 300, rngMit(0.99));
    expect(roll.raum.zug!.wurf!.ziel).toBe(36);
    const ziel = advance(roll.raum, roll.raum.zug!.wurf!.ankunftAt, rngMit(0.5));
    expect(ziel.phase).toBe("FIELD_RESOLVE");
    expect(ziel.zug!.aufloesung!.typ).toBe("ZIEL");
    expect(ziel.status).toBe("RUNNING");
    const finale = advance(ziel, ziel.phaseEndetAt, rngMit(0.5));
    expect(finale.status).toBe("FINAL");
    expect(finale.phase).toBe("FINAL_REVEAL");
    expect(finale.finale?.podium[0]).toBe("p1");
    expect(finale.finale?.ausgeloestDurch).toBe("ZIEL");
  });
});

describe("KOPFGELD Engine – Kopfgeld", () => {
  it("Basis 2, +1 je überlebter Runde, Maximum 4, Schild nach drei Runden", () => {
    const raum = starte(2);
    raum.spieler[0]!.feld = 8;
    raum.spieler[1]!.feld = 3;
    pruefeKopfgeld(raum, T, false);
    expect(raum.kopfgeld).toEqual({ traegerId: "p1", ueberlebteRunden: 0, schild: false });
    expect(kopfgeldWert(raum)).toBe(2);
    pruefeKopfgeld(raum, T, true);
    expect(kopfgeldWert(raum)).toBe(3);
    pruefeKopfgeld(raum, T, true);
    expect(kopfgeldWert(raum)).toBe(4);
    expect(raum.kopfgeld.schild).toBe(false);
    pruefeKopfgeld(raum, T, true);
    expect(raum.kopfgeld.ueberlebteRunden).toBe(3);
    expect(raum.kopfgeld.schild).toBe(true);
    expect(kopfgeldWert(raum)).toBe(4);
  });

  it("Gleichstand lässt das Kopfgeld ruhen, neuer Alleinführer startet bei 2", () => {
    const raum = starte(3);
    raum.spieler[0]!.feld = 10;
    raum.spieler[1]!.feld = 8;
    raum.spieler[2]!.feld = 4;
    pruefeKopfgeld(raum, T, false);
    raum.kopfgeld.ueberlebteRunden = 2;
    raum.kopfgeld.schild = true;
    raum.spieler[1]!.feld = 10;
    pruefeKopfgeld(raum, T, false);
    expect(raum.kopfgeld).toEqual({ traegerId: null, ueberlebteRunden: 0, schild: false });
    expect(allein(raum)).toBeNull();
    raum.spieler[1]!.chips = 7;
    pruefeKopfgeld(raum, T, false);
    expect(raum.kopfgeld.traegerId).toBe("p2");
    expect(kopfgeldWert(raum)).toBe(2);
  });

  it("Arena-Sieg zahlt Kopfgeld aus und beendet den Lauf des Trägers", () => {
    const raum = starte(2);
    raum.spieler[0]!.feld = 10;
    raum.spieler[1]!.feld = 7;
    raum.kopfgeld = { traegerId: "p1", ueberlebteRunden: 1, schild: false };
    raum.duell = createDuel("TRESOR_ZAHL", "p2", "p1", T, rngMit(0.2));
    raum.phase = "MINIGAME_ACTIVE";
    raum.aktiverIndex = 1; // p2 ist Angreifer
    raum.zug = {
      spielerId: "p2",
      startAt: T,
      fenster: { offen: false, endetAt: 0, restMs: 0, angebiete: 0, gespielte: {}, konter: null } as never,
      wurf: null,
      aufloesung: null,
    };
    raum.duell.startAt = T;
    raum.duell.inputStartAt = T + 3000;
    raum.duell.eingabeEndetAt = T + 17000;
    raum.duell.ergebnisAb = T + 19500;
    raum.phaseEndetAt = T + 3000;
    const eingabe = advance(raum, T + 3000, rngMit(0.5));
    const ziel = eingabe.duell!.zielWert!;
    const a = applyAction(eingabe, als("p2"), { type: "DUEL_INPUT", art: "ZAHL", wert: ziel + 1, nonce: "a" }, T + 3100, rngMit(0.5));
    const b = applyAction(a.raum, als("p1"), { type: "DUEL_INPUT", art: "ZAHL", wert: ziel + 2, nonce: "b" }, T + 3200, rngMit(0.5));
    expect(b.ok).toBe(true);
    const ende = advance(b.raum, b.raum.duell!.ergebnisAb + 1, rngMit(0.5));
    // p2: +2 Duellsieg +3 Kopfgeld = 12; p1: -2 Felder = 8
    expect(ende.spieler[1]!.feld).toBe(12);
    expect(ende.spieler[0]!.feld).toBe(8);
    expect(ende.spieler[1]!.missionFortschritt.arenaSiege).toBe(1);
    expect(ende.spieler[1]!.missionFortschritt.kopfgeldAusgezahlt).toBe(3);
  });
});

function allein(raum: KopfgeldRaum): string | null {
  return raum.kopfgeld.traegerId;
}

describe("KOPFGELD Engine – Sabotage und Schutz", () => {
  it("SCHILD blockiert ZOLL vollständig und wird verbraucht", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    const p2 = raum.spieler[1]!;
    p1.feld = 10;
    p2.feld = 12;
    p1.chips = 4;
    hand(raum, "p2", ["ZOLL"]);
    hand(raum, "p1", ["SCHILD"]);
    oeffneFenster(raum);
    const angebot = applyAction(raum, als("p2"), { type: "PLAY_CARD", karte: "ZOLL", zielId: "p1" }, T + 100, rngMit(0.5));
    expect(angebot.ok).toBe(true);
    expect(angebot.raum.phase).toBe("INTERVENTION_WINDOW");
    expect(angebot.raum.zug!.fenster.konter).not.toBeNull();
    expect(angebot.raum.zug!.fenster.konter!.endetAt).toBe(T + 100 + 3000);
    expect(angebot.raum.zug!.fenster.endetAt).toBe(T + 4000);
    const konter = applyAction(angebot.raum, als("p1"), { type: "COUNTER", karte: "SCHILD" }, T + 500, rngMit(0.5));
    expect(konter.ok).toBe(true);
    expect(konter.raum.spieler[0]!.chips).toBe(4);
    expect(konter.raum.spieler[0]!.hand).toEqual([]);
    expect(konter.raum.spieler[1]!.hand).toEqual([]);
    expect(konter.raum.zug!.fenster.konter).toBeNull();
    expect(konter.raum.zug!.fenster.endetAt).toBe(T + 500 + 3900);
    expect(konter.raum.spieler[1]!.hand).toEqual([]);
  });

  it("SPIEGEL wirft DOPPELDRUCK auf den Absender zurück", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    const p2 = raum.spieler[1]!;
    p1.feld = 10;
    p2.feld = 12;
    hand(raum, "p1", ["SPIEGEL"]);
    hand(raum, "p2", ["DOPPELDRUCK"]);
    oeffneFenster(raum);
    const angebot = applyAction(raum, als("p2"), { type: "PLAY_CARD", karte: "DOPPELDRUCK", zielId: "p1" }, T + 100, rngMit(0.5));
    const konter = applyAction(angebot.raum, als("p1"), { type: "COUNTER", karte: "SPIEGEL" }, T + 300, rngMit(0.5));
    expect(konter.ok).toBe(true);
    expect(konter.raum.spieler[0]!.feld).toBe(10);
    expect(konter.raum.spieler[1]!.feld).toBe(10);
    expect(konter.raum.spieler[0]!.missionFortschritt.sabotageTreffer).toBe(1);
  });

  it("TAUSCH erst ab Feld 6, nur nach vorn, Ziel fällt höchstens 4", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    const p2 = raum.spieler[1]!;
    p1.feld = 5;
    p2.feld = 12;
    hand(raum, "p1", ["TAUSCH"]);
    oeffneFenster(raum);
    const zuFrueh = applyAction(raum, als("p1"), { type: "PLAY_CARD", karte: "TAUSCH", zielId: "p2" }, T + 100, rngMit(0.5));
    expect(zuFrueh.ok).toBe(false);
    expect(zuFrueh.code).toBe(409);
    expect(zuFrueh.raum.spieler[0]!.hand).toEqual(["TAUSCH"]);

    zuFrueh.raum.spieler[0]!.feld = 6;
    const ok = applyAction(zuFrueh.raum, als("p1"), { type: "PLAY_CARD", karte: "TAUSCH", zielId: "p2" }, T + 200, rngMit(0.5));
    expect(ok.ok).toBe(true);
    expect(ok.raum.spieler[0]!.feld).toBe(12);
    expect(ok.raum.spieler[1]!.feld).toBe(8);

    const raum2 = starte(2);
    raum2.spieler[0]!.feld = 9;
    raum2.spieler[1]!.feld = 8;
    hand(raum2, "p1", ["TAUSCH"]);
    oeffneFenster(raum2);
    const rueckwaerts = applyAction(raum2, als("p1"), { type: "PLAY_CARD", karte: "TAUSCH", zielId: "p2" }, T + 100, rngMit(0.5));
    expect(rueckwaerts.ok).toBe(false);
  });

  it("Vier-Felder-Grenze gilt auch für mehrere Karten im selben Zug", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    const p2 = raum.spieler[1]!;
    p1.feld = 15;
    p2.feld = 15;
    raum.schadenDieserZug.p1 = 3;
    hand(raum, "p2", ["DOPPELDRUCK"]);
    oeffneFenster(raum);
    const res = applyAction(raum, als("p2"), { type: "PLAY_CARD", karte: "DOPPELDRUCK", zielId: "p1" }, T + 100, rngMit(0.5));
    expect(res.ok).toBe(true);
    expect(res.raum.spieler[0]!.feld).toBe(14);
    expect(res.raum.schadenDieserZug.p1).toBe(4);
  });

  it("Niemand fällt unter Feld 1", () => {
    const raum = starte(2);
    raum.spieler[0]!.feld = 2;
    raum.spieler[1]!.feld = 5;
    hand(raum, "p2", ["DOPPELDRUCK"]);
    oeffneFenster(raum);
    const res = applyAction(raum, als("p2"), { type: "PLAY_CARD", karte: "DOPPELDRUCK", zielId: "p1" }, T + 100, rngMit(0.5));
    expect(res.raum.spieler[0]!.feld).toBe(1);
  });

  it("ZIELWECHSEL tauscht die Mission und setzt beide Fortschritte auf 0", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    const p2 = raum.spieler[1]!;
    p1.feld = 10;
    p2.feld = 12;
    p1.missionId = "JAEGER";
    p2.missionId = "ZOCKER";
    p1.missionFortschritt.arenaSiege = 2;
    p2.missionFortschritt.bankErfolge = 2;
    hand(raum, "p2", ["ZIELWECHSEL"]);
    oeffneFenster(raum);
    const res = applyAction(raum, als("p2"), { type: "PLAY_CARD", karte: "ZIELWECHSEL", zielId: "p1" }, T + 100, rngMit(0.5));
    expect(res.ok).toBe(true);
    expect(res.raum.spieler[0]!.missionId).toBe("ZOCKER");
    expect(res.raum.spieler[1]!.missionId).toBe("JAEGER");
    expect(res.raum.spieler[0]!.missionFortschritt).toMatchObject({ arenaSiege: 0, bankErfolge: 0 });
    expect(res.raum.spieler[1]!.missionFortschritt).toMatchObject({ arenaSiege: 0, bankErfolge: 0 });
  });

  it("Verrat zieht geheim, volle Hand ersetzt die älteste Karte, TV sieht keine Hand", () => {
    const raum = starte(2);
    hand(raum, "p1", ["ZOLL", "FESSEL"]);
    raum.zug!.spielerId = "p1";
    raum.phase = "FIELD_RESOLVE";
    raum.zug!.aufloesung = { feldIndex: 3, typ: "VERRAT", schritt: "EFFEKT", endetAt: T + 1000 };
    const vorher = raum.revision;
    const res = advance(raum, T + 1000, rngMit(0.0));
    expect(res.spieler[0]!.hand).toHaveLength(2);
    expect(res.revision).toBeGreaterThan(vorher);
    const tvSicht = getClientView(res, null, T + 1000);
    const handSicht = getClientView(res, "p1", T + 1000);
    expect(Object.hasOwn(tvSicht.spieler[0]!, "hand")).toBe(false);
    expect(Object.hasOwn(tvSicht.spieler[0]!, "missionId")).toBe(false);
    expect(handSicht.art === "hand" && handSicht.me.hand).toHaveLength(2);
    expect(JSON.stringify(tvSicht)).not.toContain("SPIEGEL");
  });
});

describe("KOPFGELD Engine – Bank, Trink, Finale", () => {
  function bankBereit(edition: "standard" | "trink"): KopfgeldRaum {
    const raum = starte(2, edition);
    const p1 = raum.spieler[0]!;
    p1.feld = 13;
    p1.chips = 5;
    raum.phase = "FIELD_RESOLVE";
    raum.zug!.aufloesung = { feldIndex: 13, typ: "BANK", schritt: "BANK_WAHL", endetAt: T + 10000 };
    raum.phaseEndetAt = T + 10000;
    return raum;
  }

  it("Bank SICHER: Gewinn +2, Verlust −1 Chip", () => {
    const raum = bankBereit("standard");
    const gewinn = applyAction(raum, als("p1"), { type: "BANK", risiko: "SICHER" }, T + 100, rngMit(0.2));
    expect(gewinn.ok).toBe(true);
    expect(gewinn.raum.spieler[0]!.chips).toBe(7);
    const verlust = applyAction(raum, als("p1"), { type: "BANK", risiko: "SICHER" }, T + 100, rngMit(0.9));
    expect(verlust.raum.spieler[0]!.chips).toBe(4);
  });

  it("Bank HOCH und ALL-IN: Einsatz, Gewinn und fehlende Chips", () => {
    const raum = bankBereit("standard");
    const hoch = applyAction(raum, als("p1"), { type: "BANK", risiko: "HOCH" }, T + 100, rngMit(0.2));
    expect(hoch.raum.spieler[0]!.chips).toBe(9);
    const allIn = applyAction(raum, als("p1"), { type: "BANK", risiko: "ALL_IN" }, T + 100, rngMit(0.9));
    expect(allIn.raum.spieler[0]!.chips).toBe(2);
    const zuWenig = applyAction(hoch.raum, als("p1"), { type: "BANK", risiko: "ALL_IN" }, T + 100, rngMit(0.5));
    expect(zuWenig.ok).toBe(false);
    expect(zuWenig.code).toBe(409);
  });

  it("Bank in Trink: Verlust kostet Schlucke statt Chips", () => {
    const raum = bankBereit("trink");
    const res = applyAction(raum, als("p1"), { type: "BANK", risiko: "HOCH" }, T + 100, rngMit(0.9));
    expect(res.ok).toBe(true);
    expect(res.raum.spieler[0]!.chips).toBe(5);
    expect(res.raum.spieler[0]!.schlucke).toBe(2);
  });

  it("Duelle in Trink: Verlierer trinkt 2 statt Feldverlust, Sieger rückt vor", () => {
    const raum = starte(2, "trink");
    raum.spieler[0]!.feld = 20;
    raum.spieler[1]!.feld = 20;
    raum.aktiverIndex = 1;
    raum.zug = {
      spielerId: "p2",
      startAt: T,
      fenster: { offen: false, endetAt: 0, restMs: 0, angebote: 0, gespielte: {}, konter: null },
      wurf: null,
      aufloesung: null,
    };
    const d = createDuel("TRESOR_ZAHL", "p2", "p1", T, rngMit(0.2));
    raum.duell = d;
    raum.phase = "MINIGAME_ACTIVE";
    raum.phaseEndetAt = d.inputStartAt;
    const eingabe = advance(raum, d.inputStartAt, rngMit(0.5));
    const ziel = eingabe.duell!.zielWert!;
    const a = applyAction(eingabe, als("p2"), { type: "DUEL_INPUT", art: "ZAHL", wert: ziel + 1, nonce: "a" }, d.inputStartAt + 100, rngMit(0.5));
    const b = applyAction(a.raum, als("p1"), { type: "DUEL_INPUT", art: "ZAHL", wert: ziel + 2, nonce: "b" }, d.inputStartAt + 200, rngMit(0.5));
    const ende = advance(b.raum, b.raum.duell!.ergebnisAb + 1, rngMit(0.5));
    expect(ende.spieler[1]!.feld).toBe(22);
    expect(ende.spieler[0]!.feld).toBe(20);
    expect(ende.spieler[0]!.schlucke).toBe(2);
  });

  it("Finale: Missionsbonus +4 kann den Auslöser überholen, TV sieht Missionen erst jetzt", () => {
    const raum = starte(2);
    const p1 = raum.spieler[0]!;
    const p2 = raum.spieler[1]!;
    p1.feld = 36;
    p2.feld = 35;
    p1.missionId = "SCHATTEN";
    p1.missionFortschritt.sabotageGesetzt = 0;
    p2.missionId = "JAEGER";
    p2.missionFortschritt.arenaSiege = 2;
    raum.finaleAusloeserId = "p1";
    raum.finaleDurch = "ZIEL";
    raum.phase = "FIELD_RESOLVE";
    raum.zug!.aufloesung = { feldIndex: 36, typ: "ZIEL", schritt: "EREIGNIS", endetAt: T + 1200 };
    raum.phaseEndetAt = T + 1200;
    const vorher = JSON.stringify(getClientView(raum, null, T));
    expect(vorher).not.toContain("JAEGER");
    const finale = advance(raum, T + 1200, rngMit(0.5));
    expect(finale.status).toBe("FINAL");
    expect(finale.finale!.zeilen.map((z) => [z.spielerId, z.endstand, z.platz])).toEqual([
      ["p2", 39, 1],
      ["p1", 36, 2],
    ]);
    const tv = getClientView(finale, null, T + 1200);
    expect(JSON.stringify(tv)).toContain("JAEGER");
    expect(finale.finale!.podium).toEqual(["p2", "p1"]);
  });

  it("Finale-Gleichstand entscheidet in fester Reihenfolge: Chips, Arena-Siege, weniger Schlucke, niedriger Sitz", () => {
    const baue = () => {
      const raum = starte(3);
      for (const s of raum.spieler) {
        s.feld = 20;
        s.missionId = "DUELLANT";
        s.missionFortschritt.duelle = 0;
      }
      raum.finaleAusloeserId = raum.spieler[0]!.id;
      raum.finaleDurch = "ZIEL";
      raum.phase = "FIELD_RESOLVE";
      raum.zug!.aufloesung = { feldIndex: 36, typ: "ZIEL", schritt: "EREIGNIS", endetAt: T + 1200 };
      raum.phaseEndetAt = T + 1200;
      return raum;
    };
    // 1. Gleicher Endstand: mehr Chips gewinnt.
    let raum = baue();
    raum.spieler[0]!.chips = 2;
    raum.spieler[1]!.chips = 5;
    raum.spieler[2]!.chips = 5;
    raum.spieler[1]!.sitz = 1;
    raum.spieler[2]!.sitz = 2;
    let finale = advance(raum, T + 1200, rngMit(0.5));
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p2")!.platz).toBe(1);
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p3")!.platz).toBe(2);

    // 2. Endstand und Chips gleich: mehr Arena-Siege gewinnt (vor weniger Schlucken).
    raum = baue();
    raum.spieler[1]!.chips = 5;
    raum.spieler[1]!.schlucke = 3;
    raum.spieler[1]!.missionFortschritt.arenaSiege = 2;
    raum.spieler[2]!.chips = 5;
    raum.spieler[2]!.schlucke = 0;
    raum.spieler[2]!.missionFortschritt.arenaSiege = 1;
    finale = advance(raum, T + 1200, rngMit(0.5));
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p2")!.platz).toBe(1);
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p3")!.platz).toBe(2);

    // 3. Alles gleich außer Schlucke: weniger Schlucke gewinnt.
    raum = baue();
    raum.spieler[1]!.chips = 5;
    raum.spieler[1]!.schlucke = 4;
    raum.spieler[2]!.chips = 5;
    raum.spieler[2]!.schlucke = 1;
    finale = advance(raum, T + 1200, rngMit(0.5));
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p3")!.platz).toBe(1);
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p2")!.platz).toBe(2);

    // 4. Alles gleich: niedrigerer Sitz gewinnt.
    raum = baue();
    raum.spieler[1]!.chips = 5;
    raum.spieler[2]!.chips = 5;
    finale = advance(raum, T + 1200, rngMit(0.5));
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p2")!.platz).toBe(1);
    expect(finale.finale!.zeilen.find((z) => z.spielerId === "p3")!.platz).toBe(2);
  });

  it("Nochmal setzt denselben Raum sofort zurück", () => {
    const raum = starte(2);
    raum.spieler[0]!.feld = 36;
    raum.spieler[0]!.missionId = "SCHATTEN";
    raum.finaleAusloeserId = "p1";
    raum.finaleDurch = "ZIEL";
    raum.phase = "FIELD_RESOLVE";
    raum.zug!.aufloesung = { feldIndex: 36, typ: "ZIEL", schritt: "EREIGNIS", endetAt: T + 1200 };
    const final = advance(raum, T + 1200, rngMit(0.5));
    const neu = applyAction(final, tv, { type: "RESTART", actionId: "r1" }, T + 8000, rngMit(0.5));
    expect(neu.ok).toBe(true);
    expect(neu.raum.status).toBe("RUNNING");
    expect(neu.raum.spieler.every((s) => s.feld === 1 && s.chips === 2 && s.schlucke === 0)).toBe(true);
    expect(neu.raum.phase).toBe("TURN_START");
  });
});
