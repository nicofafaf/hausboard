/**
 * KOPFGELD – reine Typen und Zahlen. Keine Server-Importe, damit TV, Handy,
 * Engine und Tests dieselben Regeln teilen.
 */

export const KOPFGELD_STANDARD_FIELDS = 36;
export const KOPFGELD_BLITZ_FIELDS = 20;
export const KOPFGELD_MIN_PLAYERS = 2;
export const KOPFGELD_MAX_PLAYERS = 6;
export const KOPFGELD_HAND_MAX = 2;
export const KOPFGELD_BOUNTY_BASE = 2;
export const KOPFGELD_BOUNTY_MAX = 4;
export const KOPFGELD_SHIELD_ROUNDS = 3;
export const KOPFGELD_MAX_LOSS_PER_TURN = 4;
export const KOPFGELD_INTERVENTION_MS = 4000;
export const KOPFGELD_COUNTER_MS = 3000;
export const KOPFGELD_STEP_MS = 360;
export const KOPFGELD_SUMMARY_MS = 2500;
export const KOPFGELD_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
export const KOPFGELD_FINALE_MS = 7000;
export const KOPFGELD_ROLL_PROMPT_MS = 15000;
export const KOPFGELD_CHOICE_MS = 10000;
/** Ruhige TV-Ansage zu Kopfgeld gesetzt oder erledigt. */
export const KOPFGELD_ANSAGE_MS = 8000;

export type KopfgeldLength = "standard" | "blitz";
export type KopfgeldEdition = "standard" | "trink";
export type KopfgeldStatus = "LOBBY" | "RUNNING" | "FINAL";

/** Die sieben Zustände der Server-Maschine. */
export type KopfgeldPhase =
  | "TURN_START"
  | "INTERVENTION_WINDOW"
  | "ROLL_AND_MOVE"
  | "FIELD_RESOLVE"
  | "MINIGAME_ACTIVE"
  | "ROUND_SUMMARY"
  | "FINAL_REVEAL";

export type FeldTyp =
  | "START"
  | "TRESOR"
  | "ARENA"
  | "BANK"
  | "VERRAT"
  | "SYNDIKAT"
  | "GLUECK_PECH"
  | "ZIEL";

export type SabotageKarte =
  | "SPIEGEL"
  | "ZOLL"
  | "FESSEL"
  | "SCHILD"
  | "TAUSCH"
  | "BLINDER_WURF"
  | "DOPPELDRUCK"
  | "ZIELWECHSEL";

export const OFFENSIVE_KARTEN: readonly SabotageKarte[] = [
  "ZOLL",
  "FESSEL",
  "TAUSCH",
  "BLINDER_WURF",
  "DOPPELDRUCK",
  "ZIELWECHSEL",
];

export const KONTER_KARTEN: readonly SabotageKarte[] = ["SCHILD", "SPIEGEL"];

export type MissionId =
  | "JAEGER"
  | "ZOCKER"
  | "SCHATTEN"
  | "UEBERLEBENDER"
  | "DUELLANT"
  | "SYNDIKAT_CHEF";

export type DuellId =
  | "LICHTSCHLAG"
  | "TRESOR_ZAHL"
  | "HERZSCHLAG_STOPP"
  | "HOHE_KANTE"
  | "KATEGORIE_BLITZ";

export type BankRisiko = "SICHER" | "HOCH" | "ALL_IN";
export type FinaleDurch = FeldTyp | "BONUSWURF" | "SABOTAGE" | "DUELL";

export interface KopfgeldSettings {
  length: KopfgeldLength;
  edition: KopfgeldEdition;
}

export interface KopfgeldSpielerEintrag {
  id: string;
  name: string;
  istGast: boolean;
}

export interface MissionFortschritt {
  arenaSiege: number;
  bankErfolge: number;
  sabotageGesetzt: number;
  sabotageTreffer: number;
  duelle: number;
  syndikatAusgeloest: number;
  trefferUeberlebt: number;
  kopfgeldGetragen: boolean;
  kopfgeldAusgezahlt: number;
}

export interface Spieler {
  id: string;
  name: string;
  sitz: number;
  istGast: boolean;
  feld: number;
  chips: number;
  schlucke: number;
  hand: SabotageKarte[];
  missionId: MissionId;
  missionFortschritt: MissionFortschritt;
  fessel: 0 | 1 | 2;
  blind: boolean;
  naechsterBankBonus: boolean;
  letzteAktionAm: number;
  verbunden: boolean;
}

export interface KopfgeldStand {
  traegerId: string | null;
  ueberlebteRunden: 0 | 1 | 2 | 3;
  schild: boolean;
}

export interface KartenAngebot {
  angebotId: number;
  quelleId: string;
  zielId: string;
  karte: SabotageKarte;
  restMs: number;
}

export interface KonterStand {
  angebot: KartenAngebot;
  endetAt: number;
}

export interface WurfStand {
  wert: 1 | 2 | 3 | 4 | 5 | 6;
  effektiv: 1 | 2 | 3 | 4 | 5 | 6;
  von: number;
  ziel: number;
  schritte: number;
  blind: boolean;
  gestartetAt: number;
  ankunftAt: number;
}

export interface BonusLauf {
  von: number;
  ziel: number;
  schritte: number;
  gestartetAt: number;
  ankunftAt: number;
  angekommen: boolean;
}

export interface FeldAufloesung {
  feldIndex: number;
  typ: FeldTyp;
  schritt: "EFFEKT" | "ARENA_WAHL" | "BANK_WAHL" | "EREIGNIS" | "FERTIG";
  endetAt: number;
  bankRisiko?: BankRisiko;
  bankErgebnis?: "GEWINN" | "VERLUST" | "KEIN_EINSATZ";
  eventId?: string;
  arenaZielId?: string | null;
  bonus?: BonusLauf;
}

export interface FensterStand {
  offen: boolean;
  endetAt: number;
  restMs: number;
  angebote: number;
  gespielte: Record<string, number>;
  konter: KonterStand | null;
}

export interface ZugStand {
  spielerId: string;
  startAt: number;
  fenster: FensterStand;
  wurf: WurfStand | null;
  aufloesung: FeldAufloesung | null;
}

export interface DuellEingabe {
  art: "TAP" | "ZAHL" | "STOP" | "WUERFEL" | "WORT";
  wert?: number;
  text?: string;
  maske?: [boolean, boolean, boolean];
  nonce: string;
  empfangenAt: number;
  folge: number;
}

export interface DuellErgebnis {
  siegerId: string | null;
  grund: "SIEGER" | "FEHLSTART" | "ZEIT" | "GLEICHSTAND";
  offenbarung?: {
    siegerWort?: string;
    wuerfel?: Record<string, [number, number, number]>;
    abstand?: Record<string, number>;
    zielWert?: number;
    zielMs?: number;
  };
}

export interface DuellStand {
  id: DuellId;
  angreiferId: string;
  verteidigerId: string;
  startAt: number;
  inputStartAt: number;
  goAt: number | null;
  lichtAn: boolean;
  eingabeEndetAt: number;
  ergebnisAb: number;
  phase: "INTRO" | "EINGABE" | "ERGEBNIS";
  frageId?: string;
  frage?: string;
  buchstabe?: string;
  zielMs?: number;
  zielWert?: number;
  wuerfel: Record<string, [number, number, number]>;
  wuerfelFest: Record<string, boolean>;
  privateEingaben: Record<string, DuellEingabe>;
  versuche: Record<string, number>;
  ergebnis?: DuellErgebnis;
}

export interface FinaleZeile {
  spielerId: string;
  feldBeimAusloesen: number;
  missionId: MissionId;
  missionErfuellt: boolean;
  bonus: 0 | 4;
  endstand: number;
  platz: number;
  chips: number;
  schlucke: number;
  finaleSchlucke: number;
}

export interface FinaleStand {
  ausloeserId: string;
  ausgeloestDurch: FinaleDurch;
  beginntAt: number;
  zeilen: FinaleZeile[];
  podium: string[];
  mvp: {
    kopfgeldjaegerId: string;
    saboteurId: string;
    glueckskindId: string;
  };
}

export interface Ereignis {
  folge: number;
  art: string;
  bei: number;
  spielerId?: string;
  zielId?: string;
  feldIndex?: number;
  wert?: number | string;
  text?: string;
}

export interface KopfgeldRaum {
  version: 1;
  code: string;
  tvId: string;
  revision: number;
  status: KopfgeldStatus;
  settings: KopfgeldSettings;
  createdAt: number;
  updatedAt: number;
  ablaufAt: number;
  felder: FeldTyp[];
  spieler: Spieler[];
  aktiverIndex: number;
  runde: number;
  phase: KopfgeldPhase | null;
  phaseEndetAt: number;
  zug: ZugStand | null;
  kopfgeld: KopfgeldStand;
  sabotageSperreRunde: number | null;
  duell: DuellStand | null;
  finale: FinaleStand | null;
  finaleAusloeserId: string | null;
  finaleDurch: FinaleDurch | null;
  schadenDieserZug: Record<string, number>;
  naechsteAngebotNr: number;
  naechsteFolge: number;
  letzteEreignisse: Ereignis[];
  verarbeiteteAktionen: Record<string, { ok: boolean; code: number; fehler: string | null }>;
}

// ---------------------------------------------------------------------------
// Getrennte Client-Sichten
// ---------------------------------------------------------------------------

export interface KopfgeldSpielerOeffentlich {
  id: string;
  name: string;
  sitz: number;
  istGast: boolean;
  verbunden: boolean;
  feld: number;
  chips: number;
  schlucke: number;
  fessel: 0 | 1 | 2;
  blind: boolean;
  missionId?: MissionId;
  missionErfuellt?: boolean;
}

export interface KartenOption {
  karte: SabotageKarte;
  ziele: string[];
}

export interface HandOptionen {
  roll: boolean;
  karten: KartenOption[];
  konter: SabotageKarte[];
  arenaZiele: string[];
  bankRisiken: BankRisiko[];
  duellEingabe: boolean;
  nochmalMoeglich: boolean;
}

export interface DuellSicht {
  id: DuellId;
  angreiferId: string;
  verteidigerId: string;
  phase: "INTRO" | "WARTEN" | "EINGABE" | "ERGEBNIS";
  startAt: number;
  inputStartAt: number;
  goAt: number | null;
  lichtAn: boolean;
  eingabeEndetAt: number;
  ergebnisAb: number;
  frage: string | null;
  buchstabe: string | null;
  zielWert: number | null;
  zielMs: number | null;
  abgegeben: Record<string, boolean>;
  ergebnis: DuellErgebnis | null;
  wuerfel: Record<string, [number, number, number]> | null;
  eigeneWuerfel: [number, number, number] | null;
  eigeneEingabe: DuellEingabe | null;
  versuche: number;
}

export interface FinaleSicht {
  ausloeserId: string;
  ausgeloestDurch: FinaleDurch;
  beginntAt: number;
  zeilen: FinaleZeile[];
  podium: string[];
  mvp: FinaleStand["mvp"];
}

export interface KopfgeldBasisSicht {
  art: "tv" | "hand";
  code: string;
  revision: number;
  now: number;
  status: KopfgeldStatus;
  phase: KopfgeldPhase | null;
  phaseEndetAt: number;
  settings: KopfgeldSettings;
  felder: FeldTyp[];
  spieler: KopfgeldSpielerOeffentlich[];
  aktiverId: string | null;
  runde: number;
  zug: {
    spielerId: string;
    startAt: number;
    fenster: { offen: boolean; endetAt: number; angebote: number; konter: { quelleId: string; zielId: string; karte: SabotageKarte; endetAt: number } | null };
    wurf: WurfStand | null;
    aufloesung: FeldAufloesung | null;
  } | null;
  kopfgeld: { traegerId: string | null; wert: number; ueberlebteRunden: number; schild: boolean };
  sabotageSperreRunde: number | null;
  duell: DuellSicht | null;
  finale: FinaleSicht | null;
  ereignisse: Ereignis[];
}

export interface KopfgeldTvSicht extends KopfgeldBasisSicht {
  art: "tv";
}

export interface KopfgeldHandSicht extends KopfgeldBasisSicht {
  art: "hand";
  me: {
    id: string;
    name: string;
    hand: SabotageKarte[];
    missionId: MissionId;
    missionFortschritt: MissionFortschritt;
    fessel: 0 | 1 | 2;
    blind: boolean;
    naechsterBankBonus: boolean;
  };
  optionen: HandOptionen;
}

export type KopfgeldSicht = KopfgeldTvSicht | KopfgeldHandSicht;

export type KopfgeldAktion =
  | { type: "SET_SETTINGS"; length: KopfgeldLength; edition: KopfgeldEdition; actionId?: string }
  | { type: "START"; actionId?: string }
  | { type: "RESTART"; actionId?: string }
  | { type: "ROLL"; actionId?: string }
  | { type: "PLAY_CARD"; karte: SabotageKarte; zielId: string; actionId?: string }
  | { type: "COUNTER"; karte: SabotageKarte; actionId?: string }
  | { type: "DECLINE_COUNTER"; actionId?: string }
  | { type: "ARENA_TARGET"; zielId: string; actionId?: string }
  | { type: "BANK"; risiko: BankRisiko; actionId?: string }
  | {
      type: "DUEL_INPUT";
      art: "TAP" | "ZAHL" | "STOP" | "WUERFEL" | "WORT";
      wert?: number;
      text?: string;
      maske?: [boolean, boolean, boolean];
      nonce: string;
      actionId?: string;
    };

export type KopfgeldAkteur =
  | { art: "tv"; tvId: string }
  | { art: "hand"; spielerId: string };

export interface AktionsErgebnis {
  ok: boolean;
  code: number;
  fehler: string | null;
  raum: KopfgeldRaum;
  sicht?: KopfgeldSicht;
}
