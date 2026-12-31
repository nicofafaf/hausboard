import { describe, expect, it } from "vitest";
import { baueAbendwertung } from "./abend";
import { addPlayer, advance, applyAction, createRoom, getClientView } from "./engine";
import type { SmAkteur, SmHandAktion, SmKoffer, SmRaum, SmTvAktion, SmTvSicht } from "./types";

const T0 = 1_000_000;
const TV: SmAkteur = { art: "tv", tvId: "tv:1" };
const constRng = (): number => 0.5;

function startRaum(n = 3): SmRaum {
  let raum = createRoom("1234", "tv:1", T0);
  for (let i = 0; i < n; i += 1) addPlayer(raum, { id: `s${i}`, name: `S${i}`, istGast: false }, T0);
  raum = applyAction(raum, TV, { type: "SET_SETTINGS", laenge: "BLITZ", edition: "STANDARD" }, T0, constRng).raum;
  return applyAction(raum, TV, { type: "START" }, T0, constRng).raum;
}

function act(raum: SmRaum, spielerId: string, aktion: SmHandAktion, now: number) {
  return applyAction(raum, { art: "hand", spielerId }, aktion, now, constRng);
}

function tvAct(raum: SmRaum, aktion: SmTvAktion, now: number) {
  return applyAction(raum, TV, aktion, now, constRng);
}

function tvSicht(raum: SmRaum): SmTvSicht {
  return getClientView(raum, null, T0) as SmTvSicht;
}

/** Spielt eine Blitz-Partie mit festem Koffer zu Ende (alle nehmen an). */
function spielePartie(raum: SmRaum, koffer: SmKoffer): { raum: SmRaum; now: number } {
  let r = raum;
  let now = T0;
  for (let runde = 1; runde <= 8; runde += 1) {
    r.koffer = koffer;
    const lebende = r.spieler.filter((s) => !s.ausgeschieden).sort((a, b) => a.sitz - b.sitz);
    const geberId = r.geberId!;
    const ziel = lebende.find((s) => s.id !== geberId)!;
    r = act(r, geberId, { type: "WAEHLE_ZIEL", zielId: ziel.id }, now).raum;
    r = act(r, ziel.id, { type: "ZIEL_ANNEHMEN" }, now + 1000).raum;
    let t = now + 2000;
    let guard = 0;
    while (guard++ < 16 && r.phase !== "KOFFER_INSIGHT" && r.phase !== "GAME_OVER") {
      t = Math.max(t, r.phaseEndetAt);
      r = advance(r, t, constRng);
    }
    now = t;
  }
  return { raum: r, now };
}

describe("Schwarzmarkt Abendwertung", () => {
  it("rechnet verdient, ausgegeben, Netto, Siege und besten Handel aus echten Posten", () => {
    const abend = baueAbendwertung({
      partie: 2,
      spieler: [
        { id: "s0", name: "Ada", sitz: 0 },
        { id: "s1", name: "Bene", sitz: 1 },
      ],
      posten: [
        { partie: 1, runde: 1, spielerId: "s0", betrag: 50_000, art: "GOLD", text: "Gold-Koffer", bei: T0 },
        { partie: 1, runde: 1, spielerId: "s1", betrag: -20_000, art: "SEITENWETTE", text: "Seitenwette verloren", bei: T0 },
        { partie: 1, runde: 2, spielerId: "s1", betrag: 25_000, art: "GNADE", text: "Gnade", bei: T0 + 1 },
        { partie: 2, runde: 1, spielerId: "s0", betrag: -10_000, art: "ZEHNT", text: "Zehnt an Bene", bei: T0 + 2 },
        { partie: 2, runde: 1, spielerId: "s1", betrag: 10_000, art: "ZEHNT", text: "Zehnt von allen", bei: T0 + 2 },
      ],
      partien: [
        { nummer: 1, gewinnerId: "s0", gewinnerName: "Ada", grund: "RUNDENLIMIT", bei: T0 + 10 },
      ],
    });
    expect(abend.partie).toBe(2);
    expect(abend.spieler).toEqual([
      { spielerId: "s0", name: "Ada", verdient: 50_000, ausgegeben: 10_000, netto: 40_000, siege: 1 },
      { spielerId: "s1", name: "Bene", verdient: 35_000, ausgegeben: 20_000, netto: 15_000, siege: 0 },
    ]);
    expect(abend.besterHandel).toEqual({
      spielerId: "s0",
      name: "Ada",
      betrag: 50_000,
      text: "Gold-Koffer",
      partie: 1,
      runde: 1,
    });
  });

  it("ein neuer Raum beginnt bei null und nennt keinen besten Handel ohne Posten", () => {
    const abend = baueAbendwertung({
      partie: 0,
      spieler: [{ id: "s0", name: "Ada", sitz: 0 }],
      posten: [],
      partien: [],
    });
    expect(abend.spieler[0]).toEqual({ spielerId: "s0", name: "Ada", verdient: 0, ausgegeben: 0, netto: 0, siege: 0 });
    expect(abend.besterHandel).toBeNull();
  });

  it("die Engine bucht echte Gold-Koffer und trägt die Wertung über „Nochmal“ weiter", () => {
    const frisch = startRaum();
    expect(tvSicht(frisch).abend).toMatchObject({ partie: 1, partien: [], besterHandel: null });
    expect(tvSicht(frisch).abend.spieler.every((s) => s.verdient === 0 && s.ausgegeben === 0 && s.netto === 0)).toBe(true);

    const erste = spielePartie(frisch, "GOLD");
    expect(erste.raum.phase).toBe("GAME_OVER");
    const nachErste = tvSicht(erste.raum).abend;
    expect(nachErste.partie).toBe(1);
    expect(nachErste.partien).toHaveLength(1);
    expect(nachErste.partien[0]).toMatchObject({ nummer: 1, gewinnerId: erste.raum.spielEnde!.gewinnerId });
    const summeVerdient = nachErste.spieler.reduce((sum, s) => sum + s.verdient, 0);
    expect(summeVerdient).toBe(8 * 50_000);
    expect(nachErste.spieler.every((s) => s.ausgegeben === 0 && s.netto === s.verdient)).toBe(true);
    expect(nachErste.besterHandel).toMatchObject({ betrag: 50_000, text: "Gold-Koffer", partie: 1 });

    const nochmal = tvAct(erste.raum, { type: "NOCHMAL" }, erste.now + 1000);
    expect(nochmal.ok).toBe(true);
    const sichtNochmal = tvSicht(nochmal.raum).abend;
    expect(sichtNochmal.partie).toBe(2);
    expect(sichtNochmal.partien).toHaveLength(1);
    expect(sichtNochmal.spieler.reduce((sum, s) => sum + s.verdient, 0)).toBe(8 * 50_000);

    const zweite = spielePartie(nochmal.raum, "GOLD");
    const nachZweite = tvSicht(zweite.raum).abend;
    expect(nachZweite.partie).toBe(2);
    expect(nachZweite.partien).toHaveLength(2);
    expect(nachZweite.spieler.reduce((sum, s) => sum + s.verdient, 0)).toBe(16 * 50_000);

    // Neuer Raum (andere Partie) startet wieder bei null.
    const neuerRaum = startRaum();
    const neu = tvSicht(neuerRaum).abend;
    expect(neu.partie).toBe(1);
    expect(neu.partien).toHaveLength(0);
    expect(neu.spieler.every((s) => s.netto === 0 && s.siege === 0)).toBe(true);
    expect(neu.besterHandel).toBeNull();
  });

  it("die Handy-Sicht trägt dieselbe Abendwertung", () => {
    const raum = startRaum();
    const { raum: ende } = spielePartie(raum, "GOLD");
    const handy = getClientView(ende, "s0", T0) as { abend: SmTvSicht["abend"] };
    expect(handy.abend).toEqual(tvSicht(ende).abend);
  });
});
