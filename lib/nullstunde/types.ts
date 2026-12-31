/**
 * NULLSTUNDE – reine Typen, Zahlen und Zeitwerte. Keine Server-Importe, damit
 * TV, Handy, Engine und Tests dieselben Regeln teilen.
 */

export const NULLSTUNDE_MIN_PLAYERS = 3;
export const NULLSTUNDE_MAX_PLAYERS = 8;

/** Dossier-Austeilung am Anfang: 10 Sekunden. */
export const NULLSTUNDE_DOSSIER_MS = 10_000;
/** Zugriffsfenster nach „Eingabe übernehmen“: 10 Sekunden für eine Ziffer. */
export const NULLSTUNDE_ZUGRIFF_MS = 10_000;
/** Geheime Lockdown-Abstimmung: 30 Sekunden, der Tresor-Timer friert ein. */
export const NULLSTUNDE_LOCKDOWN_VOTE_MS = 30_000;
/** Belohnung je richtiger Ziffer. */
export const NULLSTUNDE_RICHTIG_BONUS_MS = 15_000;
/** Lockdowns je Spieler und Runde. */
export const NULLSTUNDE_LOCKDOWNS_PRO_SPIELER = 1;
/** Trink-Obergrenze je Spieler und Runde (Schlucke). */
export const NULLSTUNDE_TRINK_CAP_PER_ROUND = 10;
/** Ohne Lebenszeichen gilt eine Person nach dieser Zeit als getrennt. */
export const NULLSTUNDE_VERBINDUNG_MS = 30_000;
/** Raum bleibt höchstens zwei Stunden ohne Lebenszeichen im Speicher. */
export const NULLSTUNDE_ROOM_TTL_MS = 2 * 60 * 60 * 1000;
/** Obergrenze gespeicherter Aktions-Quittungen je Raum. */
export const NULLSTUNDE_AKTIONEN_MAX = 200;
/** Obergrenze der Ereignisliste je Raum. */
export const NULLSTUNDE_EREIGNISSE_MAX = 24;

export const NULLSTUNDE_SCHLUCK = {
  falscheZiffer: 2,
  entlarvterSaboteur: 4,
  saboteurSieg: 3,
  gesperrterUnschuldiger: 2,
} as const;

export type NullstundeSchwierigkeit = "STANDARD" | "ESKALATION";
export type NullstundeEdition = "STANDARD" | "TRINK";
export type NullstundeStatus = "LOBBY" | "RUNNING" | "ENDE";

/** Die vier Zustände der Server-Maschine. */
export type NullstundePhase =
  | "DOSSIER_DEAL"
  | "TRESOR_ACTIVE"
  | "LOCKDOWN_VOTE"
  | "PROTOKOLL_REVEAL";

export type NullstundeRolle = "LOYALIST" | "SABOTEUR";

export interface NullstundeSettings {
  schwierigkeit: NullstundeSchwierigkeit;
  edition: NullstundeEdition;
  /** Ruhige Tarn-Ansage vor der Runde (Standard an). */
  tarnHinweis: boolean;
}

/** Ruhiger Tarn-Hinweis: erklärt die Tarnung, ohne zu verraten wer. */
export const NULLSTUNDE_TARN_TEXT = "Jemand trägt eine Tarnung. Wer es ist, bleibt bis zum Protokoll offen.";

export interface NullstundeRegeln {
  schwierigkeit: NullstundeSchwierigkeit;
  zylinder: number;
  dauerMs: number;
  sicherungen: number;
  lockdownsProSpieler: number;
  reihenfolgePflicht: boolean;
}

export const NULLSTUNDE_REGELN: Record<NullstundeSchwierigkeit, NullstundeRegeln> = {
  STANDARD: {
    schwierigkeit: "STANDARD",
    zylinder: 4,
    dauerMs: 150_000,
    sicherungen: 3,
    lockdownsProSpieler: 1,
    reihenfolgePflicht: false,
  },
  ESKALATION: {
    schwierigkeit: "ESKALATION",
    zylinder: 5,
    dauerMs: 120_000,
    sicherungen: 2,
    lockdownsProSpieler: 1,
    reihenfolgePflicht: true,
  },
};

/** Wie viele Saboteure spielen mit? 3–5 → 1, 6–8 → 2. */
export function saboteurAnzahl(spielerzahl: number): number {
  return spielerzahl >= 6 ? 2 : 1;
}

// ---------------------------------------------------------------------------
// Hinweise
// ---------------------------------------------------------------------------

export type HinweisTyp =
  | "EXAKT"
  | "PARITAET"
  | "VERGLEICH"
  | "SUMME"
  | "DIFFERENZ"
  | "AUSSCHLUSS"
  | "REIHENFOLGE";

/**
 * Reine Regel eines Hinweises. Stellen sind 0-basiert (Zylinder 1 = Index 0).
 * Der Solver und die Textausgabe lesen dieselbe Regel.
 */
export type HinweisRegel =
  | { art: "EXAKT"; pos: number; wert: number }
  | { art: "PARITAET"; pos: number; gerade: boolean }
  | { art: "VERGLEICH"; a: number; b: number; groesser: boolean }
  | { art: "SUMME"; positionen: number[]; summe: number }
  | { art: "DIFFERENZ"; a: number; b: number; diff: number }
  | { art: "AUSSCHLUSS"; pos: number; werte: number[] }
  | { art: "REIHENFOLGE"; ketten: number[]; aufsteigend: boolean };

export interface Hinweis {
  id: number;
  typ: HinweisTyp;
  regel: HinweisRegel;
  /** Ruhiger Text für das Protokoll. */
  text: string;
  /** Kurzer Text für das Handy (höchstens 44 Zeichen). */
  textKurz: string;
}

// ---------------------------------------------------------------------------
// Saboteur-Aufträge
// ---------------------------------------------------------------------------

export type AuftragId =
  | "BRANDSTIFTER"
  | "FALSCHE_HAND"
  | "ZWEITE_HAND"
  | "STILLE_HAND"
  | "ZAUNPFOSTEN"
  | "KALTES_BLUT"
  | "UNENTDECKT"
  | "UHRENTOD"
  | "KNALL"
  | "SCHWEIGEND"
  | "ZWEIFEL"
  | "LETZTE_HAND"
  | "RENNEN"
  | "SABOTEUR_SIEG";

export interface Auftrag {
  id: AuftragId;
  text: string;
  textKurz: string;
}

// ---------------------------------------------------------------------------
// Runde: Buchführung
// ---------------------------------------------------------------------------

export interface NullstundeSpieler {
  id: string;
  name: string;
  sitz: number;
  istGast: boolean;
  verbunden: boolean;
  letzteAktionAm: number;
  rolle: NullstundeRolle;
  hinweise: Hinweis[];
  auftragId: AuftragId | null;
  auftragErfuellt: boolean | null;
  /** Durch Lockdown-Mehrheit für diese Runde ohne Eingaberecht. */
  gesperrt: boolean;
  /** Verbleibende Lockdowns in dieser Runde. */
  lockdownsUebrig: number;
  /** Über alle Runden dieser Sitzung (Trink-Edition). */
  schluckeGesamt: number;
  /** In dieser Runde tatsächlich gebuchte Schlucke. */
  schluckeRunde: number;
}

export interface NullstundeEingabe {
  nr: number;
  spielerId: string;
  name: string;
  bei: number;
  /** Stelle (0-basiert), auf die sich die Eingabe bezog. */
  zylinder: number;
  ziffer: number;
  richtig: boolean;
  sicherungenDanach: number;
  /** Für das Protokoll: Restzeit nach der Eingabe. */
  restMsDanach: number;
}

export interface NullstundeStimme {
  waehlerId: string;
  zielId: string;
  bei: number;
}

export type NullstundeLockdownErgebnis =
  | { art: "ENTLARVT"; zielId: string; ja: number }
  | { art: "GESPERRT"; zielId: string; ja: number }
  | { art: "GLEICHSTAND"; ja: number }
  | { art: "KEINE_MEHRHEIT"; ja: number };

export interface NullstundeLockdown {
  ausgeloestVon: string;
  beginntAt: number;
  endetAt: number;
  stimmen: NullstundeStimme[];
  ergebnis: NullstundeLockdownErgebnis | null;
}

export interface NullstundeLockdownProtokoll {
  ausgeloestVon: string;
  ausgeloestVonName: string;
  beginntAt: number;
  endeAt: number;
  stimmen: { waehlerId: string; waehlerName: string; zielId: string; zielName: string }[];
  ergebnis: NullstundeLockdownErgebnis;
}

export type TrinkGrund =
  | "FALSCHE_ZIFFER"
  | "ENTLARVTER_SABOTEUR"
  | "SABOTEUR_SIEG"
  | "FALSCH_GESTIMMT";

export interface TrinkPosten {
  spielerId: string;
  grund: TrinkGrund;
  menge: number;
  /** Menanteil, der wegen der Rundengrenze nicht gebucht wurde. */
  gedeckelt: number;
  bei: number;
  text: string;
}

export type RundenAusgang = "LOYALISTEN_SIEG" | "SABOTEUR_SIEG";
export type RundenGrund =
  | "TRESOR_OFFEN"
  | "SABOTEUR_ENTLARVT"
  | "TRESOR_EXPLODIERT"
  | "ZEIT_ABGELAUFEN";

export interface ProtokollRolle {
  spielerId: string;
  name: string;
  rolle: NullstundeRolle;
  auftragId: AuftragId | null;
  auftragText: string | null;
  auftragErfuellt: boolean | null;
  hinweise: string[];
  schluckeRunde: number;
  schluckeGesamt: number;
}

export interface ProtokollTrink {
  spielerId: string;
  name: string;
  posten: { grund: TrinkGrund; menge: number; gedeckelt: number; text: string }[];
  summe: number;
  gesamt: number;
}

export interface NullstundeProtokoll {
  code: number[];
  ausgang: RundenAusgang;
  grund: RundenGrund;
  rollen: ProtokollRolle[];
  eingaben: NullstundeEingabe[];
  lockdowns: NullstundeLockdownProtokoll[];
  trink: ProtokollTrink[];
  gesperrt: string[];
  bonusMs: number;
  dauerMs: number;
  beendetAt: number;
}

export interface NullstundeEreignis {
  nr: number;
  art:
    | "DOSSIER"
    | "START"
    | "ZUGRIFF"
    | "ZUGRIFF_ABGELAUFEN"
    | "RICHTIG"
    | "FALSCH"
    | "LOCKDOWN_START"
    | "LOCKDOWN_ENTLARVT"
    | "LOCKDOWN_GESPERRT"
    | "LOCKDOWN_GLEICHSTAND"
    | "LOCKDOWN_OHNE_MEHRHEIT"
    | "SIEG"
    | "NIEDERLAGE"
    | "NOCHMAL"
    | "HINWEIS_WEITER"
    | "TRENNUNG";
  bei: number;
  text: string;
  spielerId?: string;
  zylinder?: number;
}

// ---------------------------------------------------------------------------
// Raum
// ---------------------------------------------------------------------------

export interface NullstundeRaum {
  version: 1;
  code: string;
  tvId: string;
  revision: number;
  status: NullstundeStatus;
  settings: NullstundeSettings;
  createdAt: number;
  updatedAt: number;
  ablaufAt: number;
  spieler: NullstundeSpieler[];
  runde: number;
  phase: NullstundePhase | null;
  /** Ende der aktuellen Phase: Dossier, Tresor-Frist oder Abstimmungsfrist. */
  phaseEndetAt: number;
  /** Beginn der Tresor-Phase (nach dem Dossier). */
  tresorStartAt: number;
  /** Absolute Frist des Tresor-Timers (wächst mit +15 s je richtiger Ziffer). */
  deadlineAt: number;
  /** Restzeit, die im Lockdown eingefroren wurde. */
  eingefrorenRestMs: number;
  geheim: number[] | null;
  zylinderAnzahl: number;
  zylinderAufgedeckt: number;
  aufgedeckt: (number | null)[];
  sicherungen: number;
  sicherungenMax: number;
  zugriff: { spielerId: string; bis: number } | null;
  eingaben: NullstundeEingabe[];
  naechsteEingabeNr: number;
  lockdown: NullstundeLockdown | null;
  lockdowns: NullstundeLockdownProtokoll[];
  trinkPosten: TrinkPosten[];
  bonusMs: number;
  hinweisWeitergaben: { vonId: string; anId: string; bei: number }[];
  letzteEreignisse: NullstundeEreignis[];
  naechsteEreignisNr: number;
  protokoll: NullstundeProtokoll | null;
  verarbeiteteAktionen: Record<string, { ok: boolean; fehler: string | null }>;
  aktionsReihenfolge: string[];
}

// ---------------------------------------------------------------------------
// Getrennte Client-Sichten
// ---------------------------------------------------------------------------

export interface NullstundeSpielerOeffentlich {
  id: string;
  name: string;
  sitz: number;
  istGast: boolean;
  verbunden: boolean;
  gesperrt: boolean;
  /** Nur in der Trink-Edition gefüllt, sonst 0. */
  schluckeGesamt: number;
}

export type NullstundeWirkung =
  | { art: "RICHTIG"; nr: number; bei: number; zylinder: number; spielerId: string }
  | { art: "FALSCH"; nr: number; bei: number; zylinder: number; spielerId: string }
  | { art: "ZUGRIFF_ABGELAUFEN"; nr: number; bei: number }
  | { art: "LOCKDOWN_START"; nr: number; bei: number }
  | { art: "LOCKDOWN_ENDE"; nr: number; bei: number }
  | null;

export interface NullstundeLockdownSicht {
  aktiv: boolean;
  ausgeloestVon: string | null;
  ausgeloestVonName: string | null;
  beginntAt: number | null;
  endetAt: number | null;
  stimmenAbgegeben: number;
  stimmenNoetig: number;
  waehlerIds: string[];
  ergebnis: NullstundeLockdownErgebnis | null;
}

export interface NullstundeBasisSicht {
  art: "tv" | "hand";
  code: string;
  revision: number;
  now: number;
  status: NullstundeStatus;
  phase: NullstundePhase | null;
  phaseEndetAt: number;
  settings: NullstundeSettings;
  regeln: NullstundeRegeln;
  runde: number;
  spieler: NullstundeSpielerOeffentlich[];
  sicherungen: number;
  sicherungenMax: number;
  zylinderAnzahl: number;
  zylinderAufgedeckt: number;
  aufgedeckt: (number | null)[];
  zugriff: { spielerId: string; name: string; bis: number; restMs: number } | null;
  restMs: number;
  deadlineAt: number | null;
  pausiert: boolean;
  eingefrorenRestMs: number;
  lockdown: NullstundeLockdownSicht | null;
  wirkung: NullstundeWirkung;
  ereignisse: NullstundeEreignis[];
  protokoll: NullstundeProtokoll | null;
}

export interface NullstundeTvSicht extends NullstundeBasisSicht {
  art: "tv";
}

export interface NullstundeMe {
  id: string;
  name: string;
  rolle: NullstundeRolle;
  hinweise: Hinweis[];
  auftrag: Auftrag | null;
  gesperrt: boolean;
  lockdownsUebrig: number;
  hatZugriff: boolean;
  zugriffEndetAt: number | null;
  kannZugriffUebernehmen: boolean;
  kannEingeben: boolean;
  kannLockdownAusloesen: boolean;
  aktuelleStelle: number;
  hatAbgestimmt: boolean;
  kannAbstimmen: boolean;
  schluckeGesamt: number;
  schluckeRunde: number;
  verbunden: boolean;
}

export interface NullstundeHandSicht extends NullstundeBasisSicht {
  art: "hand";
  me: NullstundeMe;
}

export type NullstundeSicht = NullstundeTvSicht | NullstundeHandSicht;

// ---------------------------------------------------------------------------
// Aktionen
// ---------------------------------------------------------------------------

export type NullstundeHandAktion =
  | { type: "CLAIM_INPUT"; actionId?: string }
  | { type: "ENTER_DIGIT"; ziffer: number; actionId?: string }
  | { type: "TRIGGER_LOCKDOWN"; actionId?: string }
  | { type: "VOTE"; zielId: string; actionId?: string }
  | { type: "PING"; actionId?: string };

export type NullstundeTvAktion =
  | {
      type: "SET_SETTINGS";
      schwierigkeit: NullstundeSchwierigkeit;
      edition: NullstundeEdition;
      tarnHinweis?: boolean;
      actionId?: string;
    }
  | { type: "START"; actionId?: string }
  | { type: "NOCHMAL"; actionId?: string };

export type NullstundeAktion = NullstundeHandAktion | NullstundeTvAktion;

export type NullstundeAkteur =
  | { art: "tv"; tvId: string }
  | { art: "hand"; spielerId: string };

export interface NullstundeAktionsErgebnis {
  ok: boolean;
  code: number;
  fehler: string | null;
  raum: NullstundeRaum;
  sicht?: NullstundeSicht;
}
