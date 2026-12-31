import { GLUECK_PECH, KARTEN_LABEL, MISSION_LABEL, SYNDIKAT } from "./content";
import {
  advanceDuel,
  applyDuelInput,
  createDuel,
  duelAbschliessen,
  duelSicht,
  zufallsDuell,
} from "./duelle";
import { feldAn, ringFuer } from "./felder";
import {
  KOPFGELD_BOUNTY_BASE,
  KOPFGELD_BOUNTY_MAX,
  KOPFGELD_CHOICE_MS,
  KOPFGELD_COUNTER_MS,
  KOPFGELD_FINALE_MS,
  KOPFGELD_HAND_MAX,
  KOPFGELD_INTERVENTION_MS,
  KOPFGELD_MAX_LOSS_PER_TURN,
  KOPFGELD_MAX_PLAYERS,
  KOPFGELD_MIN_PLAYERS,
  KOPFGELD_ROLL_PROMPT_MS,
  KOPFGELD_ROOM_TTL_MS,
  KOPFGELD_SHIELD_ROUNDS,
  KOPFGELD_STEP_MS,
  KOPFGELD_SUMMARY_MS,
  KONTER_KARTEN,
  OFFENSIVE_KARTEN,
  type AktionsErgebnis,
  type BankRisiko,
  type DuellEingabe,
  type DuellStand,
  type FinaleDurch,
  type FinaleStand,
  type FinaleZeile,
  type KartenAngebot,
  type KopfgeldAkteur,
  type KopfgeldAktion,
  type KopfgeldHandSicht,
  type KopfgeldRaum,
  type KopfgeldSettings,
  type KopfgeldSicht,
  type KopfgeldSpielerEintrag,
  type KopfgeldTvSicht,
  type MissionFortschritt,
  type MissionId,
  type SabotageKarte,
  type Spieler,
} from "./types";
import { KOPFGELD_STANDARD_FIELDS } from "./types";

const MISSIONEN: readonly MissionId[] = [
  "JAEGER",
  "ZOCKER",
  "SCHATTEN",
  "UEBERLEBENDER",
  "DUELLANT",
  "SYNDIKAT_CHEF",
];

const STAKES: Record<BankRisiko, { einsatz: number; gewinn: number; chance: number }> = {
  SICHER: { einsatz: 1, gewinn: 2, chance: 0.5 },
  HOCH: { einsatz: 2, gewinn: 4, chance: 0.4 },
  ALL_IN: { einsatz: 3, gewinn: 6, chance: 0.3 },
};

function leererFortschritt(): MissionFortschritt {
  return {
    arenaSiege: 0,
    bankErfolge: 0,
    sabotageGesetzt: 0,
    sabotageTreffer: 0,
    duelle: 0,
    syndikatAusgeloest: 0,
    trefferUeberlebt: 0,
    kopfgeldGetragen: false,
    kopfgeldAusgezahlt: 0,
  };
}

function kopiere<T>(wert: T): T {
  return JSON.parse(JSON.stringify(wert)) as T;
}

function beruehre(raum: KopfgeldRaum, now: number): void {
  raum.updatedAt = now;
  raum.ablaufAt = now + KOPFGELD_ROOM_TTL_MS;
}

function fuegeEreignis(
  raum: KopfgeldRaum,
  art: string,
  now: number,
  extra: Partial<Pick<import("./types").Ereignis, "spielerId" | "zielId" | "feldIndex" | "wert" | "text">> = {},
): void {
  raum.naechsteFolge += 1;
  raum.letzteEreignisse.push({ folge: raum.naechsteFolge, art, bei: now, ...extra });
  if (raum.letzteEreignisse.length > 40) raum.letzteEreignisse.splice(0, raum.letzteEreignisse.length - 40);
}

function patch<T extends object>(wert: T, teile: Partial<T>): T {
  return Object.assign(wert, teile);
}

void patch;

// ---------------------------------------------------------------------------
// Raum und Lobby
// ---------------------------------------------------------------------------

export function createRoom(code: string, tvId: string, now: number): KopfgeldRaum {
  return {
    version: 1,
    code,
    tvId,
    revision: 1,
    status: "LOBBY",
    settings: { length: "standard", edition: "standard" },
    createdAt: now,
    updatedAt: now,
    ablaufAt: now + KOPFGELD_ROOM_TTL_MS,
    felder: ringFuer("standard"),
    spieler: [],
    aktiverIndex: 0,
    runde: 1,
    phase: null,
    phaseEndetAt: 0,
    zug: null,
    kopfgeld: { traegerId: null, ueberlebteRunden: 0, schild: false },
    sabotageSperreRunde: null,
    duell: null,
    finale: null,
    finaleAusloeserId: null,
    finaleDurch: null,
    schadenDieserZug: {},
    naechsteAngebotNr: 1,
    naechsteFolge: 1,
    letzteEreignisse: [],
    verarbeiteteAktionen: {},
  };
}

export function addPlayer(
  raum: KopfgeldRaum,
  eintrag: KopfgeldSpielerEintrag,
  now: number,
): { ok: boolean; fehler: string | null } {
  if (raum.status !== "LOBBY") return { ok: false, fehler: "Die Runde läuft bereits." };
  const vorhanden = raum.spieler.find((s) => s.id === eintrag.id);
  if (vorhanden) {
    vorhanden.letzteAktionAm = now;
    vorhanden.verbunden = true;
    return { ok: true, fehler: null };
  }
  if (raum.spieler.length >= KOPFGELD_MAX_PLAYERS) return { ok: false, fehler: "Die Lobby ist voll." };
  raum.spieler.push({
    id: eintrag.id,
    name: eintrag.name.slice(0, 20) || "Gast",
    sitz: raum.spieler.length,
    istGast: eintrag.istGast,
    feld: 1,
    chips: 2,
    schlucke: 0,
    hand: [],
    missionId: MISSIONEN[raum.spieler.length % MISSIONEN.length]!,
    missionFortschritt: leererFortschritt(),
    fessel: 0,
    blind: false,
    naechsterBankBonus: false,
    letzteAktionAm: now,
    verbunden: true,
  });
  raum.revision += 1;
  beruehre(raum, now);
  return { ok: true, fehler: null };
}

export function removePlayerBeforeStart(raum: KopfgeldRaum, spielerId: string, now: number): boolean {
  if (raum.status !== "LOBBY") {
    const s = raum.spieler.find((p) => p.id === spielerId);
    if (s) {
      s.verbunden = false;
      s.letzteAktionAm = now;
      raum.revision += 1;
      beruehre(raum, now);
      return true;
    }
    return false;
  }
  const index = raum.spieler.findIndex((s) => s.id === spielerId);
  if (index < 0) return false;
  raum.spieler.splice(index, 1);
  raum.spieler.forEach((s, i) => {
    s.sitz = i;
  });
  raum.revision += 1;
  beruehre(raum, now);
  return true;
}

export function setSettings(raum: KopfgeldRaum, settings: KopfgeldSettings, now: number): { ok: boolean; fehler: string | null } {
  if (raum.status !== "LOBBY") return { ok: false, fehler: "Die Einstellungen sind fest." };
  if (settings.length !== "standard" && settings.length !== "blitz") return { ok: false, fehler: "Diese Länge gibt es nicht." };
  if (settings.edition !== "standard" && settings.edition !== "trink") return { ok: false, fehler: "Diese Edition gibt es nicht." };
  raum.settings = { length: settings.length, edition: settings.edition };
  raum.revision += 1;
  beruehre(raum, now);
  return { ok: true, fehler: null };
}

function missionenMischen(rng: () => number): MissionId[] {
  const liste = [...MISSIONEN];
  for (let i = liste.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [liste[i], liste[j]] = [liste[j]!, liste[i]!];
  }
  return liste;
}

function spielZuruecksetzen(raum: KopfgeldRaum, now: number, rng: () => number): void {
  const missionen = missionenMischen(rng);
  raum.felder = ringFuer(raum.settings.length);
  raum.spieler.forEach((s, index) => {
    s.feld = 1;
    s.chips = 2;
    s.schlucke = 0;
    s.hand = [];
    s.missionId = missionen[index % missionen.length]!;
    s.missionFortschritt = leererFortschritt();
    s.fessel = 0;
    s.blind = false;
    s.naechsterBankBonus = false;
    s.letzteAktionAm = now;
    s.verbunden = true;
  });
  raum.status = "RUNNING";
  raum.aktiverIndex = 0;
  raum.runde = 1;
  raum.kopfgeld = { traegerId: null, ueberlebteRunden: 0, schild: false };
  raum.sabotageSperreRunde = null;
  raum.duell = null;
  raum.finale = null;
  raum.finaleAusloeserId = null;
  raum.finaleDurch = null;
  raum.schadenDieserZug = {};
  raum.naechsteAngebotNr = 1;
  raum.letzteEreignisse = [];
  starteZug(raum, 0, now);
  fuegeEreignis(raum, "START", now, { text: "Der Ring öffnet sich." });
  raum.revision += 1;
  beruehre(raum, now);
}

export function startGame(raum: KopfgeldRaum, now: number, rng: () => number): { ok: boolean; fehler: string | null } {
  if (raum.status !== "LOBBY") return { ok: false, fehler: "Die Runde läuft bereits." };
  if (raum.spieler.length < KOPFGELD_MIN_PLAYERS) return { ok: false, fehler: "Es braucht mindestens zwei Spieler." };
  if (raum.spieler.length > KOPFGELD_MAX_PLAYERS) return { ok: false, fehler: "Es sind höchstens sechs Spieler." };
  spielZuruecksetzen(raum, now, rng);
  return { ok: true, fehler: null };
}

export function restartGame(raum: KopfgeldRaum, now: number, rng: () => number): { ok: boolean; fehler: string | null } {
  if (raum.status !== "FINAL") return { ok: false, fehler: "Noch ist die Runde nicht zu Ende." };
  if (raum.spieler.length < KOPFGELD_MIN_PLAYERS) return { ok: false, fehler: "Es braucht mindestens zwei Spieler." };
  spielZuruecksetzen(raum, now, rng);
  return { ok: true, fehler: null };
}

function aktiverSpieler(raum: KopfgeldRaum): Spieler | null {
  return raum.spieler[raum.aktiverIndex] ?? null;
}

function spielerNachId(raum: KopfgeldRaum, id: string | null | undefined): Spieler | null {
  if (!id) return null;
  return raum.spieler.find((s) => s.id === id) ?? null;
}

function naechsterIndex(raum: KopfgeldRaum, index: number): number {
  return raum.spieler.length === 0 ? 0 : (index + 1) % raum.spieler.length;
}

// ---------------------------------------------------------------------------
// Kopfgeld
// ---------------------------------------------------------------------------

export function alleinFuehrend(raum: KopfgeldRaum): Spieler | null {
  if (raum.spieler.length === 0) return null;
  const sortiert = [...raum.spieler].sort((a, b) => b.feld - a.feld || b.chips - a.chips || a.sitz - b.sitz);
  const top = sortiert[0]!;
  if (top.feld < 3) return null;
  const zweiter = sortiert[1];
  if (zweiter && zweiter.feld === top.feld && zweiter.chips === top.chips) return null;
  return top;
}

export function kopfgeldWert(raum: KopfgeldRaum): number {
  if (!raum.kopfgeld.traegerId) return 0;
  return Math.min(KOPFGELD_BOUNTY_MAX, KOPFGELD_BOUNTY_BASE + raum.kopfgeld.ueberlebteRunden);
}

/** Setzt Träger, Rundenstand und Schild neu. Bei rundenEnde zählt eine überlebte volle Runde. */
export function pruefeKopfgeld(raum: KopfgeldRaum, now: number, rundenEnde: boolean): void {
  const leader = alleinFuehrend(raum);
  if (!leader) {
    if (raum.kopfgeld.traegerId) {
      raum.kopfgeld = { traegerId: null, ueberlebteRunden: 0, schild: false };
      fuegeEreignis(raum, "KOPFGELD_WEG", now, { text: "Das Kopfgeld ruht." });
    }
    return;
  }
  if (raum.kopfgeld.traegerId !== leader.id) {
    raum.kopfgeld = { traegerId: leader.id, ueberlebteRunden: 0, schild: false };
    leader.missionFortschritt.kopfgeldGetragen = true;
    fuegeEreignis(raum, "KOPFGELD", now, {
      spielerId: leader.id,
      zielId: leader.id,
      wert: kopfgeldWert(raum),
      text: `${leader.name} trägt das Kopfgeld.`,
    });
    return;
  }
  if (!rundenEnde) return;
  const alt = raum.kopfgeld.ueberlebteRunden;
  if (alt < KOPFGELD_SHIELD_ROUNDS) raum.kopfgeld.ueberlebteRunden = (alt + 1) as 0 | 1 | 2 | 3;
  if (raum.kopfgeld.ueberlebteRunden === KOPFGELD_SHIELD_ROUNDS && !raum.kopfgeld.schild) {
    raum.kopfgeld.schild = true;
    fuegeEreignis(raum, "SCHILD", now, {
      spielerId: leader.id,
      text: `${leader.name} ist drei Runden geschützt.`,
    });
  } else if (raum.kopfgeld.ueberlebteRunden !== alt) {
    fuegeEreignis(raum, "KOPFGELD", now, {
      spielerId: leader.id,
      wert: kopfgeldWert(raum),
      text: `Kopfgeld auf ${leader.name}: ${kopfgeldWert(raum)} Felder.`,
    });
  }
}

function setzeFinaleAusloeser(raum: KopfgeldRaum, spielerId: string, durch: FinaleDurch, now: number): void {
  if (raum.finaleAusloeserId) return;
  const s = spielerNachId(raum, spielerId);
  if (!s || s.feld < raum.felder.length) return;
  raum.finaleAusloeserId = spielerId;
  raum.finaleDurch = durch;
  fuegeEreignis(raum, "ZIEL", now, { spielerId, feldIndex: s.feld, text: `${s.name} erreicht den Tresor.` });
}

/** Zahlt das Kopfgeld an den Angreifer aus. Der alte Träger verliert Marke und Schild. */
export function zahleKopfgeld(raum: KopfgeldRaum, angreifer: Spieler, now: number, durch: "SABOTAGE" | "DUELL" = "SABOTAGE"): number {
  const traeger = spielerNachId(raum, raum.kopfgeld.traegerId);
  if (!traeger || traeger.id === angreifer.id) return 0;
  const wert = kopfgeldWert(raum);
  if (wert <= 0) return 0;
  traeger.missionFortschritt.trefferUeberlebt += 1;
  if (raum.settings.edition === "trink") traeger.schlucke += wert;
  angreifer.feld = Math.min(raum.felder.length, angreifer.feld + wert);
  angreifer.missionFortschritt.kopfgeldAusgezahlt += wert;
  raum.kopfgeld = { traegerId: null, ueberlebteRunden: 0, schild: false };
  fuegeEreignis(raum, "KOPFGELD_AUSZAHLUNG", now, {
    spielerId: angreifer.id,
    zielId: traeger.id,
    wert,
    text: `${angreifer.name} kassiert ${wert} Felder Kopfgeld von ${traeger.name}.`,
  });
  if (angreifer.feld >= raum.felder.length) setzeFinaleAusloeser(raum, angreifer.id, durch, now);
  return wert;
}

// ---------------------------------------------------------------------------
// Schaden, Chips, Karten
// ---------------------------------------------------------------------------

function freiesVerlustBudget(raum: KopfgeldRaum, spieler: Spieler): number {
  return Math.max(0, KOPFGELD_MAX_LOSS_PER_TURN - (raum.schadenDieserZug[spieler.id] ?? 0));
}

/** Verliert Felder, nie unter 1 und nie mehr als 4 je Zug. Gibt den echten Verlust zurück. */
export function wendeVerlustAn(raum: KopfgeldRaum, spieler: Spieler, menge: number, now: number): number {
  void now;
  const budget = freiesVerlustBudget(raum, spieler);
  const moeglich = Math.max(0, spieler.feld - 1);
  const echt = Math.max(0, Math.min(Math.floor(menge), budget, moeglich));
  spieler.feld -= echt;
  raum.schadenDieserZug[spieler.id] = (raum.schadenDieserZug[spieler.id] ?? 0) + echt;
  return echt;
}

function bewegeVor(raum: KopfgeldRaum, spieler: Spieler, menge: number): number {
  const alt = spieler.feld;
  spieler.feld = Math.min(raum.felder.length, spieler.feld + Math.max(0, Math.floor(menge)));
  return spieler.feld - alt;
}

function zieheKarte(raum: KopfgeldRaum, spieler: Spieler, rng: () => number, now: number): SabotageKarte {
  const alle: SabotageKarte[] = ["SPIEGEL", "ZOLL", "FESSEL", "SCHILD", "TAUSCH", "BLINDER_WURF", "DOPPELDRUCK", "ZIELWECHSEL"];
  const karte = alle[Math.floor(rng() * alle.length) % alle.length]!;
  if (spieler.hand.length >= KOPFGELD_HAND_MAX) spieler.hand.shift();
  spieler.hand.push(karte);
  fuegeEreignis(raum, "KARTE", now, { spielerId: spieler.id, text: `${spieler.name} zieht eine Karte.` });
  void KARTEN_LABEL;
  return karte;
}

function tauschMission(raum: KopfgeldRaum, a: Spieler, b: Spieler): void {
  const alt = a.missionId;
  a.missionId = b.missionId;
  b.missionId = alt;
  a.missionFortschritt = leererFortschritt();
  b.missionFortschritt = leererFortschritt();
  void raum;
}

function kannTausch(quelle: Spieler, ziel: Spieler): boolean {
  return quelle.feld >= 6 && ziel.feld >= 6 && ziel.feld > quelle.feld;
}

/** TAUSCH: Angreifer springt auf das Zielfeld, das Ziel fällt höchstens 4 Felder. */
function wendeTauschAn(raum: KopfgeldRaum, quelle: Spieler, ziel: Spieler): number {
  const altQuelle = quelle.feld;
  const altZiel = ziel.feld;
  if (altZiel <= altQuelle) return 0;
 quelle.feld = altZiel;
  const budget = freiesVerlustBudget(raum, ziel);
  const verlust = Math.min(KOPFGELD_MAX_LOSS_PER_TURN, altZiel - altQuelle, budget, Math.max(0, altZiel - 1));
  ziel.feld = Math.max(1, altZiel - verlust);
  raum.schadenDieserZug[ziel.id] = (raum.schadenDieserZug[ziel.id] ?? 0) + verlust;
  return verlust;
}

function fastTausch(raum: KopfgeldRaum, a: Spieler, b: Spieler): void {
  if (a.feld === b.feld) return;
  const hoch = a.feld > b.feld ? a : b;
  const tief = hoch.id === a.id ? b : a;
  const altHoch = hoch.feld;
  const altTief = tief.feld;
  const budget = freiesVerlustBudget(raum, hoch);
  const verlust = Math.min(KOPFGELD_MAX_LOSS_PER_TURN, altHoch - altTief, budget, Math.max(0, altHoch - 1));
  hoch.feld = Math.max(1, altHoch - verlust);
  raum.schadenDieserZug[hoch.id] = (raum.schadenDieserZug[hoch.id] ?? 0) + verlust;
  tief.feld = altHoch;
  void raum;
}

// ---------------------------------------------------------------------------
// Feldereignisse
// ---------------------------------------------------------------------------

function wendeSyndikatAn(raum: KopfgeldRaum, eintragId: string, now: number, rng: () => number): void {
  if (eintragId === "OFFENE_KASSE") {
    for (const s of raum.spieler) s.chips += 1;
  } else if (eintragId === "STURM") {
    for (const s of raum.spieler) s.feld = Math.min(raum.felder.length - 1, s.feld + 1);
  } else if (eintragId === "ZOLLRUNDE") {
    for (const s of raum.spieler) {
      if (s.chips >= 3) s.chips -= 1;
      else s.chips += 1;
    }
  } else if (eintragId === "SABOTAGE_MARKT") {
    for (const s of raum.spieler) if (s.hand.length < KOPFGELD_HAND_MAX) zieheKarte(raum, s, rng, now);
  } else if (eintragId === "RUECKSCHLAG") {
    for (const s of raum.spieler) wendeVerlustAn(raum, s, 1, now);
  } else if (eintragId === "DOPPELTE_CHANCE") {
    for (const s of raum.spieler) s.naechsterBankBonus = true;
  } else if (eintragId === "RUHIGE_HAND") {
    for (const s of raum.spieler) {
      s.fessel = 0;
      s.blind = false;
    }
  }
  // KOPFGELD_FIEBER wirkt allein über die anschließende Kopfgeld-Prüfung.
  pruefeKopfgeld(raum, now, false);
}

function wendeGlueckPechAn(raum: KopfgeldRaum, active: Spieler, eintragId: string, now: number, rng: () => number): void {
  const wuerfel = () => 1 + Math.floor(rng() * 6);
  if (eintragId === "TAUSCH_MIT_LETZTEM") {
    const andere = raum.spieler.filter((s) => s.id !== active.id).sort((a, b) => a.feld - b.feld || a.chips - b.chips || b.sitz - a.sitz);
    if (andere[0]) fastTausch(raum, active, andere[0]);
    pruefeKopfgeld(raum, now, false);
  } else if (eintragId === "BONUSWURF") {
    const w = wuerfel();
    const von = active.feld;
    const ziel = Math.min(raum.felder.length, von + w);
    const schritte = ziel - von;
    const ankunftAt = now + 500 + schritte * KOPFGELD_STEP_MS;
    if (raum.zug?.aufloesung) {
      raum.zug.aufloesung.bonus = { von, ziel, schritte, gestartetAt: now, ankunftAt, angekommen: false };
      raum.zug.aufloesung.endetAt = ankunftAt + 800;
      raum.phaseEndetAt = ankunftAt + 800;
    }
    fuegeEreignis(raum, "BONUSWURF", now, { spielerId: active.id, wert: w, text: `Bonuswurf: ${w}.` });
  } else if (eintragId === "KOPFGELD_PLUS") {
    pruefeKopfgeld(raum, now, false);
    if (raum.kopfgeld.traegerId) {
      const alt = raum.kopfgeld.ueberlebteRunden;
      if (alt < KOPFGELD_SHIELD_ROUNDS) raum.kopfgeld.ueberlebteRunden = (alt + 1) as 0 | 1 | 2 | 3;
      if (raum.kopfgeld.ueberlebteRunden === KOPFGELD_SHIELD_ROUNDS) raum.kopfgeld.schild = true;
      fuegeEreignis(raum, "KOPFGELD", now, { spielerId: raum.kopfgeld.traegerId, wert: kopfgeldWert(raum), text: `Kopfgeld steigt auf ${kopfgeldWert(raum)}.` });
    }
  } else if (eintragId === "CHIP_SEGEN") {
    active.chips += 1;
    pruefeKopfgeld(raum, now, false);
  } else if (eintragId === "KARTEN_FUND") {
    zieheKarte(raum, active, rng, now);
  } else if (eintragId === "KURZER_RUECKZUG") {
    wendeVerlustAn(raum, active, 2, now);
    pruefeKopfgeld(raum, now, false);
  } else if (eintragId === "ALLE_VOR") {
    for (const s of raum.spieler) s.feld = Math.min(raum.felder.length - 1, s.feld + 1);
    pruefeKopfgeld(raum, now, false);
  } else if (eintragId === "STEUERABGABE" || eintragId === "ARMER_FUEHRER") {
    const maxFeld = Math.max(...raum.spieler.map((s) => s.feld));
    const fuehrende = raum.spieler.filter((s) => s.feld === maxFeld);
    for (const s of fuehrende) {
      if (eintragId === "STEUERABGABE") {
        if (s.chips > 0) s.chips -= 1;
        else wendeVerlustAn(raum, s, 1, now);
      } else {
        wendeVerlustAn(raum, s, 1, now);
      }
    }
    pruefeKopfgeld(raum, now, false);
  } else if (eintragId === "LETZTER_ZIEHT") {
    const letzter = [...raum.spieler].sort((a, b) => a.feld - b.feld || a.chips - b.chips || b.sitz - a.sitz)[0];
    if (letzter) zieheKarte(raum, letzter, rng, now);
  } else if (eintragId === "DOPPELTER_BANKGEWINN") {
    active.naechsterBankBonus = true;
  } else if (eintragId === "TAUSCH_MIT_FUEHRENDEM") {
    const fuehrend = [...raum.spieler].sort((a, b) => b.feld - a.feld || b.chips - a.chips || a.sitz - b.sitz)[0];
    if (!fuehrend || fuehrend.id === active.id) active.chips += 1;
    else fastTausch(raum, active, fuehrend);
    pruefeKopfgeld(raum, now, false);
  } else if (eintragId === "STILLE_STUNDE") {
    raum.sabotageSperreRunde = raum.runde + 1;
  } else if (eintragId === "FRISCHER_WURF") {
    if (active.fessel > 0 || active.blind) {
      active.fessel = 0;
      active.blind = false;
    } else {
      active.chips += 1;
    }
  } else if (eintragId === "KARTEN_TEILUNG") {
    for (const s of raum.spieler) if (s.hand.length < KOPFGELD_HAND_MAX) zieheKarte(raum, s, rng, now);
  }
}

// ---------------------------------------------------------------------------
// Sabotage
// ---------------------------------------------------------------------------

function kartenName(karte: SabotageKarte): string {
  return KARTEN_LABEL[karte];
}

/**
 * Wendet eine offensive Karte an. Schutz, Schaden, Mission, Kopfgeld und
 * Trink-Zähler liegen vollständig hier auf dem Server.
 */
function wendeKarteAn(
  raum: KopfgeldRaum,
  karte: SabotageKarte,
  quelle: Spieler,
  ziel: Spieler,
  now: number,
  rng: () => number,
): void {
  // Automatischer Schild schützt den Träger vor dem nächsten Kopfgeldverlust.
  if (raum.kopfgeld.traegerId === ziel.id && raum.kopfgeld.schild) {
    raum.kopfgeld.schild = false;
    raum.kopfgeld.ueberlebteRunden = 0;
    fuegeEreignis(raum, "SCHILD", now, { spielerId: ziel.id, text: `${ziel.name} Schild hält.` });
    return;
  }
  const warTraeger = raum.kopfgeld.traegerId === ziel.id;
  const trink = raum.settings.edition === "trink";
  quelle.missionFortschritt.sabotageGesetzt += 1;
  quelle.missionFortschritt.sabotageTreffer += 1;
  ziel.missionFortschritt.trefferUeberlebt += 1;

  if (karte === "ZOLL") {
    if (ziel.chips > 0) ziel.chips -= 1;
    else wendeVerlustAn(raum, ziel, 1, now);
    if (trink) ziel.schlucke += 1;
  } else if (karte === "FESSEL") {
    wendeVerlustAn(raum, ziel, 1, now);
    ziel.fessel = 2;
    if (trink) ziel.schlucke += 1;
  } else if (karte === "DOPPELDRUCK") {
    wendeVerlustAn(raum, ziel, 2, now);
    if (trink) ziel.schlucke += 2;
  } else if (karte === "BLINDER_WURF") {
    ziel.blind = true;
    if (trink) ziel.schlucke += 2;
  } else if (karte === "ZIELWECHSEL") {
    tauschMission(raum, quelle, ziel);
    if (trink) ziel.schlucke += 2;
  } else if (karte === "TAUSCH") {
    wendeTauschAn(raum, quelle, ziel);
    if (trink) ziel.schlucke += 2;
  }

  fuegeEreignis(raum, "SABOTAGE", now, {
    spielerId: quelle.id,
    zielId: ziel.id,
    wert: kartenName(karte),
    text: `${quelle.name} setzt ${kartenName(karte)} gegen ${ziel.name} ein.`,
  });

  if (warTraeger && karte !== "TAUSCH") {
    zahleKopfgeld(raum, quelle, now, "SABOTAGE");
  }
  pruefeKopfgeld(raum, now, false);
  void rng;
}

function beendeAngebot(raum: KopfgeldRaum, angebot: KartenAngebot, now: number, rng: () => number, konterKarte?: SabotageKarte): void {
  const quelle = spielerNachId(raum, angebot.quelleId);
  const ziel = spielerNachId(raum, angebot.zielId);
  if (quelle && ziel) {
    if (konterKarte === "SCHILD") {
      fuegeEreignis(raum, "GESCHILDET", now, { spielerId: ziel.id, zielId: quelle.id, wert: angebot.karte, text: `${ziel.name} blockt ${kartenName(angebot.karte)}.` });
    } else if (konterKarte === "SPIEGEL") {
      fuegeEreignis(raum, "GESPIEGELT", now, { spielerId: ziel.id, zielId: quelle.id, wert: angebot.karte, text: `${ziel.name} spiegelt ${kartenName(angebot.karte)}.` });
      wendeKarteAn(raum, angebot.karte, ziel, quelle, now, rng);
      if (quelle.feld >= raum.felder.length) setzeFinaleAusloeser(raum, quelle.id, "SABOTAGE", now);
      if (ziel.feld >= raum.felder.length) setzeFinaleAusloeser(raum, ziel.id, "SABOTAGE", now);
    } else {
      wendeKarteAn(raum, angebot.karte, quelle, ziel, now, rng);
      if (quelle.feld >= raum.felder.length) setzeFinaleAusloeser(raum, quelle.id, "SABOTAGE", now);
      if (ziel.feld >= raum.felder.length) setzeFinaleAusloeser(raum, ziel.id, "SABOTAGE", now);
    }
  }
  if (!raum.zug) return;
  raum.zug.fenster.konter = null;
  if (raum.finaleAusloeserId) {
    starteFinalePhase(raum, now);
    return;
  }
  const rest = Math.max(0, angebot.restMs);
  if (rest > 0) {
    raum.zug.fenster.endetAt = now + rest;
    raum.zug.fenster.restMs = rest;
    raum.phase = "INTERVENTION_WINDOW";
    raum.phaseEndetAt = now + rest;
  } else {
    schliesseFenster(raum, now);
  }
}

function schliesseFenster(raum: KopfgeldRaum, now: number): void {
  if (!raum.zug) return;
  raum.zug.fenster.offen = false;
  raum.zug.fenster.konter = null;
  raum.zug.fenster.restMs = 0;
  raum.zug.wurf = null;
  raum.phase = "ROLL_AND_MOVE";
  raum.phaseEndetAt = now + KOPFGELD_ROLL_PROMPT_MS;
}

// ---------------------------------------------------------------------------
// Zug, Würfel, Feldauflösung
// ---------------------------------------------------------------------------

function starteZug(raum: KopfgeldRaum, index: number, now: number): void {
  raum.aktiverIndex = index;
  const p = aktiverSpieler(raum);
  raum.schadenDieserZug = {};
  for (const s of raum.spieler) raum.schadenDieserZug[s.id] = 0;
  raum.zug = {
    spielerId: p?.id ?? "",
    startAt: now,
    fenster: { offen: false, endetAt: 0, restMs: 0, angebote: 0, gespielte: {}, konter: null },
    wurf: null,
    aufloesung: null,
  };
  raum.duell = null;
  raum.phase = "TURN_START";
  raum.phaseEndetAt = now + 250;
}

function starteZusammenfassung(raum: KopfgeldRaum, now: number): void {
  raum.phase = "ROUND_SUMMARY";
  raum.phaseEndetAt = now + KOPFGELD_SUMMARY_MS;
  raum.zug = null;
  raum.duell = null;
  if (raum.aktiverIndex === raum.spieler.length - 1) {
    pruefeKopfgeld(raum, now, true);
  }
}

function starteFinalePhase(raum: KopfgeldRaum, now: number): void {
  raum.phase = "FIELD_RESOLVE";
  raum.duell = null;
  if (!raum.zug) {
    const p = aktiverSpieler(raum);
    raum.zug = {
      spielerId: p?.id ?? "",
      startAt: now,
      fenster: { offen: false, endetAt: 0, restMs: 0, angebote: 0, gespielte: {}, konter: null },
      wurf: null,
      aufloesung: null,
    };
  }
  raum.zug.fenster.konter = null;
  raum.zug.fenster.offen = false;
  raum.zug.wurf = null;
  raum.zug.aufloesung = {
    feldIndex: raum.felder.length,
    typ: "ZIEL",
    schritt: "EREIGNIS",
    endetAt: now + 1200,
  };
  raum.phaseEndetAt = now + 1200;
}

function oeffneFensterOderWurf(raum: KopfgeldRaum, now: number): void {
  if (!raum.zug) return;
  const p = aktiverSpieler(raum);
  if (!p) return;
  const offensive = raum.spieler.some((s) => s.hand.some((k) => OFFENSIVE_KARTEN.includes(k)));
  const gesperrt = raum.sabotageSperreRunde === raum.runde;
  raum.zug.startAt = now;
  if (offensive && !gesperrt) {
    raum.zug.fenster = {
      offen: true,
      endetAt: now + KOPFGELD_INTERVENTION_MS,
      restMs: KOPFGELD_INTERVENTION_MS,
      angebote: 0,
      gespielte: {},
      konter: null,
    };
    raum.phase = "INTERVENTION_WINDOW";
    raum.phaseEndetAt = now + KOPFGELD_INTERVENTION_MS;
  } else {
    raum.zug.fenster = { offen: false, endetAt: 0, restMs: 0, angebote: 0, gespielte: {}, konter: null };
    raum.zug.wurf = null;
    raum.phase = "ROLL_AND_MOVE";
    raum.phaseEndetAt = now + KOPFGELD_ROLL_PROMPT_MS;
  }
}

function wuerfle(
  raum: KopfgeldRaum,
  now: number,
  rng: () => number,
  erzwinge = false,
): { ok: boolean; fehler: string | null } {
  const p = aktiverSpieler(raum);
  if (!p || !raum.zug) return { ok: false, fehler: "Der Zug fehlt." };
  if (raum.phase !== "ROLL_AND_MOVE" || raum.zug.wurf) return { ok: false, fehler: "Jetzt wird nicht gewürfelt." };
  if (!erzwinge && now > raum.phaseEndetAt + 50) return { ok: false, fehler: "Die Würfelzeit ist vorbei." };
  const roh = (1 + Math.floor(rng() * 6)) as 1 | 2 | 3 | 4 | 5 | 6;
  let effektiv = roh;
  if (p.fessel > 0) effektiv = Math.max(1, effektiv - p.fessel) as 1 | 2 | 3 | 4 | 5 | 6;
  const blind = p.blind;
  p.fessel = 0;
  p.blind = false;
  const von = p.feld;
  const ziel = Math.min(raum.felder.length, von + effektiv);
  const schritte = ziel - von;
  const ankunftAt = now + 500 + schritte * KOPFGELD_STEP_MS;
  raum.zug.wurf = {
    wert: roh,
    effektiv,
    von,
    ziel,
    schritte,
    blind,
    gestartetAt: now,
    ankunftAt,
  };
  raum.phaseEndetAt = ankunftAt;
  fuegeEreignis(raum, "WURF", now, { spielerId: p.id, wert: blind ? 0 : roh, text: blind ? "Blinder Wurf." : `${p.name} würfelt ${roh}.` });
  return { ok: true, fehler: null };
}

function landeAufFeld(raum: KopfgeldRaum, p: Spieler, now: number, rng: () => number): void {
  if (!raum.zug) return;
  const feldIndex = p.feld;
  const typ = feldAn(raum, feldIndex);
  raum.phase = "FIELD_RESOLVE";
  raum.zug.wurf = null;
  raum.zug.aufloesung = { feldIndex, typ, schritt: "EFFEKT", endetAt: now + 900 };

  if (feldIndex >= raum.felder.length || typ === "ZIEL") {
    setzeFinaleAusloeser(raum, p.id, raum.finaleDurch ?? "ZIEL", now);
    if (!raum.finaleAusloeserId) {
      raum.finaleAusloeserId = p.id;
      raum.finaleDurch = "ZIEL";
    }
    raum.zug.aufloesung = { feldIndex, typ: "ZIEL", schritt: "EREIGNIS", endetAt: now + 1200 };
    raum.phaseEndetAt = now + 1200;
    return;
  }

  if (typ === "TRESOR") {
    p.chips += 1;
    fuegeEreignis(raum, "TRESOR", now, { spielerId: p.id, feldIndex, text: `${p.name} nimmt einen Gold-Chip.` });
    raum.zug.aufloesung.endetAt = now + 900;
    raum.phaseEndetAt = now + 900;
    pruefeKopfgeld(raum, now, false);
  } else if (typ === "START") {
    raum.zug.aufloesung.endetAt = now + 700;
    raum.phaseEndetAt = now + 700;
  } else if (typ === "VERRAT") {
    zieheKarte(raum, p, rng, now);
    raum.zug.aufloesung.endetAt = now + 1000;
    raum.phaseEndetAt = now + 1000;
  } else if (typ === "ARENA") {
    raum.zug.aufloesung.schritt = "ARENA_WAHL";
    raum.zug.aufloesung.endetAt = now + KOPFGELD_CHOICE_MS;
    raum.phaseEndetAt = now + KOPFGELD_CHOICE_MS;
    fuegeEreignis(raum, "ARENA", now, { spielerId: p.id, feldIndex, text: `${p.name} sucht einen Gegner.` });
  } else if (typ === "BANK") {
    raum.zug.aufloesung.schritt = "BANK_WAHL";
    raum.zug.aufloesung.endetAt = now + KOPFGELD_CHOICE_MS;
    raum.phaseEndetAt = now + KOPFGELD_CHOICE_MS;
    fuegeEreignis(raum, "BANK", now, { spielerId: p.id, feldIndex, text: `${p.name} geht zur Bank.` });
  } else if (typ === "SYNDIKAT") {
    const eintrag = SYNDIKAT[Math.floor(rng() * SYNDIKAT.length) % SYNDIKAT.length]!;
    p.missionFortschritt.syndikatAusgeloest += 1;
    raum.zug.aufloesung.eventId = eintrag.id;
    wendeSyndikatAn(raum, eintrag.id, now, rng);
    raum.zug.aufloesung.schritt = "EREIGNIS";
    raum.zug.aufloesung.endetAt = now + 1800;
    raum.phaseEndetAt = now + 1800;
    fuegeEreignis(raum, "SYNDIKAT", now, { spielerId: p.id, feldIndex, wert: eintrag.id, text: eintrag.text });
  } else if (typ === "GLUECK_PECH") {
    const eintrag = GLUECK_PECH[Math.floor(rng() * GLUECK_PECH.length) % GLUECK_PECH.length]!;
    raum.zug.aufloesung.eventId = eintrag.id;
    raum.zug.aufloesung.schritt = "EREIGNIS";
    raum.zug.aufloesung.endetAt = now + 1800;
    raum.phaseEndetAt = now + 1800;
    fuegeEreignis(raum, "GLUECK_PECH", now, { spielerId: p.id, feldIndex, wert: eintrag.id, text: eintrag.text });
    wendeGlueckPechAn(raum, p, eintrag.id, now, rng);
    if (raum.zug.aufloesung) raum.phaseEndetAt = raum.zug.aufloesung.endetAt;
  }
}

function wendeBankAn(raum: KopfgeldRaum, p: Spieler, risiko: BankRisiko | null, now: number, rng: () => number): boolean {
  if (!raum.zug?.aufloesung) return false;
  const aufloesung = raum.zug.aufloesung;
  if (aufloesung.schritt !== "BANK_WAHL" || aufloesung.endetAt < now) {
    // Abgelaufen: kein Einsatz.
  }
  if (!risiko) {
    aufloesung.schritt = "FERTIG";
    aufloesung.bankErgebnis = "KEIN_EINSATZ";
    aufloesung.endetAt = now + 700;
    raum.phaseEndetAt = now + 700;
    return true;
  }
  const stufe = STAKES[risiko];
  if (p.chips < stufe.einsatz) return false;
  aufloesung.schritt = "FERTIG";
  aufloesung.bankRisiko = risiko;
  aufloesung.endetAt = now + 1500;
  raum.phaseEndetAt = now + 1500;
  const gewonnen = rng() < stufe.chance;
  if (gewonnen) {
    const bonus = p.naechsterBankBonus ? 2 : 0;
    p.naechsterBankBonus = false;
    p.chips += stufe.gewinn + bonus;
    p.missionFortschritt.bankErfolge += 1;
    aufloesung.bankErgebnis = "GEWINN";
    fuegeEreignis(raum, "BANK_GEWINN", now, {
      spielerId: p.id,
      wert: stufe.gewinn + bonus,
      text: `${p.name} gewinnt ${stufe.gewinn + bonus} Chips bei der Bank.`,
    });
  } else {
    aufloesung.bankErgebnis = "VERLUST";
    if (raum.settings.edition === "trink") p.schlucke += stufe.einsatz;
    else p.chips -= stufe.einsatz;
    fuegeEreignis(raum, "BANK_VERLUST", now, {
      spielerId: p.id,
      wert: stufe.einsatz,
      text: `${p.name} verliert ${stufe.einsatz} ${raum.settings.edition === "trink" ? "Schlucke" : "Chips"} bei der Bank.`,
    });
  }
  if (risiko === "ALL_IN") pruefeKopfgeld(raum, now, false);
  return true;
}

function starteDuell(raum: KopfgeldRaum, zielId: string, now: number, rng: () => number): void {
  const p = aktiverSpieler(raum);
  const ziel = spielerNachId(raum, zielId);
  if (!p || !ziel || p.id === ziel.id) return;
  const id = zufallsDuell(rng);
  raum.duell = createDuel(id, p.id, ziel.id, now, rng);
  raum.phase = "MINIGAME_ACTIVE";
  raum.phaseEndetAt = raum.duell.inputStartAt;
  if (raum.zug?.aufloesung) {
    raum.zug.aufloesung.schritt = "FERTIG";
    raum.zug.aufloesung.arenaZielId = ziel.id;
  }
  fuegeEreignis(raum, "DUELL_START", now, {
    spielerId: p.id,
    zielId: ziel.id,
    wert: id,
    text: `${p.name} fordert ${ziel.name}: ${id}.`,
  });
}

function beendeDuell(raum: KopfgeldRaum, now: number, rng: () => number): void {
  const duell = raum.duell;
  if (!duell?.ergebnis) return;
  const ergebnis = duell.ergebnis;
  const a = spielerNachId(raum, duell.angreiferId);
  const b = spielerNachId(raum, duell.verteidigerId);
  if (a && b) {
    a.missionFortschritt.duelle += 1;
    b.missionFortschritt.duelle += 1;
    if (ergebnis.siegerId) {
      const sieger = spielerNachId(raum, ergebnis.siegerId);
      const verlierer = sieger?.id === a.id ? b : a;
      if (sieger && verlierer) {
        sieger.missionFortschritt.arenaSiege += 1;
        verlierer.missionFortschritt.trefferUeberlebt += 1;
        const warTraeger = raum.kopfgeld.traegerId === verlierer.id;
        bewegeVor(raum, sieger, 2);
        if (raum.settings.edition === "trink") verlierer.schlucke += 2;
        else wendeVerlustAn(raum, verlierer, 2, now);
        fuegeEreignis(raum, "DUELL_ENDE", now, {
          spielerId: sieger.id,
          zielId: verlierer.id,
          wert: duell.id,
          text: `${sieger.name} gewinnt ${duell.id} gegen ${verlierer.name}.`,
        });
        if (warTraeger) {
          zahleKopfgeld(raum, sieger, now, "DUELL");
        }
        if (sieger.feld >= raum.felder.length) setzeFinaleAusloeser(raum, sieger.id, "DUELL", now);
        pruefeKopfgeld(raum, now, false);
      }
    } else {
      fuegeEreignis(raum, "DUELL_ENDE", now, { wert: duell.id, text: `${duell.id}: Gleichstand.` });
    }
  }
  raum.duell = null;
  if (raum.finaleAusloeserId) starteFinalePhase(raum, now);
  else starteZusammenfassung(raum, now);
  void rng;
}

function missionErfuellt(spieler: Spieler): boolean {
  const f = spieler.missionFortschritt;
  switch (spieler.missionId) {
    case "JAEGER":
      return f.arenaSiege >= 2;
    case "ZOCKER":
      return f.bankErfolge >= 2;
    case "SCHATTEN":
      return f.sabotageGesetzt >= 2 && !f.kopfgeldGetragen;
    case "UEBERLEBENDER":
      return f.trefferUeberlebt >= 3;
    case "DUELLANT":
      return f.duelle >= 3;
    case "SYNDIKAT_CHEF":
      return f.syndikatAusgeloest >= 2;
    default:
      return false;
  }
}

function beginneFinale(raum: KopfgeldRaum, now: number): void {
  const ausloeser = raum.finaleAusloeserId ?? raum.spieler[raum.aktiverIndex]?.id ?? "";
  const durch = raum.finaleDurch ?? "ZIEL";
  const basis = raum.spieler.map((s) => {
    const done = missionErfuellt(s);
    return {
      spieler: s,
      feldBeimAusloesen: s.feld,
      missionId: s.missionId,
      missionErfuellt: done,
      bonus: (done ? 4 : 0) as 0 | 4,
      endstand: s.feld + (done ? 4 : 0),
    };
  });
  basis.sort(
    (x, y) =>
      y.endstand - x.endstand ||
      y.spieler.chips - x.spieler.chips ||
      y.spieler.missionFortschritt.arenaSiege - x.spieler.missionFortschritt.arenaSiege ||
      x.spieler.schlucke - y.spieler.schlucke ||
      x.spieler.sitz - y.spieler.sitz,
  );
  const sieger = basis[0];
  const zeilen: FinaleZeile[] = basis.map((eintrag, index) => {
    const finaleSchlucke =
      raum.settings.edition === "trink" && index > 0 && sieger
        ? Math.max(0, Math.min(5, sieger.endstand - eintrag.endstand))
        : 0;
    eintrag.spieler.schlucke += finaleSchlucke;
    return {
      spielerId: eintrag.spieler.id,
      feldBeimAusloesen: eintrag.feldBeimAusloesen,
      missionId: eintrag.missionId,
      missionErfuellt: eintrag.missionErfuellt,
      bonus: eintrag.bonus,
      endstand: eintrag.endstand,
      platz: index + 1,
      chips: eintrag.spieler.chips,
      schlucke: eintrag.spieler.schlucke,
      finaleSchlucke,
    };
  });
  const besterNach = (wert: (s: Spieler) => number): string => {
    return [...raum.spieler].sort((a, b) => wert(b) - wert(a) || a.sitz - b.sitz)[0]?.id ?? "";
  };
  const finale: FinaleStand = {
    ausloeserId: ausloeser,
    ausgeloestDurch: durch,
    beginntAt: now,
    zeilen,
    podium: zeilen.slice(0, 3).map((z) => z.spielerId),
    mvp: {
      kopfgeldjaegerId: besterNach((s) => s.missionFortschritt.kopfgeldAusgezahlt),
      saboteurId: besterNach((s) => s.missionFortschritt.sabotageTreffer),
      glueckskindId: besterNach((s) => s.missionFortschritt.bankErfolge),
    },
  };
  raum.finale = finale;
  raum.status = "FINAL";
  raum.phase = "FINAL_REVEAL";
  raum.phaseEndetAt = now + KOPFGELD_FINALE_MS;
  raum.zug = null;
  raum.duell = null;
  fuegeEreignis(raum, "FINAL_REVEAL", now, { spielerId: ausloeser, text: "DER TRESOR ÖFFNET SICH" });
  raum.revision += 1;
  beruehre(raum, now);
  void MISSION_LABEL;
}

// ---------------------------------------------------------------------------
// Fortschritt (advance)
// ---------------------------------------------------------------------------

function advanceMiniGame(raum: KopfgeldRaum, now: number, rng: () => number): boolean {
  if (!raum.duell) return false;
  const alt = JSON.stringify(raum.duell);
  let duell: DuellStand = advanceDuel(raum.duell, now, rng);
  if (duell.phase === "ERGEBNIS" && now >= duell.ergebnisAb) {
    duell = duelAbschliessen(duell, now, rng);
    if (JSON.stringify(duell) !== alt) raum.duell = duell;
    beendeDuell(raum, now, rng);
    return true;
  }
  raum.phaseEndetAt = duell.phase === "ERGEBNIS" ? duell.ergebnisAb : (duell.id === "LICHTSCHLAG" && duell.phase === "EINGABE" && !duell.lichtAn && duell.goAt !== null ? duell.goAt : duell.phase === "INTRO" && duell.id === "LICHTSCHLAG" ? Math.min(duell.inputStartAt, duell.goAt ?? duell.inputStartAt) : duell.phase === "INTRO" ? duell.inputStartAt : duell.eingabeEndetAt);
  if (JSON.stringify(duell) !== alt) {
    raum.duell = duell;
    return true;
  }
  return false;
}

function advanceFieldResolve(raum: KopfgeldRaum, now: number, rng: () => number): boolean {
  const zug = raum.zug;
  const aufl = zug?.aufloesung;
  if (!zug || !aufl) return false;
  const p = spielerNachId(raum, zug.spielerId);
  if (!p) return false;
  if (now < aufl.endetAt) return false;

  if (aufl.schritt === "ARENA_WAHL") {
    const ziel = [...raum.spieler]
      .filter((s) => s.id !== p.id)
      .sort((a, b) => b.feld - a.feld || b.chips - a.chips || a.sitz - b.sitz)[0];
    if (!ziel) return false;
    starteDuell(raum, ziel.id, now, rng);
    return true;
  }
  if (aufl.schritt === "BANK_WAHL") {
    wendeBankAn(raum, p, null, now, rng);
    return true;
  }
  if (aufl.bonus) {
    if (!aufl.bonus.angekommen) {
      if (now < aufl.bonus.ankunftAt) return false;
      p.feld = aufl.bonus.ziel;
      aufl.bonus.angekommen = true;
      if (p.feld >= raum.felder.length) {
        raum.finaleAusloeserId = p.id;
        raum.finaleDurch = "BONUSWURF";
        starteFinalePhase(raum, now);
      } else if (now >= aufl.endetAt) {
        starteZusammenfassung(raum, now);
      } else {
        aufl.endetAt = aufl.bonus.ankunftAt + 700;
        raum.phaseEndetAt = aufl.endetAt;
      }
      return true;
    }
    if (now < aufl.endetAt) return false;
    if (raum.finaleAusloeserId) starteFinalePhase(raum, now);
    else starteZusammenfassung(raum, now);
    return true;
  }
  if (aufl.typ === "ZIEL") {
    beginneFinale(raum, now);
    return true;
  }
  if (raum.finaleAusloeserId) {
    starteFinalePhase(raum, now);
    return true;
  }
  starteZusammenfassung(raum, now);
  return true;
}

function advanceOnce(raum: KopfgeldRaum, now: number, rng: () => number): boolean {
  if (raum.status !== "RUNNING" || !raum.phase) return false;
  if (raum.phase === "TURN_START") {
    if (now < raum.phaseEndetAt) return false;
    oeffneFensterOderWurf(raum, now);
    return true;
  }
  if (raum.phase === "INTERVENTION_WINDOW") {
    const f = raum.zug?.fenster;
    if (!f) return false;
    if (f.konter) {
      if (now < f.konter.endetAt) return false;
      const angebot = f.konter.angebot;
      const ziel = spielerNachId(raum, angebot.zielId);
      if (ziel && raum.settings.edition === "trink") {
        // Kein Konter: Der Treffer läuft normal über wendeKarteAn/automatischen Schild.
      }
      beendeAngebot(raum, angebot, now, rng);
      return true;
    }
    if (now < f.endetAt) return false;
    schliesseFenster(raum, now);
    return true;
  }
  if (raum.phase === "ROLL_AND_MOVE") {
    const zug = raum.zug;
    if (!zug) return false;
    if (zug.wurf) {
      if (now < zug.wurf.ankunftAt) return false;
      const p = spielerNachId(raum, zug.spielerId);
      if (!p) return false;
      p.feld = zug.wurf.ziel;
      landeAufFeld(raum, p, now, rng);
      return true;
    }
    if (now < raum.phaseEndetAt) return false;
    // Abgelaufene Würfelzeit: der Server würfelt selbst weiter, auch wenn der
    // Timer etwas später feuert. Die Frist gilt nur für den Knopf am Handy.
    const res = wuerfle(raum, now, rng, true);
    return res.ok;
  }
  if (raum.phase === "FIELD_RESOLVE") return advanceFieldResolve(raum, now, rng);
  if (raum.phase === "MINIGAME_ACTIVE") return advanceMiniGame(raum, now, rng);
  if (raum.phase === "ROUND_SUMMARY") {
    if (now < raum.phaseEndetAt) return false;
    if (raum.finaleAusloeserId) {
      starteFinalePhase(raum, now);
      return true;
    }
    let next = naechsterIndex(raum, raum.aktiverIndex);
    if (next === 0) raum.runde += 1;
    starteZug(raum, next, now);
    next = -1;
    void next;
    return true;
  }
  return false;
}

/** Schreibt fällige Übergänge fort. Mehrere Stufen werden nacheinander geholt. */
export function advanceInPlace(raum: KopfgeldRaum, now: number, rng: () => number): boolean {
  let changed = false;
  for (let i = 0; i < 12; i += 1) {
    const step = advanceOnce(raum, now, rng);
    if (!step) break;
    changed = true;
  }
  if (changed) {
    raum.revision += 1;
    beruehre(raum, now);
  }
  return changed;
}

export function advance(raum: KopfgeldRaum, now: number, rng: () => number): KopfgeldRaum {
  const draft = kopiere(raum);
  const changed = advanceInPlace(draft, now, rng);
  return changed ? draft : raum;
}

// ---------------------------------------------------------------------------
// Client-Sichten
// ---------------------------------------------------------------------------

function oeffentlicheSpieler(raum: KopfgeldRaum, now: number): KopfgeldTvSicht["spieler"] {
  const imFinale = raum.status === "FINAL" && raum.finale;
  return raum.spieler.map((s) => {
    let missionId: MissionId | undefined;
    let missionErfuellt: boolean | undefined;
    if (imFinale) {
      const zeile = raum.finale!.zeilen.find((z) => z.spielerId === s.id);
      missionId = zeile?.missionId ?? s.missionId;
      missionErfuellt = zeile?.missionErfuellt ?? false;
    }
    return {
      id: s.id,
      name: s.name,
      sitz: s.sitz,
      istGast: s.istGast,
      verbunden: s.verbunden && now - s.letzteAktionAm < 45_000,
      feld: s.feld,
      chips: s.chips,
      schlucke: s.schlucke,
      fessel: s.fessel,
      blind: s.blind,
      ...(missionId ? { missionId } : {}),
      ...(missionErfuellt !== undefined ? { missionErfuellt } : {}),
    };
  });
}

function basisSicht(raum: KopfgeldRaum, now: number) {
  const active = aktiverSpieler(raum);
  const duell = raum.duell ? duelSicht(raum.duell, null, now) : null;
  const finale = raum.finale
    ? {
        ausloeserId: raum.finale.ausloeserId,
        ausgeloestDurch: raum.finale.ausgeloestDurch,
        beginntAt: raum.finale.beginntAt,
        zeilen: raum.finale.zeilen,
        podium: raum.finale.podium,
        mvp: raum.finale.mvp,
      }
    : null;
  return {
    code: raum.code,
    revision: raum.revision,
    now,
    status: raum.status,
    phase: raum.phase,
    phaseEndetAt: raum.phaseEndetAt,
    settings: raum.settings,
    felder: [...raum.felder],
    spieler: oeffentlicheSpieler(raum, now),
    aktiverId: raum.status === "RUNNING" ? (active?.id ?? null) : null,
    runde: raum.runde,
    zug: raum.zug
      ? {
          spielerId: raum.zug.spielerId,
          startAt: raum.zug.startAt,
          fenster: {
            offen: raum.zug.fenster.offen,
            endetAt: raum.zug.fenster.endetAt,
            angebote: raum.zug.fenster.angebote,
            konter: raum.zug.fenster.konter
              ? {
                  quelleId: raum.zug.fenster.konter.angebot.quelleId,
                  zielId: raum.zug.fenster.konter.angebot.zielId,
                  karte: raum.zug.fenster.konter.angebot.karte,
                  endetAt: raum.zug.fenster.konter.endetAt,
                }
              : null,
          },
          wurf: raum.zug.wurf,
          aufloesung: raum.zug.aufloesung,
        }
      : null,
    kopfgeld: {
      traegerId: raum.kopfgeld.traegerId,
      wert: kopfgeldWert(raum),
      ueberlebteRunden: raum.kopfgeld.ueberlebteRunden,
      schild: raum.kopfgeld.schild,
    },
    sabotageSperreRunde: raum.sabotageSperreRunde,
    duell,
    finale,
    ereignisse: raum.letzteEreignisse.slice(-12),
  };
}

/** TV-Sicht: null als Spieler-ID. Enthält niemals Hände, Missionen oder private Werte. */
export function getClientView(raum: KopfgeldRaum, spielerId: string | null, now: number = Date.now()): KopfgeldSicht {
  const basis = basisSicht(raum, now);
  if (spielerId === null) {
    return { art: "tv", ...basis } satisfies KopfgeldTvSicht;
  }
  const me = spielerNachId(raum, spielerId);
  if (!me) {
    return { art: "tv", ...basis } satisfies KopfgeldTvSicht;
  }
  const handOptionen: KopfgeldHandSicht["optionen"] = {
    roll: false,
    karten: [],
    konter: [],
    arenaZiele: [],
    bankRisiken: [],
    duellEingabe: false,
    nochmalMoeglich: false,
  };
  if (raum.status === "RUNNING" && raum.phase && raum.zug) {
    const active = aktiverSpieler(raum);
    handOptionen.roll = raum.phase === "ROLL_AND_MOVE" && active?.id === me.id && !raum.zug.wurf;
    if (raum.phase === "INTERVENTION_WINDOW" && raum.zug.fenster.offen && !raum.zug.fenster.konter) {
      const gesperrt = raum.sabotageSperreRunde === raum.runde;
      const schonGesetzt = (raum.zug.fenster.gespielte[me.id] ?? 0) >= 1;
      if (!gesperrt && !schonGesetzt && raum.zug.fenster.angebote < 2) {
        for (const karte of me.hand) {
          if (!OFFENSIVE_KARTEN.includes(karte)) continue;
          const ziele = raum.spieler
            .filter((s) => s.id !== me.id && (karte !== "TAUSCH" || kannTausch(me, s)))
            .map((s) => s.id);
          if (ziele.length > 0) handOptionen.karten.push({ karte, ziele });
        }
      }
    }
    const konter = raum.zug.fenster.konter;
    if (raum.phase === "INTERVENTION_WINDOW" && konter && konter.angebot.zielId === me.id) {
      handOptionen.konter = me.hand.filter((k) => KONTER_KARTEN.includes(k));
    }
    const aufl = raum.zug.aufloesung;
    if (raum.phase === "FIELD_RESOLVE" && aufl && active?.id === me.id) {
      if (aufl.schritt === "ARENA_WAHL") {
        handOptionen.arenaZiele = raum.spieler.filter((s) => s.id !== me.id).map((s) => s.id);
      } else if (aufl.schritt === "BANK_WAHL") {
        handOptionen.bankRisiken = (["SICHER", "HOCH", "ALL_IN"] as const).filter((r) => me.chips >= STAKES[r].einsatz);
      }
    }
    if (raum.phase === "MINIGAME_ACTIVE" && raum.duell) {
      handOptionen.duellEingabe = raum.duell.angreiferId === me.id || raum.duell.verteidigerId === me.id;
    }
  } else if (raum.status === "FINAL") {
    handOptionen.nochmalMoeglich = true;
  }

  const duell = raum.duell ? duelSicht(raum.duell, me.id, now) : null;
  return {
    art: "hand",
    ...basis,
    duell,
    me: {
      id: me.id,
      name: me.name,
      hand: [...me.hand],
      missionId: me.missionId,
      missionFortschritt: { ...me.missionFortschritt },
      fessel: me.fessel,
      blind: me.blind,
      naechsterBankBonus: me.naechsterBankBonus,
    },
    optionen: handOptionen,
  } satisfies KopfgeldHandSicht;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

function merkeAktion(raum: KopfgeldRaum, actionId: string | undefined, ok: boolean, code: number, fehler: string | null): void {
  if (!actionId) return;
  raum.verarbeiteteAktionen[actionId] = { ok, code, fehler };
  const keys = Object.keys(raum.verarbeiteteAktionen);
  while (keys.length > 80) {
    const first = keys.shift();
    if (first) delete raum.verarbeiteteAktionen[first];
  }
}

export function applyAction(
  original: KopfgeldRaum,
  akteur: KopfgeldAkteur,
  aktion: KopfgeldAktion,
  now: number,
  rng: () => number,
): AktionsErgebnis {
  const actionId = "actionId" in aktion ? aktion.actionId : undefined;
  if (actionId && original.verarbeiteteAktionen[actionId]) {
    const saved = original.verarbeiteteAktionen[actionId]!;
    return {
      ok: saved.ok,
      code: saved.code,
      fehler: saved.fehler,
      raum: original,
      sicht: akteur.art === "tv" ? getClientView(original, null, now) : getClientView(original, akteur.spielerId, now),
    };
  }

  const draft = kopiere(original);
  let changed = advanceInPlace(draft, now, rng);

  let ok = false;
  let code = 400;
  let fehler: string | null = null;
  let forceStateChange = false;

  const fail = (c: number, text: string): void => {
    ok = false;
    code = c;
    fehler = text;
  };
  const done = (): void => {
    ok = true;
    code = 200;
    fehler = null;
  };

  if (akteur.art === "tv") {
    if (akteur.tvId !== draft.tvId) {
      fail(403, "Dieser TV leitet die Runde nicht.");
    } else if (aktion.type === "SET_SETTINGS") {
      const res = setSettings(draft, { length: aktion.length, edition: aktion.edition }, now);
      if (res.ok) {
        done();
        changed = true;
      } else fail(409, res.fehler ?? "Einstellungen nicht möglich.");
    } else if (aktion.type === "START") {
      const res = startGame(draft, now, rng);
      if (res.ok) {
        done();
        changed = true;
      } else fail(409, res.fehler ?? "Start nicht möglich.");
    } else if (aktion.type === "RESTART") {
      const res = restartGame(draft, now, rng);
      if (res.ok) {
        done();
        changed = true;
      } else fail(409, res.fehler ?? "Nochmal nicht möglich.");
    } else {
      fail(400, "Diese Aktion gehört nicht zum TV.");
    }
  } else {
    const me = spielerNachId(draft, akteur.spielerId);
    if (!me) {
      fail(403, "Du bist nicht in dieser Runde.");
    } else {
      me.letzteAktionAm = now;
      me.verbunden = true;
      if (draft.status !== "RUNNING" || !draft.phase) {
        fail(409, draft.status === "FINAL" ? "Die Runde ist beendet." : "Die Runde läuft noch nicht.");
      } else if (aktion.type === "ROLL") {
        if (!draft.zug || draft.zug.spielerId !== me.id) fail(409, "Du bist nicht am Zug.");
        else {
          const res = wuerfle(draft, now, rng);
          if (res.ok) {
            done();
            changed = true;
          } else fail(409, res.fehler ?? "Würfeln nicht möglich.");
        }
      } else if (aktion.type === "PLAY_CARD") {
        const zug = draft.zug;
        const karte = aktion.karte;
        if (!zug || draft.phase !== "INTERVENTION_WINDOW" || !zug.fenster.offen) fail(409, "Jetzt ist kein Sabotagefenster.");
        else if (zug.fenster.konter) fail(409, "Ein Konter läuft.");
        else if (now > zug.fenster.endetAt) fail(409, "Das Fenster ist vorbei.");
        else if (!OFFENSIVE_KARTEN.includes(karte)) fail(400, "Diese Karte wird im Konter gespielt.");
        else if (!me.hand.includes(karte)) fail(409, "Diese Karte hast du nicht.");
        else if ((zug.fenster.gespielte[me.id] ?? 0) >= 1) fail(409, "Nur eine Karte pro Fenster.");
        else if (zug.fenster.angebote >= 2) fail(409, "Mehr als zwei Karten gehen nicht.");
        else if (draft.sabotageSperreRunde === draft.runde) fail(409, "Diese Runde ist still.");
        else {
          const ziel = spielerNachId(draft, aktion.zielId);
          if (!ziel || ziel.id === me.id) fail(400, "Dieses Ziel passt nicht.");
          else if (karte === "TAUSCH" && !kannTausch(me, ziel)) fail(409, "Tausch geht erst ab Feld 6 und nur nach vorn.");
          else {
            me.hand.splice(me.hand.indexOf(karte), 1);
            zug.fenster.gespielte[me.id] = (zug.fenster.gespielte[me.id] ?? 0) + 1;
            const restMs = Math.max(0, zug.fenster.endetAt - now);
            const angebot: KartenAngebot = {
              angebotId: draft.naechsteAngebotNr,
              quelleId: me.id,
              zielId: ziel.id,
              karte,
              restMs,
            };
            draft.naechsteAngebotNr += 1;
            zug.fenster.angebote += 1;
            const kannKontern = ziel.hand.some((k) => KONTER_KARTEN.includes(k));
            if (kannKontern) {
              zug.fenster.konter = { angebot, endetAt: now + KOPFGELD_COUNTER_MS };
              draft.phase = "INTERVENTION_WINDOW";
              draft.phaseEndetAt = now + KOPFGELD_COUNTER_MS;
            } else {
              beendeAngebot(draft, angebot, now, rng);
            }
            done();
            changed = true;
          }
        }
      } else if (aktion.type === "COUNTER" || aktion.type === "DECLINE_COUNTER") {
        const zug = draft.zug;
        const konter = zug?.fenster.konter;
        if (!zug || draft.phase !== "INTERVENTION_WINDOW" || !konter) fail(409, "Kein Konter offen.");
        else if (konter.angebot.zielId !== me.id) fail(403, "Du bist nicht das Ziel.");
        else if (now > konter.endetAt) fail(409, "Das Konterfenster ist vorbei.");
        else if (aktion.type === "COUNTER") {
          if (!KONTER_KARTEN.includes(aktion.karte)) fail(400, "Das ist keine Konterkarte.");
          else if (!me.hand.includes(aktion.karte)) fail(409, "Diese Karte hast du nicht.");
          else {
            me.hand.splice(me.hand.indexOf(aktion.karte), 1);
            beendeAngebot(draft, konter.angebot, now, rng, aktion.karte);
            done();
            changed = true;
          }
        } else {
          beendeAngebot(draft, konter.angebot, now, rng);
          done();
          changed = true;
        }
      } else if (aktion.type === "ARENA_TARGET") {
        const aufl = draft.zug?.aufloesung;
        if (draft.phase !== "FIELD_RESOLVE" || !aufl || aufl.schritt !== "ARENA_WAHL" || draft.zug?.spielerId !== me.id) fail(409, "Jetzt wählst du keinen Gegner.");
        else if (now > aufl.endetAt + 50) fail(409, "Die Gegnerwahl ist vorbei.");
        else {
          const ziel = spielerNachId(draft, aktion.zielId);
          if (!ziel || ziel.id === me.id) fail(400, "Dieses Ziel gibt es nicht.");
          else {
            starteDuell(draft, ziel.id, now, rng);
            done();
            changed = true;
          }
        }
      } else if (aktion.type === "BANK") {
        const aufl = draft.zug?.aufloesung;
        if (draft.phase !== "FIELD_RESOLVE" || !aufl || aufl.schritt !== "BANK_WAHL" || draft.zug?.spielerId !== me.id) fail(409, "Jetzt setzt du nichts auf die Bank.");
        else if (now > aufl.endetAt + 50) fail(409, "Die Bankwahl ist vorbei.");
        else if (!["SICHER", "HOCH", "ALL_IN"].includes(aktion.risiko)) fail(400, "Diese Bankstufe gibt es nicht.");
        else if (me.chips < STAKES[aktion.risiko].einsatz) fail(409, "Dafür fehlen Gold-Chips.");
        else {
          const applying = wendeBankAn(draft, me, aktion.risiko, now, rng);
          if (!applying) fail(409, "Die Bank nimmt das nicht an.");
          else {
            done();
            changed = true;
          }
        }
      } else if (aktion.type === "DUEL_INPUT") {
        if (draft.phase !== "MINIGAME_ACTIVE" || !draft.duell) fail(409, "Jetzt läuft kein Duell.");
        else {
          const eingabe: Omit<DuellEingabe, "empfangenAt" | "folge"> = {
            art: aktion.art,
            ...(aktion.wert !== undefined ? { wert: aktion.wert } : {}),
            ...(aktion.text !== undefined ? { text: aktion.text } : {}),
            ...(aktion.maske !== undefined ? { maske: aktion.maske } : {}),
            nonce: aktion.nonce,
          };
          const alt = JSON.stringify(draft.duell);
          const res = applyDuelInput(draft.duell, me.id, eingabe, now, rng);
          if (JSON.stringify(res.stand) !== alt) {
            draft.duell = res.stand;
            draft.phaseEndetAt = res.stand.phase === "ERGEBNIS" ? res.stand.ergebnisAb : (res.stand.id === "LICHTSCHLAG" && res.stand.goAt !== null ? Math.min(res.stand.goAt, res.stand.eingabeEndetAt) : res.stand.eingabeEndetAt);
            forceStateChange = true;
            changed = true;
          }
          if (res.ok) done();
          else fail(res.code, res.fehler ?? "Eingabe nicht möglich.");
        }
      } else {
        fail(400, "Diese Aktion kennt das Spiel nicht.");
      }
    }
  }

  if (changed || forceStateChange) {
    if (!ok && forceStateChange) {
      draft.revision += 1;
      beruehre(draft, now);
    } else if (ok) {
      draft.revision += 1;
      beruehre(draft, now);
    }
  } else {
    draft.revision = original.revision;
  }
  merkeAktion(draft, actionId, ok, code, fehler);
  const sicht = akteur.art === "tv" ? getClientView(draft, null, now) : getClientView(draft, akteur.spielerId, now);
  return { ok, code, fehler, raum: draft, sicht };
}

void KOPFGELD_STANDARD_FIELDS;
