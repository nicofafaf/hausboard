import { describe, expect, it } from "vitest";
import {
  addPlayer,
  advance,
  applyAction,
  createRoom,
  getClientView,
} from "./engine";
import {
  SM_AUCTION_MS,
  SM_AUCTION_ERGEBNIS_MS,
  SM_GEBER_NACHFRIST_MS,
  SM_KOFFER_INSIGHT_MS,
  SM_KOFFER_REVEAL_MS,
  SM_OFFER_DECISION_MS,
  SM_ROUND_END_MS,
  type SmAkteur,
  type SmEdition,
  type SmHandAktion,
  type SmHandSicht,
  type SmKoffer,
  type SmLaenge,
  type SmRaum,
  type SmTvAktion,
  type SmTvSicht,
  type SmUmschlagId,
} from "./types";
import { UMSCHLAG_REIHENFOLGE } from "./umschlaege";

const T0 = 1_000_000;
const TV: SmAkteur = { art: "tv", tvId: "tv:1" };
const constRng = (): number => 0.5;

function startRaum(opts: {
  n?: number;
  laenge?: SmLaenge;
  edition?: SmEdition;
  koffer?: SmKoffer;
  deck?: SmUmschlagId[];
} = {}): SmRaum {
  const n = opts.n ?? 3;
  let raum = createRoom("1234", "tv:1", T0);
  for (let i = 0; i < n; i += 1) {
    addPlayer(raum, { id: `s${i}`, name: `S${i}`, istGast: false }, T0);
  }
  raum = applyAction(
    raum,
    TV,
    { type: "SET_SETTINGS", laenge: opts.laenge ?? "STANDARD", edition: opts.edition ?? "STANDARD" },
    T0,
    constRng,
  ).raum;
  raum = applyAction(raum, TV, { type: "START" }, T0, constRng).raum;
  if (opts.koffer) raum.koffer = opts.koffer;
  if (opts.deck) raum.umschlagDeck = [...opts.deck];
  return raum;
}

function act(raum: SmRaum, spielerId: string, aktion: SmHandAktion, now: number, rng = constRng) {
  return applyAction(raum, { art: "hand", spielerId }, aktion, now, rng);
}

function tvAct(raum: SmRaum, aktion: SmTvAktion, now: number, rng = constRng) {
  return applyAction(raum, TV, aktion, now, rng);
}

function tvSicht(raum: SmRaum, now = T0): SmTvSicht {
  return getClientView(raum, null, now) as SmTvSicht;
}

function handSicht(raum: SmRaum, id: string, now = T0): SmHandSicht {
  return getClientView(raum, id, now) as SmHandSicht;
}

function lebende(raum: SmRaum) {
  return raum.spieler.filter((s) => !s.ausgeschieden).sort((a, b) => a.sitz - b.sitz);
}

function spieleRunde(
  raum: SmRaum,
  now: number,
  modus: "ANNEHMEN" | "ZAHLEN" | "GEBER_ANNEHMEN",
  zielId?: string,
  preis = 20_000,
): SmRaum {
  expect(raum.phase).toBe("KOFFER_INSIGHT");
  const geberId = raum.geberId!;
  const ziel = zielId ?? lebende(raum).find((s) => s.id !== geberId)!.id;
  const wahl = act(raum, geberId, { type: "WAEHLE_ZIEL", zielId: ziel }, now);
  expect(wahl.ok).toBe(true);
  let r = wahl.raum;
  if (modus === "ANNEHMEN") {
    const res = act(r, ziel, { type: "ZIEL_ANNEHMEN" }, now + 1000);
    expect(res.ok).toBe(true);
    r = res.raum;
  } else {
    const z = act(r, ziel, { type: "ZIEL_ZURUECKSCHIEBEN", preis }, now + 1000);
    expect(z.ok).toBe(true);
    const g = act(
      z.raum,
      geberId,
      modus === "ZAHLEN" ? { type: "GEBER_ZAHLEN" } : { type: "GEBER_ANNEHMEN" },
      now + 2000,
    );
    expect(g.ok).toBe(true);
    r = g.raum;
  }
  expect(r.phase).toBe("KOFFER_REVEAL");
  return r;
}

function weiter(raum: SmRaum, now: number, stoppBeiAuktion = false): { raum: SmRaum; now: number } {
  let r = raum;
  let t = now;
  let guard = 0;
  while (
    guard++ < 16 &&
    r.phase !== "KOFFER_INSIGHT" &&
    r.phase !== "GAME_OVER" &&
    !(stoppBeiAuktion && r.phase === "AUCTION_ROUND")
  ) {
    t = Math.max(t, r.phaseEndetAt);
    r = advance(r, t, constRng);
  }
  return { raum: r, now: t };
}

function alleGleich(raum: SmRaum): Record<string, number> {
  return Object.fromEntries(raum.spieler.map((s) => [s.id, s.geld]));
}

describe("Lobby, Start und Einstellungen", () => {
  it("braucht 3 bis 8 Spieler und höchstens 8 Plätze", () => {
    let raum = createRoom("1234", "tv:1", T0);
    addPlayer(raum, { id: "s0", name: "A", istGast: false }, T0);
    addPlayer(raum, { id: "s1", name: "B", istGast: false }, T0);
    expect(tvAct(raum, { type: "START" }, T0)).toMatchObject({ ok: false, code: 409 });
    addPlayer(raum, { id: "s2", name: "C", istGast: false }, T0);
    expect(tvAct(raum, { type: "START" }, T0).ok).toBe(true);

    raum = createRoom("1234", "tv:2", T0);
    for (let i = 0; i < 8; i += 1) {
      expect(addPlayer(raum, { id: `s${i}`, name: `S${i}`, istGast: false }, T0).ok).toBe(true);
    }
    expect(addPlayer(raum, { id: "s8", name: "Zuviel", istGast: false }, T0)).toMatchObject({ ok: false, grund: "VOLL" });
  });

  it("START setzt Geld, Leben, Deck und ersten Geber", () => {
    const raum = startRaum({ n: 4 });
    expect(raum.status).toBe("RUNNING");
    expect(raum.runde).toBe(1);
    expect(raum.phase).toBe("KOFFER_INSIGHT");
    expect(raum.phaseEndetAt).toBe(T0 + SM_KOFFER_INSIGHT_MS);
    expect(raum.geberId).toBe("s0");
    expect(raum.kofferGewichte).toEqual({ GOLD: 50, NIETE: 39, SCHARF: 11 });
    expect(raum.umschlagDeck).toHaveLength(8);
    for (const s of raum.spieler) {
      expect(s.geld).toBe(100_000);
      expect(s.leben).toBe(3);
    }
    // Während des Spiels ist kein Beitritt mehr möglich
    expect(addPlayer(raum, { id: "s9", name: "Spät", istGast: false }, T0 + 10)).toMatchObject({ ok: false, grund: "LAEUFT" });
  });

  it("BLITZ: 75.000 €, 2 Leben, höchstens 8 Runden", () => {
    const raum = startRaum({ n: 3, laenge: "BLITZ" });
    for (const s of raum.spieler) {
      expect(s.geld).toBe(75_000);
      expect(s.leben).toBe(2);
    }
    expect(SM_KOFFER_INSIGHT_MS).toBe(10_000);
    expect(tvSicht(raum).regeln).toMatchObject({ startgeld: 75_000, leben: 2, maxRunden: 8 });
  });

  it("Einstellungen sind nur in der Lobby änderbar", () => {
    const raum = startRaum({ n: 3 });
    expect(tvAct(raum, { type: "SET_SETTINGS", laenge: "BLITZ", edition: "TRINK" }, T0)).toMatchObject({ ok: false, code: 409 });
  });
});

describe("Geheimhaltung in KOFFER_INSIGHT", () => {
  it("nur der Geber sieht den Koffer-Inhalt, kein anderes Handy und nicht der TV", () => {
    const raum = startRaum({ n: 4, koffer: "SCHARF" });
    const geber = handSicht(raum, "s0");
    expect(geber.me.rolle).toBe("GEBER");
    expect(geber.me.kofferGeheim).toBe("SCHARF");
    expect(geber.me.kannZielWaehlen).toBe(true);
    expect(geber.me.zielOptionen.map((z) => z.id)).toEqual(["s1", "s2", "s3"]);

    for (const id of ["s1", "s2", "s3"]) {
      const sicht = handSicht(raum, id);
      expect(sicht.me.rolle).toBe("KEIN");
      expect("kofferGeheim" in sicht.me).toBe(false);
      expect(JSON.stringify(sicht)).not.toContain("SCHARF");
      expect(sicht.me.kannZielWaehlen).toBe(false);
    }
    const tvJson = JSON.stringify(tvSicht(raum));
    expect(tvJson).not.toContain("SCHARF");
    expect(tvJson).not.toContain("kofferGeheim");
    expect(tvJson).not.toContain('"koffer"');
    expect(tvSicht(raum).reveal).toBeNull();
  });

  it("TV-Sicht verrät auch bei OFFER_DECISION weder Inhalt noch Tipps", () => {
    let raum = startRaum({ n: 4, koffer: "SCHARF" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0 + 500).raum;
    raum = act(raum, "s2", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 15_000 }, T0 + 600).raum;
    raum = act(raum, "s3", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 30_000 }, T0 + 700).raum;
    const tvJson = JSON.stringify(tvSicht(raum, T0 + 800));
    expect(tvJson).not.toContain('"koffer":"SCHARF"');
    expect(tvJson).not.toContain("WAHRHEIT");
    expect(tvJson).not.toContain("BLUFF");
    expect(tvJson).not.toContain("15000");
    expect(tvJson).not.toContain("30000");
    const sicht = tvSicht(raum, T0 + 800);
    expect(sicht.wettenAnzahl).toBe(2);
    expect(sicht.seitenwettenFenster).toBe(true);
    // Eigene Wette nur am eigenen Handy
    expect(handSicht(raum, "s2", T0 + 800).me).toMatchObject({ meinTipp: "WAHRHEIT", meinEinsatz: 15_000 });
    expect(handSicht(raum, "s3", T0 + 800).me).toMatchObject({ meinTipp: "BLUFF", meinEinsatz: 30_000 });
    expect(handSicht(raum, "s0", T0 + 800).me.meinTipp).toBeNull();
    expect(handSicht(raum, "s0", T0 + 800).me.kofferGeheim).toBe("SCHARF");
    expect(jsonOf(handSicht(raum, "s2", T0 + 800))).not.toContain("SCHARF");
    expect(JSON.stringify(handSicht(raum, "s1", T0 + 800))).not.toContain("WAHRHEIT");
  });

  it("Geheimnis gilt nur für Geber; nach WAEHLE_ZIEL ist das Ziel öffentlich", () => {
    let raum = startRaum({ n: 3, koffer: "NIETE" });
    expect(act(raum, "s1", { type: "WAEHLE_ZIEL", zielId: "s2" }, T0 + 100)).toMatchObject({ ok: false, code: 403 });
    expect(act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s0" }, T0 + 100)).toMatchObject({ ok: false, code: 400 });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0 + 100).raum;
    expect(raum.phase).toBe("OFFER_DECISION");
    expect(tvSicht(raum, T0 + 200).zielId).toBe("s1");
    expect(tvSicht(raum, T0 + 200).phaseEndetAt).toBe(T0 + 100 + SM_OFFER_DECISION_MS);
    const ziel = handSicht(raum, "s1", T0 + 200);
    expect(ziel.me.rolle).toBe("ZIEL");
    expect(ziel.me.kannZielEntscheiden).toBe(true);
    expect("kofferGeheim" in ziel.me).toBe(false);
    expect(handSicht(raum, "s2", T0 + 200).me.rolle).toBe("WETT");
    expect(handSicht(raum, "s2", T0 + 200).me.kannWetten).toBe(true);
    expect(handSicht(raum, "s1", T0 + 200).me.kannWetten).toBe(false);
    expect(handSicht(raum, "s0", T0 + 200).me.kannWetten).toBe(false);
  });
});

function jsonOf(wert: unknown): string {
  return JSON.stringify(wert);
}

describe("Koffer-Duell: ANNEHMEN, ZURÜCKSCHIEBEN, ZAHLEN", () => {
  it("Ziel nimmt an: SCHARF kostet genau ein Leben, globales Ereignis", () => {
    let raum = startRaum({ n: 3, koffer: "SCHARF" });
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    expect(raum.reveal).toMatchObject({
      art: "ZIEL",
      koffer: "SCHARF",
      opferId: "s1",
      lebenDelta: -1,
      deltaGeld: 0,
    });
    expect(raum.spieler.find((s) => s.id === "s1")!.leben).toBe(2);
    expect(raum.spieler.find((s) => s.id === "s0")!.leben).toBe(3);
    expect(raum.phaseEndetAt).toBe(T0 + 1000 + SM_KOFFER_REVEAL_MS);
    const tv = tvSicht(raum, T0 + 1000);
    expect(tv.reveal?.koffer).toBe("SCHARF");
    expect(tv.reveal?.opferName).toBe("S1");
    expect(tv.reveal?.wirkungText).toContain("Scharf");
    // Nach dem Reveal ist der Inhalt öffentlich, der Tresor des Gebers leer
    expect("kofferGeheim" in handSicht(raum, "s0", T0 + 1000).me).toBe(false);
  });

  it("GOLD bringt 50.000 €, NIETE 0 €", () => {
    let gold = startRaum({ n: 3, koffer: "GOLD" });
    gold = spieleRunde(gold, T0, "ANNEHMEN", "s1");
    expect(gold.spieler.find((s) => s.id === "s1")!.geld).toBe(150_000);
    expect(gold.reveal).toMatchObject({ deltaGeld: 50_000, lebenDelta: 0 });

    let niete = startRaum({ n: 3, koffer: "NIETE" });
    niete = spieleRunde(niete, T0, "ANNEHMEN", "s1");
    expect(niete.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);
    expect(niete.reveal).toMatchObject({ deltaGeld: 0, lebenDelta: 0 });
    expect(niete.reveal?.wirkungText).toContain("Niete");
  });

  it("ZURÜCKSCHIEBEN + ZAHLEN: exakt umgebucht, Koffer ohne Schaden vernichtet", () => {
    let raum = startRaum({ n: 4, koffer: "SCHARF" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    raum = act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 20_000 }, T0 + 1000).raum;
    const nachZiel = tvSicht(raum, T0 + 1000);
    expect(nachZiel.angebot).toMatchObject({ zielEntscheidung: "ZURUECKSCHIEBEN", preis: 20_000, geberEntscheidung: null });
    // Das Fenster endet weiterhin nach 15 s; die Geber-Nachfrist verlängert nur, wenn sie darüber liegt
    expect(nachZiel.phaseEndetAt).toBe(Math.max(T0 + SM_OFFER_DECISION_MS, T0 + 1000 + SM_GEBER_NACHFRIST_MS));
    expect(handSicht(raum, "s0", T0 + 1100).me.kannGeberEntscheiden).toBe(true);
    expect(handSicht(raum, "s1", T0 + 1100).me.kannGeberEntscheiden).toBe(false);
    expect(act(raum, "s2", { type: "GEBER_ZAHLEN" }, T0 + 1200)).toMatchObject({ ok: false, code: 403 });

    raum = act(raum, "s0", { type: "GEBER_ZAHLEN" }, T0 + 1500).raum;
    expect(raum.phase).toBe("KOFFER_REVEAL");
    expect(raum.spieler.find((s) => s.id === "s0")!.geld).toBe(80_000);
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(120_000);
    expect(raum.spieler.find((s) => s.id === "s1")!.leben).toBe(3);
    expect(raum.spieler.find((s) => s.id === "s0")!.leben).toBe(3);
    expect(raum.reveal).toMatchObject({ art: "VERNICHTET", koffer: null, opferId: null, deltaGeld: 20_000, lebenDelta: 0 });
    const tv = tvSicht(raum, T0 + 1500);
    expect(tv.reveal?.koffer).toBeNull();
    expect(JSON.stringify(tv)).not.toContain('"koffer":"SCHARF"');
    expect(JSON.stringify(tv.reveal)).not.toContain("SCHARF");
  });

  it("Preis-Grenzen: 10.000 bis 30.000 € in 5.000er-Schritten", () => {
    let raum = startRaum({ n: 3 });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    expect(act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 5_000 }, T0 + 1)).toMatchObject({ ok: false, code: 400 });
    expect(act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 35_000 }, T0 + 1)).toMatchObject({ ok: false, code: 400 });
    expect(act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 12_500 }, T0 + 1)).toMatchObject({ ok: false, code: 400 });
    const ok = act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 30_000 }, T0 + 1);
    expect(ok.ok).toBe(true);
    // Zweite Entscheidung desselben Ziels wird abgelehnt
    expect(act(ok.raum, "s1", { type: "ZIEL_ANNEHMEN" }, T0 + 2)).toMatchObject({ ok: false, code: 409 });
  });

  it("ZURÜCKSCHIEBEN + Geber nimmt selbst an: Geber bekommt den Inhalt", () => {
    let raum = startRaum({ n: 3, koffer: "SCHARF" });
    raum = spieleRunde(raum, T0, "GEBER_ANNEHMEN", "s1");
    expect(raum.reveal).toMatchObject({ art: "GEBER", opferId: "s0", koffer: "SCHARF", lebenDelta: -1 });
    expect(raum.spieler.find((s) => s.id === "s0")!.leben).toBe(2);
    expect(raum.spieler.find((s) => s.id === "s0")!.statAnnehmen).toBe(1);
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);
    expect(raum.spieler.find((s) => s.id === "s1")!.leben).toBe(3);
  });

  it("Geber ohne Geld zahlt 0, der Koffer wird trotzdem vernichtet", () => {
    let raum = startRaum({ n: 3, koffer: "NIETE" });
    raum.spieler.find((s) => s.id === "s0")!.geld = 0;
    raum = spieleRunde(raum, T0, "ZAHLEN", "s1", 30_000);
    expect(raum.spieler.find((s) => s.id === "s0")!.geld).toBe(0);
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);
    expect(raum.reveal).toMatchObject({ art: "VERNICHTET", deltaGeld: 0 });
    expect(raum.spieler.find((s) => s.id === "s0")!.statBluffErwischt).toBe(1);
  });
});

describe("Seitenwetten", () => {
  it("WAHRHEIT und BLUFF: nach KOFFER_REVEAL sind beide Kontostände exakt richtig", () => {
    let raum = startRaum({ n: 4, koffer: "NIETE" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    raum = act(raum, "s2", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 15_000 }, T0 + 500).raum;
    raum = act(raum, "s3", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 30_000 }, T0 + 600).raum;
    // Doppelte Wette und Wette eines Beteiligten werden abgelehnt
    expect(act(raum, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 5_000 }, T0 + 700)).toMatchObject({ ok: false, code: 409 });
    expect(act(raum, "s0", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 5_000 }, T0 + 700)).toMatchObject({ ok: false, code: 403 });
    expect(act(raum, "s1", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 5_000 }, T0 + 700)).toMatchObject({ ok: false, code: 403 });
    // Koffer trifft das Ziel → WAHRHEIT gewinnt
    raum = act(raum, "s1", { type: "ZIEL_ANNEHMEN" }, T0 + 1000).raum;
    expect(raum.reveal?.seitenwetten?.ausgang).toBe("WAHRHEIT");
    expect(alleGleich(raum)).toEqual({ s0: 100_000, s1: 100_000, s2: 115_000, s3: 70_000 });
    const posten = raum.reveal!.seitenwetten!.posten;
    expect(posten.find((p) => p.spielerId === "s2")).toMatchObject({ richtig: true, delta: 15_000 });
    expect(posten.find((p) => p.spielerId === "s3")).toMatchObject({ richtig: false, delta: -30_000 });
    expect(handSicht(raum, "s2", T0 + 1000).me.geld).toBe(115_000);
    expect(handSicht(raum, "s3", T0 + 1000).me.geld).toBe(70_000);
    // Nach dem Reveal ist das Fenster zu
    expect(tvSicht(raum, T0 + 1000).seitenwettenFenster).toBe(false);
  });

  it("Koffer wird abgewehrt: BLUFF gewinnt, WAHRHEIT verliert", () => {
    let raum = startRaum({ n: 4, koffer: "GOLD" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    raum = act(raum, "s2", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 5_000 }, T0 + 500).raum;
    raum = act(raum, "s3", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 15_000 }, T0 + 600).raum;
    raum = act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 10_000 }, T0 + 1000).raum;
    const zahlt = act(raum, "s0", { type: "GEBER_ZAHLEN" }, T0 + 2000);
    expect(zahlt.ok).toBe(true);
    raum = zahlt.raum;
    expect(raum.phase).toBe("KOFFER_REVEAL");
    // s0 zahlt 10.000 an s1, s2 verliert 5.000, s3 gewinnt 15.000
    expect(alleGleich(raum)).toEqual({ s0: 90_000, s1: 110_000, s2: 95_000, s3: 115_000 });
    expect(raum.reveal?.seitenwetten?.ausgang).toBe("BLUFF");
    expect(raum.reveal?.seitenwetten?.posten.find((p) => p.spielerId === "s3")).toMatchObject({ richtig: true, delta: 15_000 });
  });

  it("Einsatz-Grenzen: nur 5.000, 15.000, 30.000 und höchstens der Kontostand", () => {
    let raum = startRaum({ n: 4 });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    expect(act(raum, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 7_000 }, T0 + 10)).toMatchObject({ ok: false, code: 400 });
    raum.spieler.find((s) => s.id === "s2")!.geld = 4_000;
    expect(handSicht(raum, "s2", T0 + 20).me.kannWetten).toBe(false);
    expect(act(raum, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 5_000 }, T0 + 20)).toMatchObject({ ok: false, code: 409 });
  });
});

describe("Ausscheiden und Wett-Jury", () => {
  it("0 Leben: raus aus dem Koffer-Duell, aber weiter bei Seitenwetten aktiv", () => {
    let raum = startRaum({ n: 3, laenge: "BLITZ", koffer: "SCHARF" });
    // Runde 1: Geber s0 → Ziel s1 verliert 1 Leben (2 → 1)
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    expect(raum.spieler.find((s) => s.id === "s1")!.leben).toBe(1);
    // Runde 2: Geber s1 → Ziel s0 verliert 1 Leben, s1 erholt sich nicht (bleibt bei 1)
    let w = weiter(raum, T0 + 6000);
    raum = w.raum;
    expect(raum.runde).toBe(2);
    expect(raum.geberId).toBe("s1");
    raum.koffer = "SCHARF";
    raum = spieleRunde(raum, w.now, "ANNEHMEN", "s0");
    expect(raum.spieler.find((s) => s.id === "s0")!.leben).toBe(1);
    // Runde 3: Geber s2 → Ziel s1 verliert letztes Leben
    w = weiter(raum, w.now + 6000);
    raum = w.raum;
    expect(raum.runde).toBe(3);
    expect(raum.geberId).toBe("s2");
    raum.koffer = "SCHARF";
    raum = spieleRunde(raum, w.now, "ANNEHMEN", "s1");
    const s1 = raum.spieler.find((s) => s.id === "s1")!;
    expect(s1.leben).toBe(0);
    expect(s1.ausgeschieden).toBe(true);
    expect(raum.letzteEreignisse.some((e) => e.art === "AUSSCHIED" && e.spielerId === "s1")).toBe(true);

    // Runde 4: Geber reihum überspringt s1 → s0; s1 ist nicht Ziel und wettet weiter
    w = weiter(raum, w.now + 6000);
    raum = w.raum;
    expect(raum.runde).toBe(4);
    expect(raum.geberId).toBe("s0");
    expect(handSicht(raum, "s1", w.now).me.rolle).toBe("KEIN");
    expect(handSicht(raum, "s1", w.now).me.kannZielWaehlen).toBe(false);
    expect(act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, w.now + 100)).toMatchObject({ ok: false, code: 400 });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s2" }, w.now + 200).raum;
    const sichtS1 = handSicht(raum, "s1", w.now + 300);
    expect(sichtS1.me.rolle).toBe("WETT");
    expect(sichtS1.me.ausgeschieden).toBe(true);
    expect(sichtS1.me.kannWetten).toBe(true);
    raum = act(raum, "s1", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 5_000 }, w.now + 400).raum;
    expect(raum.wetten.map((x) => x.spielerId)).toEqual(["s1"]);
    raum = act(raum, "s2", { type: "ZIEL_ANNEHMEN" }, w.now + 500).raum;
    // BLITZ-Startgeld 75.000 + gewonnene 5.000 Seitenwette
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(80_000);
    // Nur noch zwei Lebende (s0, s2): Runde 5, Geber s2, s0 verliert das letzte Leben
    const r5 = weiter(raum, w.now + 6000);
    raum = r5.raum;
    expect(raum.runde).toBe(5);
    expect(raum.geberId).toBe("s2");
    raum.koffer = "SCHARF";
    raum = spieleRunde(raum, r5.now, "ANNEHMEN", "s0");
    expect(raum.spieler.find((s) => s.id === "s0")!.ausgeschieden).toBe(true);
    const ende = weiter(raum, r5.now + 6000);
    expect(ende.raum.phase).toBe("GAME_OVER");
    expect(ende.raum.spielEnde?.grund).toBe("LETZTER");
    expect(ende.raum.spielEnde?.gewinnerId).toBe("s2");
    expect(ende.raum.spielEnde?.rangliste.find((r) => r.spielerId === "s2")?.platz).toBe(1);
  });
});

describe("Timeouts", () => {
  it("KOFFER_INSIGHT läuft nach 10 s ab: Server wählt ein Ziel, Koffer bleibt gleich", () => {
    const raum = startRaum({ n: 4, koffer: "SCHARF" });
    const nach = advance(raum, T0 + SM_KOFFER_INSIGHT_MS, () => 0.99);
    expect(nach.phase).toBe("OFFER_DECISION");
    expect(nach.zielId).toBe("s3");
    expect(nach.koffer).toBe("SCHARF");
    expect(nach.phaseEndetAt).toBe(T0 + SM_KOFFER_INSIGHT_MS + SM_OFFER_DECISION_MS);
    expect(nach.revision).toBe(raum.revision + 1);
  });

  it("OFFER_DECISION läuft nach 15 s ab: Ziel gilt als ANNEHMEN", () => {
    let raum = startRaum({ n: 3, koffer: "SCHARF" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    const ende = T0 + SM_OFFER_DECISION_MS;
    const nach = advance(raum, ende, constRng);
    expect(nach.phase).toBe("KOFFER_REVEAL");
    expect(nach.reveal?.art).toBe("ZIEL");
    expect(nach.reveal?.opferId).toBe("s1");
    expect(nach.spieler.find((s) => s.id === "s1")!.leben).toBe(2);
  });

  it("Nach ZURÜCKSCHIEBEN: Geber-Timeout gilt als ANNEHMEN", () => {
    let raum = startRaum({ n: 3, koffer: "SCHARF" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    raum = act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 25_000 }, T0 + 1000).raum;
    const frist = Math.max(T0 + SM_OFFER_DECISION_MS, T0 + 1000 + SM_GEBER_NACHFRIST_MS);
    expect(raum.phaseEndetAt).toBe(frist);
    const nach = advance(raum, frist, constRng);
    expect(nach.phase).toBe("KOFFER_REVEAL");
    expect(nach.reveal?.art).toBe("GEBER");
    expect(nach.spieler.find((s) => s.id === "s0")!.leben).toBe(2);
    expect(nach.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);
  });
});

describe("Trink-Edition", () => {
  it("scharfer Koffer 3, als Geber beim Bluff erwischt 4, falsche Wette 1 bis 2, Cap 8", () => {
    // Scharfer Koffer: 3 Schlucke beim Opfer
    let raum = startRaum({ n: 4, edition: "TRINK", koffer: "SCHARF" });
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    expect(raum.spieler.find((s) => s.id === "s1")!.schluckeRunde).toBe(3);
    expect(raum.spieler.find((s) => s.id === "s1")!.schluckeGesamt).toBe(3);
    expect(raum.spieler.find((s) => s.id === "s0")!.schluckeRunde).toBe(0);

    // Bluff erwischt: Geber s0 zahlte für NIETE → 4 Schlucke für s0
    raum = startRaum({ n: 4, edition: "TRINK", koffer: "NIETE" });
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    raum = act(raum, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 30_000 }, T0 + 500).raum;
    raum = act(raum, "s3", { type: "SEITENWETTE", tipp: "WAHRHEIT", einsatz: 15_000 }, T0 + 600).raum;
    raum = act(raum, "s1", { type: "ZIEL_ZURUECKSCHIEBEN", preis: 10_000 }, T0 + 1000).raum;
    raum = act(raum, "s0", { type: "GEBER_ZAHLEN" }, T0 + 1500).raum;
    expect(raum.spieler.find((s) => s.id === "s0")!.schluckeRunde).toBe(4);
    const posten = raum.reveal!.seitenwetten!.posten;
    // Ausgang BLUFF: s2 (BLUFF, 30.000) gewinnt, s3 (WAHRHEIT, 15.000) verliert → 2 Schlucke
    expect(posten.find((p) => p.spielerId === "s2")).toMatchObject({ richtig: true, schlucke: 0, gedeckelt: 0 });
    expect(posten.find((p) => p.spielerId === "s3")).toMatchObject({ richtig: false, schlucke: 2, gedeckelt: 0 });
    expect(raum.spieler.find((s) => s.id === "s3")!.schluckeGesamt).toBe(2);
  });

  it("falsche 5.000er-Wette kostet 1 Schluck, Cap 8 deckelt den Rest", () => {
    let raum = startRaum({ n: 4, edition: "TRINK", koffer: "GOLD" });
    raum.spieler.find((s) => s.id === "s2")!.schluckeRunde = 7;
    raum.spieler.find((s) => s.id === "s2")!.schluckeGesamt = 7;
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    raum = act(raum, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 5_000 }, T0 + 500).raum;
    raum = act(raum, "s1", { type: "ZIEL_ANNEHMEN" }, T0 + 1000).raum;
    const p = raum.reveal!.seitenwetten!.posten.find((x) => x.spielerId === "s2")!;
    expect(p.richtig).toBe(false);
    expect(p.schlucke).toBe(1);
    expect(p.gedeckelt).toBe(0);
    const s2 = raum.spieler.find((s) => s.id === "s2")!;
    expect(s2.schluckeRunde).toBe(8);
    expect(s2.schluckeGesamt).toBe(8);

    // Mit 8 bereits gebuchten Schlucken wird gar nichts mehr gebucht
    let voll = startRaum({ n: 4, edition: "TRINK", koffer: "GOLD" });
    voll.spieler.find((s) => s.id === "s2")!.schluckeRunde = 8;
    voll = act(voll, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    voll = act(voll, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 30_000 }, T0 + 500).raum;
    voll = act(voll, "s1", { type: "ZIEL_ANNEHMEN" }, T0 + 1000).raum;
    const q = voll.reveal!.seitenwetten!.posten.find((x) => x.spielerId === "s2")!;
    expect(q.schlucke).toBe(0);
    expect(q.gedeckelt).toBe(2);
    // STANDARD bucht keine Schlucke
    let standard = startRaum({ n: 4, edition: "STANDARD", koffer: "SCHARF" });
    standard = spieleRunde(standard, T0, "ANNEHMEN", "s1");
    expect(standard.spieler.every((s) => s.schluckeGesamt === 0)).toBe(true);
  });
});

describe("Auktion und Schwarze Umschläge", () => {
  function bisAuktion(raum: SmRaum, now: number): { raum: SmRaum; now: number } {
    let r = raum;
    let t = now;
    // Drei Runden NIETE: niemand verliert ein Leben
    for (let i = 0; i < 3; i += 1) {
      r.koffer = "NIETE";
      r = spieleRunde(r, t, "ANNEHMEN", lebende(r).find((s) => s.id !== r.geberId)!.id);
      t += 5000;
      const w = weiter(r, t, true);
      r = w.raum;
      t = w.now;
      if (i < 2) expect(r.phase).toBe("KOFFER_INSIGHT");
    }
    return { raum: r, now: t };
  }

  it("jede dritte Runde: Auktion nach ROUND_END, geheime Gebote, Gleichstand an den früheren Bieter", () => {
    let raum = startRaum({ n: 4, deck: ["LEBEN", ...UMSCHLAG_REIHENFOLGE] });
    let w = bisAuktion(raum, T0);
    raum = w.raum;
    expect(raum.phase).toBe("AUCTION_ROUND");
    expect(raum.runde).toBe(3);
    expect(raum.auktion?.umschlagId).toBe("LEBEN");
    expect(raum.phaseEndetAt).toBe(w.now + SM_AUCTION_MS);

    const tvVorher = tvSicht(raum, w.now + 100);
    expect(tvVorher.auktion).toMatchObject({ umschlagId: "LEBEN", geboteAnzahl: 0, abgeschlossen: false, ergebnis: null });
    expect(tvVorher.auktion?.titel).toBe("Ein Leben dazu");

    raum = act(raum, "s1", { type: "GEBOT", betrag: 20_000 }, w.now + 1000).raum;
    raum = act(raum, "s2", { type: "GEBOT", betrag: 20_000 }, w.now + 2000).raum;
    raum = act(raum, "s3", { type: "GEBOT", betrag: 15_000 }, w.now + 3000).raum;
    expect(act(raum, "s2", { type: "GEBOT", betrag: 7_000 }, w.now + 3100)).toMatchObject({ ok: false, code: 400 });
    expect(act(raum, "s2", { type: "GEBOT", betrag: 120_000 }, w.now + 3200)).toMatchObject({ ok: false, code: 400 });
    // Gebote bleiben bis zur Auflösung geheim
    const tvWaehrend = JSON.stringify(tvSicht(raum, w.now + 4000));
    expect(tvWaehrend).not.toContain("20000");
    expect(tvWaehrend).not.toContain("15000");
    expect(tvSicht(raum, w.now + 4000).auktion?.geboteAnzahl).toBe(3);
    expect(handSicht(raum, "s2", w.now + 4000).me.meinGebot).toBe(20_000);
    const s2Json = JSON.stringify(handSicht(raum, "s2", w.now + 4000));
    expect(s2Json).not.toContain('"betrag":15000');
    expect(s2Json).not.toContain('"betrag":20000');
    expect(JSON.stringify(handSicht(raum, "s1", w.now + 4000))).not.toContain('"betrag":15000');
    expect(JSON.stringify(handSicht(raum, "s1", w.now + 4000))).not.toContain('"betrag":20000');

    raum = act(raum, "s2", { type: "GEBOT", betrag: 25_000 }, w.now + 5000).raum;
    // Fenster abgelaufen → Auflösung, s2 gewinnt mit 25.000
    const auf = w.now + SM_AUCTION_MS;
    const nachAuktion = advance(raum, auf, constRng);
    expect(nachAuktion.phase).toBe("AUCTION_ROUND");
    expect(nachAuktion.auktion?.ergebnis).toMatchObject({ gewinnerId: "s2", betrag: 25_000, umschlagId: "LEBEN" });
    expect(nachAuktion.phaseEndetAt).toBe(auf + SM_AUCTION_ERGEBNIS_MS);
    expect(nachAuktion.spieler.find((s) => s.id === "s2")!.geld).toBe(75_000);
    expect(nachAuktion.spieler.find((s) => s.id === "s2")!.leben).toBe(4);
    expect(nachAuktion.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);

    const danach = advance(nachAuktion, auf + SM_AUCTION_ERGEBNIS_MS, constRng);
    expect(danach.phase).toBe("KOFFER_INSIGHT");
    expect(danach.runde).toBe(4);
    expect(danach.auktion).toBeNull();
  });

  it("Gleichstand: das früher abgegebene Gebot gewinnt", () => {
    let raum = startRaum({ n: 3, deck: ["GNADE"] });
    // Runde 3 erreichen: drei NIETE-Runden mit Geber s0, s1, s2
    let now = T0;
    raum.koffer = "NIETE";
    raum = spieleRunde(raum, now, "ANNEHMEN", "s1");
    let w = weiter(raum, now + 5000);
    raum = w.raum;
    now = w.now;
    expect(raum.geberId).toBe("s1");
    raum = spieleRunde(raum, now, "ANNEHMEN", "s0");
    w = weiter(raum, now + 5000);
    raum = w.raum;
    now = w.now;
    expect(raum.geberId).toBe("s2");
    raum = spieleRunde(raum, now, "ANNEHMEN", "s0");
    w = weiter(raum, now + 5000, true);
    raum = w.raum;
    now = w.now;
    expect(raum.phase).toBe("AUCTION_ROUND");
    raum = act(raum, "s0", { type: "GEBOT", betrag: 10_000 }, now + 1000).raum;
    raum = act(raum, "s1", { type: "GEBOT", betrag: 10_000 }, now + 2000).raum;
    const nach = advance(raum, now + SM_AUCTION_MS, constRng);
    expect(nach.auktion?.ergebnis?.gewinnerId).toBe("s0");
    // Gnade: +25.000 abzüglich 10.000 Gebot
    expect(nach.spieler.find((s) => s.id === "s0")!.geld).toBe(115_000);
    expect(nach.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);
  });

  it("kein Gebot: kein Zuschlag, Umschlag wandert zurück", () => {
    const raum0 = startRaum({ n: 3 });
    let raum = raum0;
    let now = T0;
    for (let runde = 1; runde <= 3; runde += 1) {
      raum.koffer = "NIETE";
      raum = spieleRunde(raum, now, "ANNEHMEN", lebende(raum).find((s) => s.id !== raum.geberId)!.id);
      const w = weiter(raum, now + 5000, true);
      raum = w.raum;
      now = w.now;
    }
    expect(raum.phase).toBe("AUCTION_ROUND");
    const nach = advance(raum, now + SM_AUCTION_MS, constRng);
    expect(nach.auktion?.ergebnis).toMatchObject({ gewinnerId: null, betrag: 0 });
    expect(nach.letzteEreignisse.some((e) => e.art === "AUKTION_LEER")).toBe(true);
    expect(alleGleich(nach)).toEqual({ s0: 100_000, s1: 100_000, s2: 100_000 });
  });

  it("Zehnt: alle anderen zahlen 10.000 € an den Inhaber", () => {
    let raum = startRaum({ n: 4, deck: ["ZEHNT"] });
    raum.spieler.find((s) => s.id === "s3")!.geld = 4_000;
    let now = T0;
    for (let runde = 1; runde <= 3; runde += 1) {
      raum.koffer = "NIETE";
      raum = spieleRunde(raum, now, "ANNEHMEN", lebende(raum).find((s) => s.id !== raum.geberId)!.id);
      const w = weiter(raum, now + 5000, true);
      raum = w.raum;
      now = w.now;
    }
    expect(raum.auktion?.umschlagId).toBe("ZEHNT");
    raum = act(raum, "s0", { type: "GEBOT", betrag: 5_000 }, now + 500).raum;
    const nach = advance(raum, now + SM_AUCTION_MS, constRng);
    expect(nach.spieler.find((s) => s.id === "s0")!.geld).toBe(100_000 - 5_000 + 10_000 + 10_000 + 4_000);
    expect(nach.spieler.find((s) => s.id === "s1")!.geld).toBe(90_000);
    expect(nach.spieler.find((s) => s.id === "s3")!.geld).toBe(0);
    expect(nach.auktion?.ergebnis?.text).toContain("Zehnt");
  });

  it("Effekt-Flags: Doppelgold, Doppelschaden, Panzer, Konter, Schuldenerlass", () => {
    // Doppelgold: +100.000 statt +50.000, Flag verbraucht
    let raum = startRaum({ n: 3, koffer: "GOLD" });
    raum.spieler.find((s) => s.id === "s1")!.flagDoppelgold = true;
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(200_000);
    expect(raum.spieler.find((s) => s.id === "s1")!.flagDoppelgold).toBe(false);

    // Doppelschaden: SCHARF kostet 2 Leben
    raum = startRaum({ n: 3, koffer: "SCHARF" });
    raum.spieler.find((s) => s.id === "s1")!.flagDoppelschaden = true;
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    expect(raum.spieler.find((s) => s.id === "s1")!.leben).toBe(1);
    expect(raum.reveal?.lebenDelta).toBe(-2);

    // Panzer: SCHARF kostet kein Leben, Doppelschaden bleibt erhalten
    raum = startRaum({ n: 3, koffer: "SCHARF" });
    raum.spieler.find((s) => s.id === "s1")!.flagPanzer = true;
    raum.spieler.find((s) => s.id === "s1")!.flagDoppelschaden = true;
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    expect(raum.spieler.find((s) => s.id === "s1")!.leben).toBe(3);
    expect(raum.spieler.find((s) => s.id === "s1")!.flagPanzer).toBe(false);
    expect(raum.spieler.find((s) => s.id === "s1")!.flagDoppelschaden).toBe(true);
    expect(raum.reveal?.wirkungText).toContain("Panzer");

    // Konter: Geber zahlt nur die Hälfte
    raum = startRaum({ n: 3, koffer: "NIETE" });
    raum.spieler.find((s) => s.id === "s0")!.flagKonter = true;
    raum = spieleRunde(raum, T0, "ZAHLEN", "s1", 20_000);
    expect(raum.spieler.find((s) => s.id === "s0")!.geld).toBe(90_000);
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(110_000);
    expect(raum.spieler.find((s) => s.id === "s0")!.flagKonter).toBe(false);

    // Schuldenerlass: nächste Zahlung bis 30.000 € frei
    raum = startRaum({ n: 3, koffer: "NIETE" });
    raum.spieler.find((s) => s.id === "s0")!.flagErlass = true;
    raum = spieleRunde(raum, T0, "ZAHLEN", "s1", 30_000);
    expect(raum.spieler.find((s) => s.id === "s0")!.geld).toBe(100_000);
    expect(raum.spieler.find((s) => s.id === "s1")!.geld).toBe(100_000);
    expect(raum.spieler.find((s) => s.id === "s0")!.flagErlass).toBe(false);
    expect(raum.reveal?.art).toBe("VERNICHTET");
  });
});

describe("Pleite, Rundenlimit und Spielende", () => {
  it("Pleite bei 0 €: keine Wette, kein Gebot, bei ROUND_END ein Leben weniger", () => {
    let raum = startRaum({ n: 4, koffer: "NIETE" });
    raum.spieler.find((s) => s.id === "s2")!.geld = 0;
    raum = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1" }, T0).raum;
    expect(handSicht(raum, "s2", T0 + 10).me.kannWetten).toBe(false);
    expect(act(raum, "s2", { type: "SEITENWETTE", tipp: "BLUFF", einsatz: 5_000 }, T0 + 20)).toMatchObject({ ok: false, code: 409 });
    raum = act(raum, "s1", { type: "ZIEL_ANNEHMEN" }, T0 + 1000).raum;
    const nachReveal = advance(raum, T0 + 1000 + SM_KOFFER_REVEAL_MS, constRng);
    expect(nachReveal.phase).toBe("ROUND_END");
    expect(nachReveal.spieler.find((s) => s.id === "s2")!.leben).toBe(2);
    expect(nachReveal.letzteEreignisse.some((e) => e.art === "PLEITE" && e.spielerId === "s2")).toBe(true);
    // niemand ist pleite geblieben: die anderen behalten 3 Leben
    expect(nachReveal.spieler.find((s) => s.id === "s0")!.leben).toBe(3);
  });

  it("BLITZ: Rundenlimit 8 entscheidet über die höchste Summe", () => {
    let raum = startRaum({ n: 3, laenge: "BLITZ", koffer: "NIETE" });
    let now = T0;
    for (let runde = 1; runde <= 8; runde += 1) {
      expect(raum.runde).toBe(runde);
      expect(raum.phase).toBe("KOFFER_INSIGHT");
      if (runde === 8) raum.spieler.find((s) => s.id === "s1")!.geld = 80_000 + 1;
      raum.koffer = "NIETE";
      raum = spieleRunde(raum, now, "ANNEHMEN", lebende(raum).find((s) => s.id !== raum.geberId)!.id);
      const w = weiter(raum, now + 5000);
      raum = w.raum;
      now = w.now;
    }
    expect(raum.phase).toBe("GAME_OVER");
    expect(raum.spielEnde?.grund).toBe("RUNDENLIMIT");
    expect(raum.spielEnde?.gewinnerId).toBe("s1");
    expect(raum.spielEnde?.gewinnerName).toBe("S1");
    const tv = tvSicht(raum, now);
    expect(tv.spielEnde?.rangliste.map((r) => r.platz)).toEqual([1, 2, 3]);
    expect(tv.spielEnde?.rangliste[0]).toMatchObject({ spielerId: "s1", istGewinner: true });
    // Vor GAME_OVER zeigt die Sicht kein Ergebnis
    expect(tvSicht(raum, now).status).toBe("ENDE");
  });

  it("STANDARD endet spätestens nach 15 Runden", () => {
    let raum = startRaum({ n: 3, koffer: "NIETE" });
    raum.runde = 15;
    raum.spieler.find((s) => s.id === "s2")!.geld = 130_000;
    raum.koffer = "NIETE";
    raum = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    const ende = weiter(raum, T0 + 5000);
    expect(ende.raum.phase).toBe("GAME_OVER");
    expect(ende.raum.spielEnde?.grund).toBe("RUNDENLIMIT");
    expect(ende.raum.spielEnde?.gewinnerId).toBe("s2");
  });

  it("Awards: Der Eiskalte, Die Witwenmacherin, Der Zocker", () => {
    const raum = startRaum({ n: 4, laenge: "BLITZ", koffer: "NIETE" });
    raum.spieler.find((s) => s.id === "s0")!.statAnnehmen = 2;
    raum.spieler.find((s) => s.id === "s1")!.statScharfZugestellt = 1;
    raum.spieler.find((s) => s.id === "s2")!.statWettEinsatz = 45_000;
    // Letzte BLITZ-Runde: danach entscheidet das Rundenlimit über die höchste Summe
    raum.runde = 8;
    raum.koffer = "NIETE";
    const reveal = spieleRunde(raum, T0, "ANNEHMEN", "s1");
    const ende = weiter(reveal, T0 + 5000);
    expect(ende.raum.phase).toBe("GAME_OVER");
    const awards = ende.raum.spielEnde?.awards ?? [];
    expect(awards.map((a) => a.titel)).toEqual(["Der Eiskalte", "Die Witwenmacherin", "Der Zocker"]);
    expect(awards[0]).toMatchObject({ spielerId: "s0", wert: 2 });
    expect(awards[1]).toMatchObject({ spielerId: "s1", wert: 1 });
    expect(awards[2]).toMatchObject({ spielerId: "s2", wert: 45_000 });
    expect(handSicht(ende.raum, "s1", ende.now).me.awards).toHaveLength(1);
    expect(handSicht(ende.raum, "s0", ende.now).me.istGewinner).toBe(true);
  });

  it("NOCHMAL startet ein frisches Spiel mit denselben Spielern; vorher abgelehnt", () => {
    let raum = startRaum({ n: 3, laenge: "BLITZ", koffer: "NIETE" });
    expect(tvAct(raum, { type: "NOCHMAL" }, T0 + 10)).toMatchObject({ ok: false, code: 409 });
    raum.spieler.find((s) => s.id === "s1")!.geld = 70_000;
    raum.spieler.find((s) => s.id === "s2")!.leben = 1;
    let now = T0;
    for (let runde = 1; runde <= 8; runde += 1) {
      raum.koffer = "NIETE";
      raum = spieleRunde(raum, now, "ANNEHMEN", lebende(raum).find((s) => s.id !== raum.geberId)!.id);
      const w = weiter(raum, now + 5000);
      raum = w.raum;
      now = w.now;
    }
    expect(raum.phase).toBe("GAME_OVER");
    const res = tvAct(raum, { type: "NOCHMAL" }, now + 1000);
    expect(res.ok).toBe(true);
    const neu = res.raum;
    expect(neu.status).toBe("RUNNING");
    expect(neu.runde).toBe(1);
    expect(neu.phase).toBe("KOFFER_INSIGHT");
    expect(neu.geberId).toBe("s0");
    expect(neu.spielEnde).toBeNull();
    expect(neu.spieler.map((s) => s.id)).toEqual(["s0", "s1", "s2"]);
    for (const s of neu.spieler) {
      expect(s.geld).toBe(75_000);
      expect(s.leben).toBe(2);
      expect(s.ausgeschieden).toBe(false);
      expect(s.statWettEinsatz).toBe(0);
    }
    expect(neu.umschlagDeck).toHaveLength(8);
  });
});

describe("Idempotenz und Sichtschutz", () => {
  it("gleiche actionId wird nur einmal angewendet", () => {
    const raum = startRaum({ n: 3, koffer: "GOLD" });
    const erste = act(raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s1", actionId: "a-1" }, T0 + 100);
    expect(erste.ok).toBe(true);
    const rev = erste.raum.revision;
    const zweite = act(erste.raum, "s0", { type: "WAEHLE_ZIEL", zielId: "s2", actionId: "a-1" }, T0 + 200);
    expect(zweite.ok).toBe(true);
    expect(zweite.raum).toBe(erste.raum);
    expect(zweite.raum.revision).toBe(rev);
    expect(zweite.raum.zielId).toBe("s1");
  });

  it("unbekannte Spieler und falsche Fernseher bekommen keine Sicht und keine Rechte", () => {
    const raum = startRaum({ n: 3 });
    expect(getClientView(raum, "s99", T0)).toBeNull();
    expect(applyAction(raum, { art: "hand", spielerId: "s99" }, { type: "PING" }, T0)).toMatchObject({ ok: false, code: 403 });
    expect(applyAction(raum, { art: "tv", tvId: "tv:fremd" }, { type: "NOCHMAL" }, T0)).toMatchObject({ ok: false, code: 403 });
    expect(applyAction(raum, { art: "hand", spielerId: "s0" }, { type: "START" } as unknown as SmHandAktion, T0)).toMatchObject({ ok: false, code: 400 });
  });
});
