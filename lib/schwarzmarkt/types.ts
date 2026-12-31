/**
 * SCHWARZMARKT – reine Typen, Zahlen, Zeitwerte und Regeln. Keine
 * Server-Importe, damit TV, Handy, Engine und Tests dieselben Regeln teilen.
 */

export const SM_MIN_PLAYERS = 3;
export const SM_MAX_PLAYERS = 8;

/** Ein Zugfenster für den Geber: Koffer prüfen und Ziel wählen. */
export const SM_KOFFER_INSIGHT_MS = 10_000;
/** Entscheidungsfenster für Ziel und Geber. */
export const SM_OFFER_DECISION_MS = 15_000;
/** Paralleles Seitenwetten-Fenster (startet mit OFFER_DECISION). */
export const SM_SIDE_BET_MS = 15_000;
/** Nachfrist für den Geber, wenn das Ziel zurückgeschoben hat. */
export const SM_GEBER_NACHFRIST_MS = 10_000;
/** KOFFER_REVEAL: 2 s Stille + Öffnung + Effekt + Wett-Auszahlung. */
export const SM_KOFFER_REVEAL_MS = 4_000;
export const SM_REVEAL_STILLE_MS = 2_000;
export const SM_REVEAL_OEFFNUNG_MS = 350;
export const SM_REVEAL_EFFEKT_START_MS = 2_600;
export const SM_REVEAL_EFFEKT_MS = 800;
export const SM_REVEAL_WETTEN_AB_MS = 3_400;
/** Auktionsfenster für geheime Gebote und die Zuschlagsanzeige. */
export const SM_AUCTION_MS = 15_000;
export const SM_AUCTION_ERGEBNIS_MS = 3_500;
/** Rundenabschluss mit Prüfung von Leben und Geld. */
export const SM_ROUND_END_MS = 3_500;
/** Jede dritte Runde: Schwarzer Umschlag. */
export const SM_AUKTION_ALLE_RUNDEN = 3;
/** Obergrenze Schlucke je Person und Runde (Trink-Edition). */
export const SM_TRINK_CAP_PER_ROUND = 8;
/** Ohne Lebenszeichen gilt eine Person nach dieser Zeit als getrennt. */
export const SM_VERBINDUNG_MS = 30_000;
/** Raum bleibt höchstens zwei Stunden ohne Lebenszeichen im Speicher. */
export const SM_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
/** Obergrenze gespeicherter Aktions-Quittungen je Raum. */
export const SM_AKTIONEN_MAX = 200;
/** Obergrenze der Ereignisliste je Raum. */
export const SM_EREIGNISSE_MAX = 24;

export const SM_GOLD = 50_000;
export const SM_GOLD_DOPPELT = 100_000;
export const SM_GNADE = 25_000;
export const SM_ZEHNT = 10_000;
export const SM_ERLASS_MAX = 30_000;

export const SM_PREIS_MIN = 10_000;
export const SM_PREIS_MAX = 30_000;
export const SM_PREIS_STUFE = 5_000;
export const SM_EINSAETZE = [5_000, 15_000, 30_000] as const;
export const SM_GEBOT_MIN = 5_000;
export const SM_GEBOT_STUFE = 5_000;
export const SM_GEBOT_MAX = 200_000;

export type SmLaenge = "STANDARD" | "BLITZ";
export type SmEdition = "STANDARD" | "TRINK";
export type SmStatus = "LOBBY" | "RUNNING" | "ENDE";

export interface SmRegeln {
  laenge: SmLaenge;
  startgeld: number;
  leben: number;
  maxRunden: number;
}

export const SM_REGELN: Record<SmLaenge, SmRegeln> = {
  STANDARD: { laenge: "STANDARD", startgeld: 100_000, leben: 3, maxRunden: 15 },
  BLITZ: { laenge: "BLITZ", startgeld: 75_000, leben: 2, maxRunden: 8 },
};

export interface SmSettings {
  laenge: SmLaenge;
  edition: SmEdition;
}

/** Die Zustände der Server-Maschine. SIDE_BET_WINDOW läuft parallel zu OFFER_DECISION. */
export type SmPhase =
  | "KOFFER_INSIGHT"
  | "OFFER_DECISION"
  | "SIDE_BET_WINDOW"
  | "KOFFER_REVEAL"
  | "AUCTION_ROUND"
  | "ROUND_END"
  | "GAME_OVER";

export type SmKoffer = "GOLD" | "NIETE" | "SCHARF";
export type SmTipp = "WAHRHEIT" | "BLUFF";
export type SmEinsatz = (typeof SM_EINSAETZE)[number];
export type SmRolle = "GEBER" | "ZIEL" | "WETT" | "KEIN";

export type SmUmschlagId =
  | "LEBEN"
  | "DOPPELSCHADEN"
  | "SCHULDENERLASS"
  | "DOPPELGOLD"
  | "PANZER"
  | "ZEHNT"
  | "GNADE"
  | "KONTER";

export type SmAwardId = "EISKALTER" | "WITWENMACHERIN" | "ZOCKER";

/** Trink-Buchung: scharfer Koffer, als Geber beim Bluff erwischt, falsche Seitenwette. */
export const SM_SCHLUCK = {
  scharferKoffer: 3,
  bluffErwischt: 4,
  falscheSeitenwette: { 5000: 1, 15000: 2, 30000: 2 } as Record<number, number>,
} as const;

export type SmTrinkGrund = "SCHARFER_KOFFER" | "BLUFF_ERWISCHT" | "FALSCHE_SEITENWETTE";

// ---------------------------------------------------------------------------
// Raum
// ---------------------------------------------------------------------------

export interface SmSpieler {
  id: string;
  name: string;
  sitz: number;
  istGast: boolean;
  verbunden: boolean;
  letzteAktionAm: number;
  geld: number;
  leben: number;
  ausgeschieden: boolean;
  schluckeGesamt: number;
  schluckeRunde: number;
  /** Effekt-Flags aus Schwarzen Umschlägen. */
  flagDoppelschaden: boolean;
  flagDoppelgold: boolean;
  flagPanzer: boolean;
  flagErlass: boolean;
  flagKonter: boolean;
  /** MVP-Statistik über die ganze Partie. */
  statAnnehmen: number;
  statScharfZugestellt: number;
  statWettEinsatz: number;
  statWettRichtig: number;
  statWettFalsch: number;
  statBluffErwischt: number;
}

export interface SmAngebot {
  zielEntscheidung: "ANNEHMEN" | "ZURUECKSCHIEBEN" | null;
  preis: number | null;
  geberEntscheidung: "ANNEHMEN" | "ZAHLEN" | null;
  /** Absolute Frist für die Geber-Entscheidung nach einem Zurückschieben. */
  geberFrist: number | null;
}

export interface SmSeitenwette {
  spielerId: string;
  tipp: SmTipp;
  einsatz: number;
  bei: number;
}

export interface SmWettenPosten {
  spielerId: string;
  name: string;
  tipp: SmTipp;
  einsatz: number;
  richtig: boolean;
  delta: number;
  schlucke: number;
  gedeckelt: number;
}

export interface SmSeitenwettenErgebnis {
  ausgang: SmTipp;
  posten: SmWettenPosten[];
}

export type SmRevealArt = "ZIEL" | "GEBER" | "VERNICHTET";

export interface SmReveal {
  startAt: number;
  endeAt: number;
  art: SmRevealArt;
  /** Bei VERNICHTET bleibt der Inhalt für immer geheim (null). */
  koffer: SmKoffer | null;
  opferId: string | null;
  opferName: string | null;
  wirkungText: string;
  deltaGeld: number;
  lebenDelta: number;
  seitenwetten: SmSeitenwettenErgebnis | null;
}

export interface SmGebot {
  spielerId: string;
  betrag: number;
  bei: number;
  reihe: number;
}

export interface SmAuktionErgebnis {
  gewinnerId: string | null;
  gewinnerName: string | null;
  betrag: number;
  umschlagId: SmUmschlagId;
  text: string;
}

export interface SmAuktion {
  umschlagId: SmUmschlagId;
  startAt: number;
  endeAt: number;
  gebote: SmGebot[];
  /** Nummer des zuletzt angenommenen Gebots für die Tie-Break-Reihenfolge. */
  naechsteReihe: number;
  ergebnis: SmAuktionErgebnis | null;
  ergebnisEndeAt: number;
}

export interface SmTrinkPosten {
  spielerId: string;
  name: string;
  grund: SmTrinkGrund;
  menge: number;
  gedeckelt: number;
  bei: number;
  text: string;
}

export interface SmRangEintrag {
  platz: number;
  spielerId: string;
  name: string;
  geld: number;
  leben: number;
  ausgeschieden: boolean;
  istGewinner: boolean;
}

export interface SmAward {
  id: SmAwardId;
  titel: string;
  spielerId: string;
  name: string;
  wert: number;
  text: string;
}

export type SmEndeGrund = "LETZTER" | "RUNDENLIMIT";

// ---------------------------------------------------------------------------
// Abendwertung: echte Geldbewegungen und Partien eines Abends im Raum
// ---------------------------------------------------------------------------

export type SmAbendPostenArt = "GOLD" | "SEITENWETTE" | "VERNICHTUNG" | "AUKTION" | "ZEHNT" | "GNADE";

/** Eine gebuchte Geldbewegung: positiv = verdient, negativ = ausgegeben. */
export interface SmAbendPosten {
  partie: number;
  runde: number;
  spielerId: string;
  betrag: number;
  art: SmAbendPostenArt;
  text: string;
  bei: number;
}

export interface SmAbendPartie {
  nummer: number;
  gewinnerId: string;
  gewinnerName: string;
  grund: SmEndeGrund;
  bei: number;
}

export interface SmAbendSpieler {
  spielerId: string;
  name: string;
  verdient: number;
  ausgegeben: number;
  netto: number;
  siege: number;
}

export interface SmAbendHandel {
  spielerId: string;
  name: string;
  betrag: number;
  text: string;
  partie: number;
  runde: number;
}

export interface SmAbendwertung {
  /** Laufende Partie im Raum (1 = erste Partie des Abends). */
  partie: number;
  partien: SmAbendPartie[];
  spieler: SmAbendSpieler[];
  besterHandel: SmAbendHandel | null;
}

export interface SmSpielEnde {
  gewinnerId: string;
  gewinnerName: string;
  grund: SmEndeGrund;
  rangliste: SmRangEintrag[];
  awards: SmAward[];
}

export type SmEreignisArt =
  | "RUNDE_START"
  | "ZIEL_GEWAEHLT"
  | "ZIEL_ANNEHMEN"
  | "ZIEL_ZURUECK"
  | "GEBER_ANNEHMEN"
  | "GEBER_ZAHLT"
  | "REVEAL_START"
  | "REVEAL_ENDE"
  | "AUSSCHIED"
  | "AUKTION_START"
  | "AUKTION_ZUSCHLAG"
  | "AUKTION_LEER"
  | "PLEITE"
  | "RUNDE_ENDE"
  | "SPIEL_ENDE"
  | "NOCHMAL"
  | "TRENNUNG";

export interface SmEreignis {
  nr: number;
  art: SmEreignisArt;
  bei: number;
  text: string;
  spielerId?: string;
}

export interface SmRaum {
  version: 1;
  code: string;
  tvId: string;
  revision: number;
  status: SmStatus;
  settings: SmSettings;
  createdAt: number;
  updatedAt: number;
  ablaufAt: number;
  spieler: SmSpieler[];
  runde: number;
  phase: SmPhase | null;
  phaseEndetAt: number;
  geberId: string | null;
  zielId: string | null;
  /** Geheim bis KOFFER_REVEAL: nur getClientView des Gebers gibt ihn heraus. */
  koffer: SmKoffer | null;
  kofferGewichte: { GOLD: number; NIETE: number; SCHARF: number } | null;
  angebot: SmAngebot | null;
  wetten: SmSeitenwette[];
  wettenErgebnis: SmSeitenwettenErgebnis | null;
  reveal: SmReveal | null;
  umschlagDeck: SmUmschlagId[];
  auktion: SmAuktion | null;
  letzterGeberSitz: number | null;
  spielEnde: SmSpielEnde | null;
  /** Abendwertung: bleibt über „Nochmal“ im selben Raum erhalten. */
  abendPartie: number;
  abendPosten: SmAbendPosten[];
  abendPartien: SmAbendPartie[];
  letzteEreignisse: SmEreignis[];
  naechsteEreignisNr: number;
  trinkPosten: SmTrinkPosten[];
  verarbeiteteAktionen: Record<string, { ok: boolean; fehler: string | null }>;
  aktionsReihenfolge: string[];
}

// ---------------------------------------------------------------------------
// Getrennte Client-Sichten
// ---------------------------------------------------------------------------

export interface SmSpielerOeffentlich {
  id: string;
  name: string;
  sitz: number;
  istGast: boolean;
  verbunden: boolean;
  geld: number;
  leben: number;
  ausgeschieden: boolean;
  /** Nur in der Trink-Edition gefüllt, sonst 0. */
  schluckeGesamt: number;
  rolleInRunde: "GEBER" | "ZIEL" | null;
}

export interface SmAngebotSicht {
  zielEntscheidung: "ANNEHMEN" | "ZURUECKSCHIEBEN" | null;
  preis: number | null;
  geberEntscheidung: "ANNEHMEN" | "ZAHLEN" | null;
  geberFrist: number | null;
}

export interface SmAuktionSicht {
  umschlagId: SmUmschlagId;
  titel: string;
  text: string;
  startAt: number;
  endeAt: number;
  geboteAnzahl: number;
  abgeschlossen: boolean;
  ergebnis: SmAuktionErgebnis | null;
  ergebnisEndeAt: number;
}

export interface SmBasisSicht {
  art: "tv" | "hand";
  code: string;
  revision: number;
  now: number;
  status: SmStatus;
  phase: SmPhase | null;
  phaseEndetAt: number;
  restMs: number;
  runde: number;
  settings: SmSettings;
  regeln: SmRegeln;
  spieler: SmSpielerOeffentlich[];
  geberId: string | null;
  zielId: string | null;
  angebot: SmAngebotSicht | null;
  /** SIDE_BET_WINDOW läuft parallel: hier steht, ob Wetten noch angenommen werden. */
  seitenwettenFenster: boolean;
  wettenAnzahl: number;
  /** Nur nach KOFFER_REVEAL gefüllt. */
  reveal: SmReveal | null;
  auktion: SmAuktionSicht | null;
  /** Erst ab der Entscheidung in ROUND_END bzw. in GAME_OVER gefüllt. */
  spielEnde: SmSpielEnde | null;
  abend: SmAbendwertung;
  ereignisse: SmEreignis[];
}

export interface SmTvSicht extends SmBasisSicht {
  art: "tv";
}

export interface SmMe {
  id: string;
  name: string;
  sitz: number;
  geld: number;
  leben: number;
  ausgeschieden: boolean;
  verbunden: boolean;
  rolle: SmRolle;
  /** Nur der Geber, nur vor KOFFER_REVEAL. Feld fehlt bei allen anderen. */
  kofferGeheim?: SmKoffer;
  kannZielWaehlen: boolean;
  zielOptionen: { id: string; name: string; leben: number; geld: number }[];
  kannZielEntscheiden: boolean;
  kannGeberEntscheiden: boolean;
  preisMin: number;
  preisMax: number;
  preisStufe: number;
  kannWetten: boolean;
  meinTipp: SmTipp | null;
  meinEinsatz: number | null;
  einsaetze: readonly number[];
  kannBieten: boolean;
  meinGebot: number | null;
  gebotMin: number;
  gebotMax: number;
  gebotStufe: number;
  schlucke: { gesamt: number; runde: number; cap: number };
  flags: {
    doppelschaden: boolean;
    doppelgold: boolean;
    panzer: boolean;
    erlass: boolean;
    konter: boolean;
  };
  platz: number | null;
  istGewinner: boolean;
  awards: SmAward[];
}

export interface SmHandSicht extends SmBasisSicht {
  art: "hand";
  me: SmMe;
}

export type SmSicht = SmTvSicht | SmHandSicht;

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

export type SmHandAktion =
  | { type: "WAEHLE_ZIEL"; zielId: string; actionId?: string }
  | { type: "ZIEL_ANNEHMEN"; actionId?: string }
  | { type: "ZIEL_ZURUECKSCHIEBEN"; preis: number; actionId?: string }
  | { type: "GEBER_ANNEHMEN"; actionId?: string }
  | { type: "GEBER_ZAHLEN"; actionId?: string }
  | { type: "SEITENWETTE"; tipp: SmTipp; einsatz: number; actionId?: string }
  | { type: "GEBOT"; betrag: number; actionId?: string }
  | { type: "PING"; actionId?: string };

export type SmTvAktion =
  | { type: "SET_SETTINGS"; laenge: SmLaenge; edition: SmEdition; actionId?: string }
  | { type: "START"; actionId?: string }
  | { type: "NOCHMAL"; actionId?: string };

export type SmAktion = SmHandAktion | SmTvAktion;

export type SmAkteur =
  | { art: "tv"; tvId: string }
  | { art: "hand"; spielerId: string };

export interface SmAktionsErgebnis {
  ok: boolean;
  code: number;
  fehler: string | null;
  raum: SmRaum;
  sicht?: SmSicht;
}
