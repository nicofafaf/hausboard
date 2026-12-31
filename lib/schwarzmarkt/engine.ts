/**
 * SCHWARZMARKT – reine Zustandsmaschine. Alle Übergänge sind synchron und
 * deterministisch (Zufall kommt als Parameter). Geheimnisse (Koffer-Inhalt,
 * Seitenwetten, Gebote) verlassen den Raum nur über getClientView und nur an
 * die richtige Person; der TV sieht den Koffer-Inhalt erst ab KOFFER_REVEAL.
 */
import {
  SM_AKTIONEN_MAX,
  SM_AUCTION_ERGEBNIS_MS,
  SM_AUCTION_MS,
  SM_AUKTION_ALLE_RUNDEN,
  SM_EINSAETZE,
  SM_EREIGNISSE_MAX,
  SM_ERLASS_MAX,
  SM_GEBER_NACHFRIST_MS,
  SM_GEBOT_MAX,
  SM_GEBOT_MIN,
  SM_GEBOT_STUFE,
  SM_GNADE,
  SM_GOLD,
  SM_GOLD_DOPPELT,
  SM_KOFFER_INSIGHT_MS,
  SM_KOFFER_REVEAL_MS,
  SM_MAX_PLAYERS,
  SM_MIN_PLAYERS,
  SM_OFFER_DECISION_MS,
  SM_PREIS_MAX,
  SM_PREIS_MIN,
  SM_PREIS_STUFE,
  SM_REGELN,
  SM_ROOM_TTL_MS,
  SM_ROUND_END_MS,
  SM_SCHLUCK,
  SM_TRINK_CAP_PER_ROUND,
  SM_VERBINDUNG_MS,
  SM_ZEHNT,
  type SmAbendPostenArt,
  type SmAkteur,
  type SmAktion,
  type SmAngebot,
  type SmAuktion,
  type SmAward,
  type SmEreignis,
  type SmEreignisArt,
  type SmHandSicht,
  type SmKoffer,
  type SmPhase,
  type SmRaum,
  type SmReveal,
  type SmRolle,
  type SmSeitenwette,
  type SmSeitenwettenErgebnis,
  type SmSettings,
  type SmSicht,
  type SmSpielEnde,
  type SmSpieler,
  type SmTipp,
  type SmTvSicht,
  type SmUmschlagId,
  type SmWettenPosten,
} from "./types";
import { baueAbendwertung } from "./abend";
import {
  UMSCHLAEGE,
  formatiereGeld,
  einsatzSchluck,
  istGueltigerEinsatz,
  kofferGewichte,
  mischeUmschlagDeck,
  zieheKoffer,
  type KofferGewichte,
} from "./umschlaege";

type Zufall = () => number;

export interface AktionsErgebnis {
  ok: boolean;
  code: number;
  fehler: string | null;
  raum: SmRaum;
}

const OK = 200;
const KONFLIKT = 409;
const VERBOTEN = 403;
const UNGUELTIG = 400;
const NICHT_GEFUNDEN = 404;

// ---------------------------------------------------------------------------
// Raum und Beitritt
// ---------------------------------------------------------------------------

export function createRoom(code: string, tvId: string, now: number): SmRaum {
  return {
    version: 1,
    code,
    tvId,
    revision: 0,
    status: "LOBBY",
    settings: { laenge: "STANDARD", edition: "STANDARD" },
    createdAt: now,
    updatedAt: now,
    ablaufAt: now + SM_ROOM_TTL_MS,
    spieler: [],
    runde: 0,
    phase: null,
    phaseEndetAt: 0,
    geberId: null,
    zielId: null,
    koffer: null,
    kofferGewichte: null,
    angebot: null,
    wetten: [],
    wettenErgebnis: null,
    reveal: null,
    umschlagDeck: [],
    auktion: null,
    letzterGeberSitz: null,
    spielEnde: null,
    abendPartie: 0,
    abendPosten: [],
    abendPartien: [],
    letzteEreignisse: [],
    naechsteEreignisNr: 0,
    trinkPosten: [],
    verarbeiteteAktionen: {},
    aktionsReihenfolge: [],
  };
}

function kopiere(raum: SmRaum): SmRaum {
  return JSON.parse(JSON.stringify(raum)) as SmRaum;
}

export interface Beitritt {
  ok: boolean;
  fehler: string | null;
  grund?: "VOLL" | "LAEUFT";
  name?: string;
}

/** Beitritt in der Lobby. Wer schon dabei ist, kommt per Reconnect zurück. */
export function addPlayer(
  raum: SmRaum,
  spieler: { id: string; name: string; istGast: boolean },
  now: number,
): Beitritt {
  const vorhanden = raum.spieler.find((s) => s.id === spieler.id);
  if (vorhanden) {
    vorhanden.verbunden = true;
    vorhanden.letzteAktionAm = now;
    if (raum.status === "LOBBY" && spieler.name) vorhanden.name = spieler.name;
    raum.updatedAt = now;
    raum.ablaufAt = now + SM_ROOM_TTL_MS;
    raum.revision += 1;
    return { ok: true, fehler: null, name: vorhanden.name };
  }
  if (raum.status !== "LOBBY") {
    return { ok: false, fehler: "Das Spiel läuft bereits.", grund: "LAEUFT" };
  }
  if (raum.spieler.length >= SM_MAX_PLAYERS) {
    return { ok: false, fehler: "Die Lobby ist voll.", grund: "VOLL" };
  }
  if (raum.phase === "GAME_OVER") {
    return { ok: false, fehler: "Das Spiel ist beendet.", grund: "LAEUFT" };
  }
  const sitz = raum.spieler.reduce((max, s) => Math.max(max, s.sitz), -1) + 1;
  raum.spieler.push({
    id: spieler.id,
    name: spieler.name,
    sitz,
    istGast: spieler.istGast,
    verbunden: true,
    letzteAktionAm: now,
    geld: 0,
    leben: 0,
    ausgeschieden: false,
    schluckeGesamt: 0,
    schluckeRunde: 0,
    flagDoppelschaden: false,
    flagDoppelgold: false,
    flagPanzer: false,
    flagErlass: false,
    flagKonter: false,
    statAnnehmen: 0,
    statScharfZugestellt: 0,
    statWettEinsatz: 0,
    statWettRichtig: 0,
    statWettFalsch: 0,
    statBluffErwischt: 0,
  });
  raum.updatedAt = now;
  raum.ablaufAt = now + SM_ROOM_TTL_MS;
  raum.revision += 1;
  return { ok: true, fehler: null, name: spieler.name };
}

/** In der Lobby verlässt die Person den Raum; während des Spiels bleibt ihr Platz. */
export function removePlayerBeforeStart(raum: SmRaum, spielerId: string, now: number): boolean {
  if (raum.status !== "LOBBY") return false;
  const index = raum.spieler.findIndex((s) => s.id === spielerId);
  if (index < 0) return false;
  raum.spieler.splice(index, 1);
  raum.updatedAt = now;
  raum.ablaufAt = now + SM_ROOM_TTL_MS;
  raum.revision += 1;
  return true;
}

// ---------------------------------------------------------------------------
// Ereignisse und Trink-Buchung
// ---------------------------------------------------------------------------

function ereignis(
  raum: SmRaum,
  art: SmEreignisArt,
  bei: number,
  text: string,
  spielerId?: string,
): void {
  raum.naechsteEreignisNr += 1;
  const eintrag: SmEreignis = {
    nr: raum.naechsteEreignisNr,
    art,
    bei,
    text,
    ...(spielerId ? { spielerId } : {}),
  };
  raum.letzteEreignisse.push(eintrag);
  if (raum.letzteEreignisse.length > SM_EREIGNISSE_MAX) {
    raum.letzteEreignisse.splice(0, raum.letzteEreignisse.length - SM_EREIGNISSE_MAX);
  }
}

const TRINK_TEXT = {
  SCHARFER_KOFFER: "Scharfer Koffer",
  BLUFF_ERWISCHT: "Als Geber beim Bluff erwischt",
  FALSCHE_SEITENWETTE: "Falsche Seitenwette",
} as const;

function trinke(
  raum: SmRaum,
  spieler: SmSpieler,
  menge: number,
  grund: keyof typeof TRINK_TEXT,
  bei: number,
): { gebucht: number; gedeckelt: number } {
  if (raum.settings.edition !== "TRINK" || menge <= 0) return { gebucht: 0, gedeckelt: 0 };
  const frei = Math.max(0, SM_TRINK_CAP_PER_ROUND - spieler.schluckeRunde);
  const gebucht = Math.min(frei, menge);
  const gedeckelt = menge - gebucht;
  spieler.schluckeRunde += gebucht;
  spieler.schluckeGesamt += gebucht;
  raum.trinkPosten.push({
    spielerId: spieler.id,
    name: spieler.name,
    grund,
    menge,
    gedeckelt,
    bei,
    text: `${TRINK_TEXT[grund]}: ${menge} Schlucke${gedeckelt > 0 ? ` (${gedeckelt} gedeckelt)` : ""}`,
  });
  return { gebucht, gedeckelt };
}

// ---------------------------------------------------------------------------
// Geld
// ---------------------------------------------------------------------------

/** Zahlt bis zum verfügbaren Kontostand; ein aktiver Schuldenerlass macht bis 30.000 € frei. */
function zahle(raum: SmRaum, spieler: SmSpieler, betrag: number): number {
  let rest = Math.max(0, Math.round(betrag));
  if (spieler.flagErlass && rest > 0) {
    rest -= Math.min(SM_ERLASS_MAX, rest);
    spieler.flagErlass = false;
  }
  const gezahlt = Math.min(rest, Math.max(0, spieler.geld));
  spieler.geld -= gezahlt;
  return gezahlt;
}

/** Bucht eine echte Geldbewegung fuer die Abendwertung. */
function bucheAbend(
  raum: SmRaum,
  spieler: SmSpieler,
  betrag: number,
  art: SmAbendPostenArt,
  text: string,
  now: number,
): void {
  if (!Number.isFinite(betrag) || Math.round(betrag) === 0) return;
  if (!Array.isArray(raum.abendPosten)) raum.abendPosten = [];
  raum.abendPosten.push({
    partie: Math.max(1, raum.abendPartie || 1),
    runde: raum.runde,
    spielerId: spieler.id,
    betrag: Math.round(betrag),
    art,
    text,
    bei: now,
  });
}

function merkeAbendPartie(raum: SmRaum, ende: SmSpielEnde, now: number): void {
  if (!Array.isArray(raum.abendPartien)) raum.abendPartien = [];
  const nummer = Math.max(1, raum.abendPartie || 1);
  if (raum.abendPartien.some((p) => p.nummer === nummer)) return;
  raum.abendPartien.push({
    nummer,
    gewinnerId: ende.gewinnerId,
    gewinnerName: ende.gewinnerName,
    grund: ende.grund,
    bei: now,
  });
}

function lebendeSpieler(raum: SmRaum): SmSpieler[] {
  return raum.spieler.filter((s) => !s.ausgeschieden).sort((a, b) => a.sitz - b.sitz);
}

function spielerName(raum: SmRaum, id: string | null): string {
  if (!id) return "Unbekannt";
  return raum.spieler.find((s) => s.id === id)?.name ?? "Unbekannt";
}

// ---------------------------------------------------------------------------
// Spielstart und Runden
// ---------------------------------------------------------------------------

function setzeSpielerZurueck(raum: SmRaum, settings: SmSettings): void {
  const regeln = SM_REGELN[settings.laenge];
  raum.settings = settings;
  for (const s of raum.spieler) {
    s.geld = regeln.startgeld;
    s.leben = regeln.leben;
    s.ausgeschieden = false;
    s.schluckeGesamt = 0;
    s.schluckeRunde = 0;
    s.flagDoppelschaden = false;
    s.flagDoppelgold = false;
    s.flagPanzer = false;
    s.flagErlass = false;
    s.flagKonter = false;
    s.statAnnehmen = 0;
    s.statScharfZugestellt = 0;
    s.statWettEinsatz = 0;
    s.statWettRichtig = 0;
    s.statWettFalsch = 0;
    s.statBluffErwischt = 0;
  }
}

function starteSpiel(raum: SmRaum, now: number, rng: Zufall, nochmal: boolean): void {
  setzeSpielerZurueck(raum, raum.settings);
  if (nochmal) {
    raum.abendPartie = Math.max(1, raum.abendPartie || 1) + 1;
  } else {
    raum.abendPartie = 1;
    raum.abendPosten = [];
    raum.abendPartien = [];
  }
  raum.status = "RUNNING";
  raum.letzterGeberSitz = null;
  raum.umschlagDeck = mischeUmschlagDeck(rng);
  raum.trinkPosten = [];
  raum.letzteEreignisse = [];
  raum.spielEnde = null;
  raum.reveal = null;
  raum.wetten = [];
  raum.wettenErgebnis = null;
  raum.auktion = null;
  raum.angebot = null;
  raum.koffer = null;
  raum.zielId = null;
  raum.geberId = null;
  if (nochmal) ereignis(raum, "NOCHMAL", now, "Neues Spiel. Alle starten frisch.");
  starteRunde(raum, 1, now, rng);
}

function starteRunde(raum: SmRaum, runde: number, now: number, rng: Zufall): void {
  const regeln = SM_REGELN[raum.settings.laenge];
  raum.runde = runde;
  raum.status = "RUNNING";
  raum.phase = "KOFFER_INSIGHT";
  raum.phaseEndetAt = now + SM_KOFFER_INSIGHT_MS;
  raum.zielId = null;
  raum.angebot = null;
  raum.wetten = [];
  raum.wettenErgebnis = null;
  raum.reveal = null;
  raum.auktion = null;
  raum.spielEnde = null;
  raum.koffer = null;
  raum.kofferGewichte = null;
  for (const s of raum.spieler) s.schluckeRunde = 0;

  const lebende = lebendeSpieler(raum);
  if (lebende.length === 0) return;
  const letzter = raum.letzterGeberSitz;
  const geber =
    letzter === null
      ? lebende[0]
      : (lebende.find((s) => s.sitz > letzter) ?? lebende[0]);
  raum.geberId = geber.id;
  raum.letzterGeberSitz = geber.sitz;

  const lebenGesamt = lebende.reduce((summe, s) => summe + s.leben, 0);
  const minLeben = lebende.reduce((min, s) => Math.min(min, s.leben), Number.POSITIVE_INFINITY);
  const gewichte = kofferGewichte({
    runde,
    lebende: lebende.length,
    lebenGesamt,
    minLeben,
  });
  raum.kofferGewichte = gewichte;
  raum.koffer = zieheKoffer(gewichte, rng);

  ereignis(
    raum,
    "RUNDE_START",
    now,
    `Runde ${runde} von ${regeln.maxRunden}. ${geber.name} ist Geber.`,
    geber.id,
  );
  raum.updatedAt = now;
  raum.ablaufAt = now + SM_ROOM_TTL_MS;
}

function waehleZiel(raum: SmRaum, zielId: string, now: number): void {
  raum.zielId = zielId;
  raum.angebot = { zielEntscheidung: null, preis: null, geberEntscheidung: null, geberFrist: null };
  raum.phase = "OFFER_DECISION";
  raum.phaseEndetAt = now + SM_OFFER_DECISION_MS;
  ereignis(
    raum,
    "ZIEL_GEWAEHLT",
    now,
    `${spielerName(raum, raum.geberId)} schiebt den Koffer zu ${spielerName(raum, zielId)}.`,
    zielId,
  );
  raum.updatedAt = now;
}

function schliesseZielEntscheidungAb(raum: SmRaum, zielId: string, now: number): void {
  raum.zielId = zielId;
  raum.angebot = { zielEntscheidung: "ANNEHMEN", preis: null, geberEntscheidung: null, geberFrist: null };
  raum.phase = "OFFER_DECISION";
  raum.phaseEndetAt = now + SM_OFFER_DECISION_MS;
  ereignis(
    raum,
    "ZIEL_GEWAEHLT",
    now,
    `${spielerName(raum, raum.geberId)} schiebt den Koffer zu ${spielerName(raum, zielId)}.`,
    zielId,
  );
}

// ---------------------------------------------------------------------------
// Auflösung und KOFFER_REVEAL
// ---------------------------------------------------------------------------

function ausscheiden(raum: SmRaum, spieler: SmSpieler, now: number): void {
  if (spieler.ausgeschieden) return;
  spieler.leben = 0;
  spieler.ausgeschieden = true;
  ereignis(
    raum,
    "AUSSCHIED",
    now,
    `${spieler.name} scheidet aus dem Koffer-Duell aus und bleibt als Wett-Jury aktiv.`,
    spieler.id,
  );
}

/** Zahlt eine Seitenwette aus: Gewinn +Einsatz, Verlust −Einsatz (nie unter 0). */
function loeseWetten(
  raum: SmRaum,
  ausgang: SmTipp,
  now: number,
): SmSeitenwettenErgebnis | null {
  if (raum.wetten.length === 0) return null;
  const posten: SmWettenPosten[] = [];
  for (const wette of raum.wetten) {
    const spieler = raum.spieler.find((s) => s.id === wette.spielerId);
    if (!spieler) continue;
    const richtig = wette.tipp === ausgang;
    let delta: number;
    let gebucht = 0;
    let gedeckelt = 0;
    if (richtig) {
      delta = wette.einsatz;
      spieler.geld += wette.einsatz;
      spieler.statWettRichtig += 1;
      bucheAbend(raum, spieler, wette.einsatz, "SEITENWETTE", "Seitenwette gewonnen", now);
    } else {
      const gezahlt = zahle(raum, spieler, wette.einsatz);
      delta = -gezahlt;
      spieler.statWettFalsch += 1;
      bucheAbend(raum, spieler, -gezahlt, "SEITENWETTE", "Seitenwette verloren", now);
      const trink = trinke(raum, spieler, einsatzSchluck(wette.einsatz), "FALSCHE_SEITENWETTE", now);
      gebucht = trink.gebucht;
      gedeckelt = trink.gedeckelt;
    }
    posten.push({
      spielerId: spieler.id,
      name: spieler.name,
      tipp: wette.tipp,
      einsatz: wette.einsatz,
      richtig,
      delta,
      schlucke: gebucht,
      gedeckelt,
    });
  }
  return { ausgang, posten };
}

function starteReveal(raum: SmRaum, art: SmReveal["art"], now: number): void {
  const geber = raum.spieler.find((s) => s.id === raum.geberId) ?? null;
  const ziel = raum.spieler.find((s) => s.id === raum.zielId) ?? null;
  const koffer = raum.koffer;
  const ausgang: SmTipp = art === "ZIEL" ? "WAHRHEIT" : "BLUFF";
  const seitenwetten = loeseWetten(raum, ausgang, now);

  let opfer: SmSpieler | null = null;
  let revealKoffer: SmKoffer | null = koffer;
  let wirkungText = "";
  let deltaGeld = 0;
  let lebenDelta = 0;

  if (art === "VERNICHTET") {
    revealKoffer = null;
    const preis = raum.angebot?.preis ?? 0;
    let preisEffektiv = preis;
    if (geber?.flagKonter) {
      geber.flagKonter = false;
      preisEffektiv = Math.round(preis / 2);
    }
    const gezahlt = geber ? zahle(raum, geber, preisEffektiv) : 0;
    if (ziel) ziel.geld += gezahlt;
    deltaGeld = gezahlt;
    if (geber) bucheAbend(raum, geber, -gezahlt, "VERNICHTUNG", "Koffer vernichtet, an das Ziel gezahlt", now);
    if (ziel) bucheAbend(raum, ziel, gezahlt, "VERNICHTUNG", "Koffer vernichtet, vom Geber erhalten", now);
    if (geber && koffer !== "GOLD") {
      geber.statBluffErwischt += 1;
      trinke(raum, geber, SM_SCHLUCK.bluffErwischt, "BLUFF_ERWISCHT", now);
    }
    wirkungText =
      gezahlt > 0
        ? `Vernichtet. ${formatiereGeld(gezahlt)} an ${ziel?.name ?? "das Ziel"}.`
        : `Vernichtet. ${ziel?.name ?? "Das Ziel"} geht leer aus.`;
  } else {
    opfer = art === "ZIEL" ? ziel : geber;
    if (opfer && koffer) {
      if (koffer === "GOLD") {
        const betrag = opfer.flagDoppelgold ? SM_GOLD_DOPPELT : SM_GOLD;
        if (opfer.flagDoppelgold) opfer.flagDoppelgold = false;
        opfer.geld += betrag;
        deltaGeld = betrag;
        bucheAbend(raum, opfer, betrag, "GOLD", "Gold-Koffer", now);
        wirkungText = `Gold! +${formatiereGeld(betrag)}.`;
      } else if (koffer === "NIETE") {
        wirkungText = "Niete. 0 €.";
      } else {
        if (opfer.flagPanzer) {
          opfer.flagPanzer = false;
          wirkungText = "Scharf. Der Panzer hält.";
        } else {
          const dmg = Math.min(opfer.flagDoppelschaden ? 2 : 1, opfer.leben);
          opfer.flagDoppelschaden = false;
          opfer.leben = Math.max(0, opfer.leben - dmg);
          lebenDelta = -dmg;
          if (art === "ZIEL" && geber) geber.statScharfZugestellt += 1;
          trinke(raum, opfer, SM_SCHLUCK.scharferKoffer, "SCHARFER_KOFFER", now);
          wirkungText =
            dmg >= 2
              ? "Scharf. Doppelter Schaden: 2 Leben weg."
              : "Scharf. Ein Leben weg.";
          if (opfer.leben <= 0) ausscheiden(raum, opfer, now);
        }
      }
    } else {
      wirkungText = "Der Koffer bleibt zu.";
    }
  }

  const reveal: SmReveal = {
    startAt: now,
    endeAt: now + SM_KOFFER_REVEAL_MS,
    art,
    koffer: revealKoffer,
    opferId: opfer?.id ?? null,
    opferName: opfer?.name ?? null,
    wirkungText,
    deltaGeld,
    lebenDelta,
    seitenwetten,
  };
  raum.reveal = reveal;
  raum.wettenErgebnis = seitenwetten;
  raum.phase = "KOFFER_REVEAL";
  raum.phaseEndetAt = reveal.endeAt;
  ereignis(raum, "REVEAL_START", now, "Der Koffer öffnet sich.");
  raum.updatedAt = now;
}

function finalisiereAngebot(raum: SmRaum, now: number): void {
  const angebot = raum.angebot;
  let art: SmReveal["art"] = "ZIEL";
  if (angebot?.zielEntscheidung === "ZURUECKSCHIEBEN") {
    art = angebot.geberEntscheidung === "ZAHLEN" ? "VERNICHTET" : "GEBER";
  }
  starteReveal(raum, art, now);
}

// ---------------------------------------------------------------------------
// Auktion
// ---------------------------------------------------------------------------

function starteAuktion(raum: SmRaum, now: number, rng: Zufall): void {
  if (raum.umschlagDeck.length === 0) raum.umschlagDeck = mischeUmschlagDeck(rng);
  const umschlagId = raum.umschlagDeck.shift() ?? "LEBEN";
  const auktion: SmAuktion = {
    umschlagId,
    startAt: now,
    endeAt: now + SM_AUCTION_MS,
    gebote: [],
    naechsteReihe: 0,
    ergebnis: null,
    ergebnisEndeAt: 0,
  };
  raum.auktion = auktion;
  raum.phase = "AUCTION_ROUND";
  raum.phaseEndetAt = auktion.endeAt;
  ereignis(raum, "AUKTION_START", now, `Schwarzer Umschlag: ${UMSCHLAEGE[umschlagId].titel}.`);
  raum.updatedAt = now;
}

function wendeUmschlagAn(raum: SmRaum, spieler: SmSpieler, umschlagId: SmUmschlagId, now: number): string {
  switch (umschlagId) {
    case "LEBEN":
      if (spieler.ausgeschieden) return "Ein Leben dazu. Als Ausgeschiedener wirkungslos.";
      spieler.leben += 1;
      return "Ein Leben dazu.";
    case "DOPPELSCHADEN":
      spieler.flagDoppelschaden = true;
      return "Doppelter Schaden wartet.";
    case "SCHULDENERLASS":
      spieler.flagErlass = true;
      return "Schuldenerlass: nächste Zahlung frei.";
    case "DOPPELGOLD":
      spieler.flagDoppelgold = true;
      return "Doppelter Gold-Koffer wartet.";
    case "PANZER":
      spieler.flagPanzer = true;
      return "Panzer hält den nächsten scharfen Koffer ab.";
    case "ZEHNT": {
      let summe = 0;
      for (const anderer of raum.spieler) {
        if (anderer.id === spieler.id) continue;
        const betrag = Math.min(SM_ZEHNT, Math.max(0, anderer.geld));
        if (betrag > 0) {
          anderer.geld -= betrag;
          summe += betrag;
          bucheAbend(raum, anderer, -betrag, "ZEHNT", `Zehnt an ${spieler.name}`, now);
        }
      }
      spieler.geld += summe;
      bucheAbend(raum, spieler, summe, "ZEHNT", "Zehnt von allen", now);
      return `Zehnt: +${formatiereGeld(summe)} von allen.`;
    }
    case "GNADE":
      spieler.geld += SM_GNADE;
      bucheAbend(raum, spieler, SM_GNADE, "GNADE", "Gnade", now);
      return `Gnade: +${formatiereGeld(SM_GNADE)}.`;
    case "KONTER":
      spieler.flagKonter = true;
      return "Konter: nächster Preis halbiert.";
  }
}

function schliesseAuktionAb(raum: SmRaum, now: number): void {
  const auktion = raum.auktion;
  if (!auktion || auktion.ergebnis) return;
  let bester: { spielerId: string; betrag: number; bei: number; reihe: number } | null = null;
  for (const gebot of auktion.gebote) {
    if (
      !bester ||
      gebot.betrag > bester.betrag ||
      (gebot.betrag === bester.betrag &&
        (gebot.bei < bester.bei || (gebot.bei === bester.bei && gebot.reihe < bester.reihe)))
    ) {
      bester = gebot;
    }
  }
  auktion.ergebnisEndeAt = now + SM_AUCTION_ERGEBNIS_MS;
  raum.phaseEndetAt = auktion.ergebnisEndeAt;
  if (!bester) {
    auktion.ergebnis = {
      gewinnerId: null,
      gewinnerName: null,
      betrag: 0,
      umschlagId: auktion.umschlagId,
      text: "Kein Gebot. Der Umschlag wandert zurück.",
    };
    ereignis(raum, "AUKTION_LEER", now, "Kein Gebot. Der Umschlag wandert zurück.");
    raum.updatedAt = now;
    return;
  }
  const gewinner = raum.spieler.find((s) => s.id === bester!.spielerId);
  if (!gewinner) return;
  const gezahlt = zahle(raum, gewinner, bester.betrag);
  const titel = UMSCHLAEGE[auktion.umschlagId].titel;
  bucheAbend(raum, gewinner, -gezahlt, "AUKTION", `Zuschlag: ${titel}`, now);
  const wirkung = wendeUmschlagAn(raum, gewinner, auktion.umschlagId, now);
  auktion.ergebnis = {
    gewinnerId: gewinner.id,
    gewinnerName: gewinner.name,
    betrag: gezahlt,
    umschlagId: auktion.umschlagId,
    text: wirkung,
  };
  ereignis(
    raum,
    "AUKTION_ZUSCHLAG",
    now,
    `Zuschlag: ${gewinner.name} zahlt ${formatiereGeld(gezahlt)}. ${titel}: ${wirkung}`,
    gewinner.id,
  );
  raum.updatedAt = now;
}

// ---------------------------------------------------------------------------
// Rundenende, Spielende, Awards
// ---------------------------------------------------------------------------

function baueEnde(raum: SmRaum, grund: SmSpielEnde["grund"]): SmSpielEnde {
  const lebende = lebendeSpieler(raum);
  const nachGeld = (a: SmSpieler, b: SmSpieler): number =>
    b.geld - a.geld || b.leben - a.leben || a.sitz - b.sitz;

  let gewinner: SmSpieler;
  if (grund === "LETZTER") {
    if (lebende.length === 1) {
      gewinner = lebende[0];
    } else {
      gewinner = (lebende.length > 0 ? [...lebende] : [...raum.spieler]).sort(nachGeld)[0];
    }
  } else {
    const kandidaten = lebende.length > 0 ? lebende : [...raum.spieler];
    gewinner = [...kandidaten].sort(nachGeld)[0];
  }

  const uebrige = raum.spieler.filter((s) => s.id !== gewinner.id).sort(nachGeld);
  const geordnet = [gewinner, ...uebrige];
  const rangliste = geordnet.map((s, index) => ({
    platz: index + 1,
    spielerId: s.id,
    name: s.name,
    geld: s.geld,
    leben: s.leben,
    ausgeschieden: s.ausgeschieden,
    istGewinner: s.id === gewinner.id,
  }));

  const awards: SmAward[] = [];
  const besterNach = (
    wert: (s: SmSpieler) => number,
  ): { spieler: SmSpieler; wert: number } | null => {
    const sortiert = [...raum.spieler].sort(
      (a, b) => wert(b) - wert(a) || b.geld - a.geld || a.sitz - b.sitz,
    );
    if (sortiert.length === 0) return null;
    const wertTop = wert(sortiert[0]);
    if (wertTop <= 0) return null;
    return { spieler: sortiert[0], wert: wertTop };
  };
  const eiskalt = besterNach((s) => s.statAnnehmen);
  if (eiskalt) {
    awards.push({
      id: "EISKALTER",
      titel: "Der Eiskalte",
      spielerId: eiskalt.spieler.id,
      name: eiskalt.spieler.name,
      wert: eiskalt.wert,
      text: `${eiskalt.wert}× eiskalt selbst angenommen`,
    });
  }
  const witwe = besterNach((s) => s.statScharfZugestellt);
  if (witwe) {
    awards.push({
      id: "WITWENMACHERIN",
      titel: "Die Witwenmacherin",
      spielerId: witwe.spieler.id,
      name: witwe.spieler.name,
      wert: witwe.wert,
      text: `${witwe.wert}× scharfen Koffer zugestellt`,
    });
  }
  const zocker = besterNach((s) => s.statWettEinsatz);
  if (zocker) {
    awards.push({
      id: "ZOCKER",
      titel: "Der Zocker",
      spielerId: zocker.spieler.id,
      name: zocker.spieler.name,
      wert: zocker.wert,
      text: `${formatiereGeld(zocker.wert)} auf Seitenwetten gesetzt`,
    });
  }

  return {
    gewinnerId: gewinner.id,
    gewinnerName: gewinner.name,
    grund,
    rangliste,
    awards,
  };
}

function geheInRundeEnde(raum: SmRaum, now: number): void {
  raum.phase = "ROUND_END";
  raum.phaseEndetAt = now + SM_ROUND_END_MS;
  raum.updatedAt = now;

  // Pleite-Regel: 0 € bei ROUND_END kostet ein Leben.
  for (const s of lebendeSpieler(raum)) {
    if (s.geld <= 0) {
      s.geld = 0;
      s.leben = Math.max(0, s.leben - 1);
      ereignis(raum, "PLEITE", now, `${s.name} ist pleite: ein Leben weg.`, s.id);
      if (s.leben <= 0) ausscheiden(raum, s, now);
    }
  }

  const regeln = SM_REGELN[raum.settings.laenge];
  const lebende = lebendeSpieler(raum);
  let ende: SmSpielEnde | null = null;
  if (lebende.length <= 1) {
    ende = baueEnde(raum, "LETZTER");
  } else if (raum.runde >= regeln.maxRunden) {
    ende = baueEnde(raum, "RUNDENLIMIT");
  }
  raum.spielEnde = ende;
  if (ende) merkeAbendPartie(raum, ende, now);
  ereignis(raum, "RUNDE_ENDE", now, `Runde ${raum.runde} vorbei.`);
}

// ---------------------------------------------------------------------------
// Zeitmaschine
// ---------------------------------------------------------------------------

/** Bringt den Raum auf den Stand von `now`. Deterministisch mit `rng`, ohne Nebenwirkungen. */
export function advance(raum: SmRaum, now: number, rng: Zufall = Math.random): SmRaum {
  if (raum.status !== "RUNNING" || !raum.phase) return raum;
  let aktuell = raum;
  let runde = 0;
  while (runde < 8 && aktuell.status === "RUNNING" && aktuell.phase && aktuell.phase !== "GAME_OVER") {
    runde += 1;
    if (aktuell.phaseEndetAt > now) break;
    const naechster = kopiere(aktuell);
    switch (aktuell.phase) {
      case "KOFFER_INSIGHT": {
        const geber = naechster.spieler.find((s) => s.id === naechster.geberId);
        const kandidaten = lebendeSpieler(naechster).filter((s) => s.id !== naechster.geberId);
        if (geber && kandidaten.length > 0) {
          const ziel = kandidaten[Math.floor(rng() * kandidaten.length)];
          schliesseZielEntscheidungAb(naechster, ziel.id, now);
          naechster.phaseEndetAt = now + SM_OFFER_DECISION_MS;
        } else {
          naechster.status = "ENDE";
          naechster.phase = "GAME_OVER";
          naechster.phaseEndetAt = 0;
        }
        break;
      }
      case "OFFER_DECISION":
      case "SIDE_BET_WINDOW":
        finalisiereAngebot(naechster, now);
        break;
      case "KOFFER_REVEAL":
        geheInRundeEnde(naechster, now);
        break;
      case "ROUND_END": {
        if (naechster.spielEnde) {
          naechster.phase = "GAME_OVER";
          naechster.status = "ENDE";
          naechster.phaseEndetAt = 0;
          ereignis(
            naechster,
            "SPIEL_ENDE",
            now,
            `${naechster.spielEnde.gewinnerName} gewinnt.`,
            naechster.spielEnde.gewinnerId,
          );
        } else if (naechster.runde % SM_AUKTION_ALLE_RUNDEN === 0) {
          starteAuktion(naechster, now, rng);
        } else {
          starteRunde(naechster, naechster.runde + 1, now, rng);
        }
        break;
      }
      case "AUCTION_ROUND": {
        const auktion = naechster.auktion;
        if (!auktion) {
          starteRunde(naechster, naechster.runde + 1, now, rng);
        } else if (!auktion.ergebnis) {
          schliesseAuktionAb(naechster, now);
        } else {
          starteRunde(naechster, naechster.runde + 1, now, rng);
        }
        break;
      }
      default:
        break;
    }
    naechster.updatedAt = now;
    naechster.ablaufAt = now + SM_ROOM_TTL_MS;
    // Jede sichtbare Änderung bekommt eine neue Revision.
    if (naechster.revision === aktuell.revision) naechster.revision = aktuell.revision + 1;
    aktuell = naechster;
  }
  return aktuell;
}

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

function quittung(raum: SmRaum, actionId: string | undefined, ok: boolean, fehler: string | null): void {
  if (!actionId) return;
  raum.verarbeiteteAktionen[actionId] = { ok, fehler };
  raum.aktionsReihenfolge.push(actionId);
  while (raum.aktionsReihenfolge.length > SM_AKTIONEN_MAX) {
    const alt = raum.aktionsReihenfolge.shift();
    if (alt) delete raum.verarbeiteteAktionen[alt];
  }
}

export function applyAction(
  original: SmRaum,
  akteur: SmAkteur,
  aktion: SmAktion,
  now: number,
  _rng: Zufall = Math.random,
): AktionsErgebnis {
  const actionId =
    "actionId" in aktion && typeof aktion.actionId === "string" && aktion.actionId.length > 0
      ? aktion.actionId
      : undefined;

  if (actionId && original.verarbeiteteAktionen[actionId]) {
    const alt = original.verarbeiteteAktionen[actionId];
    return { ok: alt.ok, code: alt.ok ? OK : KONFLIKT, fehler: alt.fehler, raum: original };
  }

  const raum = kopiere(original);
  const fehler = (code: number, text: string): AktionsErgebnis => ({
    ok: false,
    code,
    fehler: text,
    raum: original,
  });
  const erfolg = (): AktionsErgebnis => {
    quittung(raum, actionId, true, null);
    raum.updatedAt = now;
    raum.ablaufAt = now + SM_ROOM_TTL_MS;
    raum.revision += 1;
    return { ok: true, code: OK, fehler: null, raum };
  };

  if (akteur.art === "tv") {
    if (akteur.tvId !== original.tvId) return fehler(VERBOTEN, "Dieser Fernseher leitet die Runde nicht.");
    switch (aktion.type) {
      case "SET_SETTINGS": {
        if (raum.status !== "LOBBY") return fehler(KONFLIKT, "Die Einstellungen sind fest.");
        if (aktion.laenge !== "STANDARD" && aktion.laenge !== "BLITZ") return fehler(UNGUELTIG, "Unbekannte Länge.");
        if (aktion.edition !== "STANDARD" && aktion.edition !== "TRINK") return fehler(UNGUELTIG, "Unbekannte Edition.");
        raum.settings = { laenge: aktion.laenge, edition: aktion.edition };
        return erfolg();
      }
      case "START": {
        if (raum.status !== "LOBBY") return fehler(KONFLIKT, "Das Spiel läuft bereits.");
        if (raum.spieler.length < SM_MIN_PLAYERS) return fehler(KONFLIKT, "Mindestens drei Spieler nötig.");
        if (raum.spieler.length > SM_MAX_PLAYERS) return fehler(KONFLIKT, "Höchstens acht Spieler.");
        starteSpiel(raum, now, _rng, false);
        return erfolg();
      }
      case "NOCHMAL": {
        if (raum.status !== "ENDE" || raum.phase !== "GAME_OVER") {
          return fehler(KONFLIKT, "Nochmal geht erst am Spielende.");
        }
        starteSpiel(raum, now, _rng, true);
        return erfolg();
      }
      default:
        return fehler(UNGUELTIG, "Diese Aktion kennt der TV nicht.");
    }
  }

  // Hand-Aktionen
  const spieler = raum.spieler.find((s) => s.id === akteur.spielerId);
  if (!spieler) return fehler(VERBOTEN, "Du spielst nicht in dieser Runde mit.");

  if (aktion.type === "PING") return erfolg();
  if (raum.status !== "RUNNING") return fehler(KONFLIKT, "Das Spiel läuft nicht.");

  switch (aktion.type) {
    case "WAEHLE_ZIEL": {
      if (raum.phase !== "KOFFER_INSIGHT") return fehler(KONFLIKT, "Jetzt wird kein Ziel gewählt.");
      if (raum.geberId !== spieler.id) return fehler(VERBOTEN, "Nur der Geber wählt das Ziel.");
      const ziel = raum.spieler.find((s) => s.id === aktion.zielId);
      if (!ziel || ziel.ausgeschieden || ziel.id === spieler.id) {
        return fehler(UNGUELTIG, "Dieses Ziel ist nicht möglich.");
      }
      waehleZiel(raum, ziel.id, now);
      return erfolg();
    }
    case "ZIEL_ANNEHMEN": {
      if (raum.phase !== "OFFER_DECISION" || !raum.angebot) return fehler(KONFLIKT, "Jetzt wird nicht entschieden.");
      if (raum.zielId !== spieler.id) return fehler(VERBOTEN, "Nur das Ziel entscheidet.");
      if (raum.angebot.zielEntscheidung !== null) return fehler(KONFLIKT, "Das Ziel hat schon entschieden.");
      raum.angebot.zielEntscheidung = "ANNEHMEN";
      ereignis(raum, "ZIEL_ANNEHMEN", now, `${spieler.name} nimmt den Koffer an.`, spieler.id);
      finalisiereAngebot(raum, now);
      return erfolg();
    }
    case "ZIEL_ZURUECKSCHIEBEN": {
      if (raum.phase !== "OFFER_DECISION" || !raum.angebot) return fehler(KONFLIKT, "Jetzt wird nicht entschieden.");
      if (raum.zielId !== spieler.id) return fehler(VERBOTEN, "Nur das Ziel entscheidet.");
      if (raum.angebot.zielEntscheidung !== null) return fehler(KONFLIKT, "Das Ziel hat schon entschieden.");
      const preis = aktion.preis;
      if (
        !Number.isInteger(preis) ||
        preis < SM_PREIS_MIN ||
        preis > SM_PREIS_MAX ||
        preis % SM_PREIS_STUFE !== 0
      ) {
        return fehler(UNGUELTIG, "Der Preis liegt zwischen 10.000 und 30.000 €.");
      }
      raum.angebot.zielEntscheidung = "ZURUECKSCHIEBEN";
      raum.angebot.preis = preis;
      raum.angebot.geberFrist = now + SM_GEBER_NACHFRIST_MS;
      raum.phaseEndetAt = Math.max(raum.phaseEndetAt, raum.angebot.geberFrist);
      ereignis(
        raum,
        "ZIEL_ZURUECK",
        now,
        `${spieler.name} schiebt zurück und verlangt ${formatiereGeld(preis)}.`,
        spieler.id,
      );
      return erfolg();
    }
    case "GEBER_ANNEHMEN": {
      if (raum.phase !== "OFFER_DECISION" || !raum.angebot) return fehler(KONFLIKT, "Jetzt wird nicht entschieden.");
      if (raum.geberId !== spieler.id) return fehler(VERBOTEN, "Nur der Geber entscheidet.");
      if (raum.angebot.zielEntscheidung !== "ZURUECKSCHIEBEN") {
        return fehler(KONFLIKT, "Es liegt kein Zurückschieben vor.");
      }
      if (raum.angebot.geberEntscheidung !== null) return fehler(KONFLIKT, "Der Geber hat schon entschieden.");
      raum.angebot.geberEntscheidung = "ANNEHMEN";
      spieler.statAnnehmen += 1;
      ereignis(raum, "GEBER_ANNEHMEN", now, `${spieler.name} nimmt den Koffer selbst an.`, spieler.id);
      finalisiereAngebot(raum, now);
      return erfolg();
    }
    case "GEBER_ZAHLEN": {
      if (raum.phase !== "OFFER_DECISION" || !raum.angebot) return fehler(KONFLIKT, "Jetzt wird nicht entschieden.");
      if (raum.geberId !== spieler.id) return fehler(VERBOTEN, "Nur der Geber entscheidet.");
      if (raum.angebot.zielEntscheidung !== "ZURUECKSCHIEBEN") {
        return fehler(KONFLIKT, "Es liegt kein Zurückschieben vor.");
      }
      if (raum.angebot.geberEntscheidung !== null) return fehler(KONFLIKT, "Der Geber hat schon entschieden.");
      raum.angebot.geberEntscheidung = "ZAHLEN";
      ereignis(
        raum,
        "GEBER_ZAHLT",
        now,
        `${spieler.name} zahlt ${formatiereGeld(raum.angebot.preis ?? 0)} und vernichtet den Koffer.`,
        spieler.id,
      );
      finalisiereAngebot(raum, now);
      return erfolg();
    }
    case "SEITENWETTE": {
      if (raum.phase !== "OFFER_DECISION" || !raum.angebot || raum.reveal) {
        return fehler(KONFLIKT, "Das Seitenwetten-Fenster ist zu.");
      }
      if (spieler.id === raum.geberId || spieler.id === raum.zielId) {
        return fehler(VERBOTEN, "Geber und Ziel wetten nicht mit.");
      }
      if (raum.wetten.some((w) => w.spielerId === spieler.id)) {
        return fehler(KONFLIKT, "Deine Wette steht schon.");
      }
      if (aktion.tipp !== "WAHRHEIT" && aktion.tipp !== "BLUFF") return fehler(UNGUELTIG, "Unbekannter Tipp.");
      if (!istGueltigerEinsatz(aktion.einsatz)) return fehler(UNGUELTIG, "Einsatz: 5.000, 15.000 oder 30.000 €.");
      if (spieler.geld < aktion.einsatz) return fehler(KONFLIKT, "Dein Kontostand reicht nicht.");
      const wette: SmSeitenwette = {
        spielerId: spieler.id,
        tipp: aktion.tipp,
        einsatz: aktion.einsatz,
        bei: now,
      };
      raum.wetten.push(wette);
      spieler.statWettEinsatz += aktion.einsatz;
      return erfolg();
    }
    case "GEBOT": {
      const auktion = raum.auktion;
      if (raum.phase !== "AUCTION_ROUND" || !auktion || auktion.ergebnis) {
        return fehler(KONFLIKT, "Jetzt wird nicht geboten.");
      }
      const betrag = aktion.betrag;
      const obergrenze = Math.min(
        SM_GEBOT_MAX,
        Math.max(0, spieler.geld) + (spieler.flagErlass ? SM_ERLASS_MAX : 0),
      );
      if (
        !Number.isInteger(betrag) ||
        betrag < SM_GEBOT_MIN ||
        betrag % SM_GEBOT_STUFE !== 0 ||
        betrag > obergrenze
      ) {
        return fehler(UNGUELTIG, "Dieses Gebot ist nicht möglich.");
      }
      const vorhanden = auktion.gebote.find((g) => g.spielerId === spieler.id);
      if (vorhanden) {
        vorhanden.betrag = betrag;
        vorhanden.bei = now;
        vorhanden.reihe = auktion.naechsteReihe;
      } else {
        auktion.gebote.push({
          spielerId: spieler.id,
          betrag,
          bei: now,
          reihe: auktion.naechsteReihe,
        });
      }
      auktion.naechsteReihe += 1;
      return erfolg();
    }
    default:
      return fehler(UNGUELTIG, "Unbekannte Aktion.");
  }
}

// ---------------------------------------------------------------------------
// Getrennte Client-Sichten
// ---------------------------------------------------------------------------

function oeffentlicherSpieler(raum: SmRaum, s: SmSpieler): SmTvSicht["spieler"][number] {
  return {
    id: s.id,
    name: s.name,
    sitz: s.sitz,
    istGast: s.istGast,
    verbunden: s.verbunden,
    geld: s.geld,
    leben: s.leben,
    ausgeschieden: s.ausgeschieden,
    schluckeGesamt: raum.settings.edition === "TRINK" ? s.schluckeGesamt : 0,
    rolleInRunde: s.id === raum.geberId ? "GEBER" : s.id === raum.zielId ? "ZIEL" : null,
  };
}

function basisSicht(raum: SmRaum, now: number, art: "tv" | "hand"): Omit<SmTvSicht, "art"> & { art: "tv" | "hand" } {
  const regeln = SM_REGELN[raum.settings.laenge];
  const imSpiel = raum.status === "RUNNING";
  const revealSichtbar = Boolean(raum.reveal) && (raum.phase === "KOFFER_REVEAL" || raum.phase === "ROUND_END" || raum.phase === "GAME_OVER" || raum.phase === "AUCTION_ROUND");
  const spielEndeSichtbar = Boolean(raum.spielEnde) && raum.phase === "GAME_OVER";
  const angebot = raum.angebot;
  const seitenwettenFenster =
    imSpiel && raum.phase === "OFFER_DECISION" && !raum.reveal && angebot !== null;
  return {
    art,
    code: raum.code,
    revision: raum.revision,
    now,
    status: raum.status,
    phase: raum.phase,
    phaseEndetAt: raum.phaseEndetAt,
    restMs: raum.phaseEndetAt > 0 ? Math.max(0, raum.phaseEndetAt - now) : 0,
    runde: raum.runde,
    settings: raum.settings,
    regeln,
    spieler: [...raum.spieler].sort((a, b) => a.sitz - b.sitz).map((s) => oeffentlicherSpieler(raum, s)),
    geberId: raum.geberId,
    zielId: raum.zielId,
    angebot: angebot
      ? {
          zielEntscheidung: angebot.zielEntscheidung,
          preis: angebot.preis,
          geberEntscheidung: angebot.geberEntscheidung,
          geberFrist: angebot.geberFrist,
        }
      : null,
    seitenwettenFenster,
    wettenAnzahl: raum.wetten.length,
    reveal: revealSichtbar ? raum.reveal : null,
    auktion: raum.auktion
      ? {
          umschlagId: raum.auktion.umschlagId,
          titel: UMSCHLAEGE[raum.auktion.umschlagId].titel,
          text: UMSCHLAEGE[raum.auktion.umschlagId].text,
          startAt: raum.auktion.startAt,
          endeAt: raum.auktion.endeAt,
          geboteAnzahl: raum.auktion.gebote.length,
          abgeschlossen: raum.auktion.ergebnis !== null,
          ergebnis: raum.auktion.ergebnis,
          ergebnisEndeAt: raum.auktion.ergebnisEndeAt,
        }
      : null,
    spielEnde: spielEndeSichtbar ? raum.spielEnde : null,
    abend: baueAbendwertung({
      partie: raum.abendPartie || 0,
      posten: raum.abendPosten ?? [],
      partien: raum.abendPartien ?? [],
      spieler: raum.spieler,
    }),
    ereignisse: [...raum.letzteEreignisse],
  };
}

function leereHandSicht(raum: SmRaum, now: number, spielerId: string | null): SmHandSicht | null {
  if (!spielerId) return null;
  const spieler = raum.spieler.find((s) => s.id === spielerId);
  if (!spieler) return null;
  const basis = basisSicht(raum, now, "hand");
  const regeln = SM_REGELN[raum.settings.laenge];
  const imSpiel = raum.status === "RUNNING";
  const auktion = raum.auktion;
  const meinGebot = auktion?.gebote.find((g) => g.spielerId === spieler.id)?.betrag ?? null;
  const eigeneWette = raum.wetten.find((w) => w.spielerId === spieler.id) ?? null;
  const rolle: SmRolle =
    imSpiel && raum.geberId === spieler.id
      ? "GEBER"
      : imSpiel && raum.zielId === spieler.id
        ? "ZIEL"
        : imSpiel && raum.geberId !== null && raum.phase !== "KOFFER_INSIGHT"
          ? "WETT"
          : "KEIN";
  const kofferGeheim: SmKoffer | null =
    imSpiel &&
    raum.geberId === spieler.id &&
    raum.koffer !== null &&
    (raum.phase === "KOFFER_INSIGHT" || raum.phase === "OFFER_DECISION")
      ? raum.koffer
      : null;
  const platz = raum.spielEnde?.rangliste.find((r) => r.spielerId === spieler.id)?.platz ?? null;
  return {
    ...basis,
    art: "hand",
    me: {
      id: spieler.id,
      name: spieler.name,
      sitz: spieler.sitz,
      geld: spieler.geld,
      leben: spieler.leben,
      ausgeschieden: spieler.ausgeschieden,
      verbunden: spieler.verbunden,
      rolle,
      ...(kofferGeheim ? { kofferGeheim } : {}),
      kannZielWaehlen: imSpiel && raum.phase === "KOFFER_INSIGHT" && raum.geberId === spieler.id,
      zielOptionen:
        imSpiel && raum.geberId === spieler.id
          ? lebendeSpieler(raum)
              .filter((s) => s.id !== spieler.id)
              .map((s) => ({ id: s.id, name: s.name, leben: s.leben, geld: s.geld }))
          : [],
      kannZielEntscheiden:
        imSpiel &&
        raum.phase === "OFFER_DECISION" &&
        raum.zielId === spieler.id &&
        raum.angebot?.zielEntscheidung === null &&
        !raum.reveal,
      kannGeberEntscheiden:
        imSpiel &&
        raum.phase === "OFFER_DECISION" &&
        raum.geberId === spieler.id &&
        raum.angebot?.zielEntscheidung === "ZURUECKSCHIEBEN" &&
        raum.angebot.geberEntscheidung === null &&
        !raum.reveal,
      preisMin: SM_PREIS_MIN,
      preisMax: SM_PREIS_MAX,
      preisStufe: SM_PREIS_STUFE,
      kannWetten:
        Boolean(basis.seitenwettenFenster) &&
        spieler.id !== raum.geberId &&
        spieler.id !== raum.zielId &&
        eigeneWette === null &&
        spieler.geld >= SM_EINSAETZE[0],
      meinTipp: eigeneWette?.tipp ?? null,
      meinEinsatz: eigeneWette?.einsatz ?? null,
      einsaetze: SM_EINSAETZE,
      kannBieten:
        imSpiel &&
        raum.phase === "AUCTION_ROUND" &&
        Boolean(auktion) &&
        !auktion?.ergebnis &&
        Math.min(SM_GEBOT_MAX, spieler.geld + (spieler.flagErlass ? SM_ERLASS_MAX : 0)) >= SM_GEBOT_MIN,
      meinGebot,
      gebotMin: SM_GEBOT_MIN,
      gebotMax: Math.min(
        SM_GEBOT_MAX,
        Math.max(0, spieler.geld) + (spieler.flagErlass ? SM_ERLASS_MAX : 0),
      ),
      gebotStufe: SM_GEBOT_STUFE,
      schlucke: {
        gesamt: spieler.schluckeGesamt,
        runde: spieler.schluckeRunde,
        cap: SM_TRINK_CAP_PER_ROUND,
      },
      flags: {
        doppelschaden: spieler.flagDoppelschaden,
        doppelgold: spieler.flagDoppelgold,
        panzer: spieler.flagPanzer,
        erlass: spieler.flagErlass,
        konter: spieler.flagKonter,
      },
      platz,
      istGewinner: raum.spielEnde?.gewinnerId === spieler.id,
      awards: raum.spielEnde?.awards.filter((a) => a.spielerId === spieler.id) ?? [],
    },
  };
}

/**
 * Die einzige Sicht-Ausgabe. `spielerId = null` liefert die TV-Sicht ohne jedes
 * Geheimnis; eine Spieler-Kennung liefert die Handy-Sicht mit eigenem Geheimnis.
 * Unbekannte Kennungen bekommen null.
 */
export function getClientView(raum: SmRaum, spielerId: string | null, now: number): SmTvSicht | SmHandSicht | null {
  if (spielerId === null) {
    const basis = basisSicht(raum, now, "tv");
    return { ...basis, art: "tv" };
  }
  return leereHandSicht(raum, now, spielerId);
}

export type { SmPhase, SmSicht, KofferGewichte };
export { NICHT_GEFUNDEN };
