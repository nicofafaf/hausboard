/**
 * SCHWARZMARKT – Balancing-Modell (Monte-Carlo über die echte Engine).
 * Kein Spielcode, nur eine ehrliche Rechnung für Spielzeit und
 * Ausscheidungsdruck bei 3, 5 und 8 Spielern in STANDARD und BLITZ.
 *
 * Agenten: Geber wählt nach 3–7 s ein zufälliges Ziel. Das Ziel schiebt mit
 * 55 % zurück (Preis zufällig 10–30 k). Der Geber zahlt dann mit 60 %.
 * Unbeteiligte setzen mit 60 % eine Wette (Einsatz zufällig, Tipp zufällig).
 * Bei Auktionen bietet jede Person mit 65 % ein zufälliges Gebot.
 */
import {
  addPlayer,
  advance,
  applyAction,
  createRoom,
  getClientView,
} from "./engine";
import {
  SM_EINSAETZE,
  type SmAktion,
  type SmLaenge,
  type SmRaum,
  type SmSpieler,
} from "./types";

export interface BalanceErgebnis {
  spieler: number;
  laenge: SmLaenge;
  partien: number;
  rundenSchnitt: number;
  dauerSchnittS: number;
  ausscheidungenSchnitt: number;
  letzterAnteil: number;
  rundenlimitAnteil: number;
  auktionenSchnitt: number;
}

function rngAus(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function lebende(raum: SmRaum): SmSpieler[] {
  return raum.spieler.filter((s) => !s.ausgeschieden).sort((a, b) => a.sitz - b.sitz);
}

function hand(raum: SmRaum, spielerId: string, aktion: SmAktion): SmRaum {
  return applyAction(raum, { art: "hand", spielerId }, aktion, raum.updatedAt, () => 0.5).raum;
}

export function simulierePartie(
  spielerzahl: number,
  laenge: SmLaenge,
  rng: () => number,
): { runden: number; dauerS: number; ausscheidungen: number; letzter: boolean; auktionen: number } {
  const t0 = 1_000_000;
  let raum = createRoom("0001", "tv:sim", t0);
  for (let i = 0; i < spielerzahl; i += 1) {
    addPlayer(raum, { id: `s${i}`, name: `S${i}`, istGast: false }, t0);
  }
  raum = applyAction(raum, { art: "tv", tvId: "tv:sim" }, { type: "SET_SETTINGS", laenge, edition: "STANDARD" }, t0, rng).raum;
  raum = applyAction(raum, { art: "tv", tvId: "tv:sim" }, { type: "START" }, t0, rng).raum;
  let now = t0;
  let auktionen = 0;
  let schritt = 0;
  while (raum.status === "RUNNING" && schritt < 4000) {
    schritt += 1;
    if (raum.phase === "KOFFER_INSIGHT") {
      const warte = 3_000 + rng() * 4_000;
      now += warte;
      raum = advance(raum, now, rng);
      const geberId = raum.geberId;
      const ziele = lebende(raum).filter((s) => s.id !== geberId);
      if (raum.phase === "KOFFER_INSIGHT" && geberId && ziele.length > 0) {
        const ziel = ziele[Math.floor(rng() * ziele.length)];
        raum = hand(raum, geberId, { type: "WAEHLE_ZIEL", zielId: ziel.id });
      }
      continue;
    }
    if (raum.phase === "OFFER_DECISION" && raum.angebot && !raum.reveal) {
      const angebot = raum.angebot;
      // Seitenwetten der Unbeteiligten
      const wetter = raum.spieler.filter((s) => s.id !== raum.geberId && s.id !== raum.zielId);
      for (const w of wetter) {
        if (rng() < 0.6) {
          const einsatz = SM_EINSAETZE[Math.floor(rng() * SM_EINSAETZE.length)];
          const tipp = rng() < 0.5 ? "WAHRHEIT" : "BLUFF";
          const versuch = applyAction(
            raum,
            { art: "hand", spielerId: w.id },
            { type: "SEITENWETTE", tipp, einsatz },
            now,
            rng,
          );
          if (versuch.ok) raum = versuch.raum;
        }
      }
      if (angebot.zielEntscheidung === null && raum.zielId) {
        now += 2_000 + rng() * 4_000;
        if (rng() < 0.55) {
          const preis = 10_000 + Math.floor(rng() * 5) * 5_000;
          raum = hand(raum, raum.zielId, { type: "ZIEL_ZURUECKSCHIEBEN", preis });
        } else {
          raum = hand(raum, raum.zielId, { type: "ZIEL_ANNEHMEN" });
        }
      }
      const nachZiel = raum.angebot;
      if (
        raum.phase === "OFFER_DECISION" &&
        nachZiel?.zielEntscheidung === "ZURUECKSCHIEBEN" &&
        nachZiel.geberEntscheidung === null &&
        raum.geberId
      ) {
        now += 1_500 + rng() * 3_000;
        raum = hand(
          raum,
          raum.geberId,
          rng() < 0.6 ? { type: "GEBER_ZAHLEN" } : { type: "GEBER_ANNEHMEN" },
        );
      }
      if (raum.phase === "OFFER_DECISION") {
        now = Math.max(now, raum.phaseEndetAt);
        raum = advance(raum, now, rng);
      }
      continue;
    }
    if (raum.phase === "AUCTION_ROUND" && raum.auktion && !raum.auktion.ergebnis) {
      auktionen += 1;
      for (const s of raum.spieler) {
        if (rng() < 0.65 && s.geld >= 5_000) {
          const max = Math.min(s.geld, 10_000 + Math.floor(rng() * 8) * 5_000);
          const betrag = Math.max(5_000, Math.floor(max / 5_000) * 5_000);
          const versuch = applyAction(
            raum,
            { art: "hand", spielerId: s.id },
            { type: "GEBOT", betrag },
            now,
            rng,
          );
          if (versuch.ok) raum = versuch.raum;
        }
      }
      now = Math.max(now, raum.phaseEndetAt);
      raum = advance(raum, now, rng);
      continue;
    }
    now = Math.max(now, raum.phaseEndetAt);
    raum = advance(raum, now, rng);
  }
  const sicht = getClientView(raum, null, now);
  const ende = sicht?.spielEnde ?? null;
  return {
    runden: raum.runde,
    dauerS: Math.round((now - t0) / 1000),
    ausscheidungen: raum.spieler.filter((s) => s.ausgeschieden).length,
    letzter: ende?.grund === "LETZTER",
    auktionen,
  };
}

export function balanceTabelle(partien = 400): BalanceErgebnis[] {
  const ergebnisse: BalanceErgebnis[] = [];
  let seed = 0;
  for (const laenge of ["STANDARD", "BLITZ"] as const) {
    for (const spieler of [3, 5, 8]) {
      seed += 1;
      const rng = rngAus(20261228 + seed * 7919);
      let runden = 0;
      let dauer = 0;
      let aus = 0;
      let letzter = 0;
      let limit = 0;
      let auktionen = 0;
      for (let i = 0; i < partien; i += 1) {
        const r = simulierePartie(spieler, laenge, rng);
        runden += r.runden;
        dauer += r.dauerS;
        aus += r.ausscheidungen;
        auktionen += r.auktionen;
        if (r.letzter) letzter += 1;
        else limit += 1;
      }
      ergebnisse.push({
        spieler,
        laenge,
        partien,
        rundenSchnitt: Math.round((runden / partien) * 100) / 100,
        dauerSchnittS: Math.round(dauer / partien),
        ausscheidungenSchnitt: Math.round((aus / partien) * 100) / 100,
        letzterAnteil: Math.round((letzter / partien) * 1000) / 1000,
        rundenlimitAnteil: Math.round((limit / partien) * 1000) / 1000,
        auktionenSchnitt: Math.round((auktionen / partien) * 100) / 100,
      });
    }
  }
  return ergebnisse;
}
