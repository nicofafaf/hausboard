/**
 * Bewegung auf dem Activity-Spielbrett – rein aus Serverzeit gerechnet.
 * Der Server würfelt und legt `startedAt`/`endsAt` fest; TV und Handy lesen
 * daraus nur den aktuellen Feldschritt. So springt nichts und kein Schritt
 * wird übersprungen, auch wenn ein Bild oder eine Nachricht später kommt.
 */
import { ACTIVITY_BRETT_FELDER, ACTIVITY_BRETT_ZIEL_INDEX } from "./brett";

/** Dauer eines Feldes in Millisekunden; der Server plant die Zeitpunkte. */
export const ACTIVITY_MOVE_STEP_MS = 360;

/** Kurze Ruhe auf dem Zielfeld, bevor die nächste Person dran ist. */
export const ACTIVITY_FIELD_HOLD_MS = 2_200;

export interface ActivityMove {
  playerId: string;
  /** 0-basierter Startindex (0–31). */
  from: number;
  /** 0-basierter Zielindex (0–31). */
  to: number;
  die: number;
  startedAt: number;
  endsAt: number;
}

/** Wie viele Felder die Figur bis zu ihrem Ziel läuft (am Ziel gedeckelt). */
export function activityMoveDistanz(move: ActivityMove): number {
  const ziel = Math.min(move.to, ACTIVITY_BRETT_ZIEL_INDEX);
  return Math.max(0, ziel - Math.max(0, move.from));
}

/** Wie viele Feldschritte der Figur nach Serverzeit schon gelaufen sind. */
export function activityMoveSchritte(move: ActivityMove, now: number): number {
  if (!Number.isFinite(now)) return 0;
  const distanz = activityMoveDistanz(move);
  if (now >= move.endsAt) return distanz;
  const elapsed = Math.max(0, now - move.startedAt);
  return Math.min(distanz, Math.max(0, Math.floor(elapsed / ACTIVITY_MOVE_STEP_MS)));
}

/**
 * Aktueller Feldindex der laufenden Figur nach Serverzeit.
 * Genau ein Schritt alle 360 ms, am Ende exakt das Ziel; nie über das Ziel
 * hinaus und nie zurück auf Start.
 */
export function activityMoveFeld(move: ActivityMove, now: number): number {
  const schritte = activityMoveSchritte(move, now);
  const from = Math.max(0, Math.min(ACTIVITY_BRETT_FELDER - 1, move.from));
  const to = Math.max(from, Math.min(ACTIVITY_BRETT_ZIEL_INDEX, move.to));
  return Math.min(to, from + schritte);
}

/** Prüft, ob ein Feldindex auf dem Rundweg liegt (0–31). */
export function istBrettFeld(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < ACTIVITY_BRETT_FELDER;
}


/** Choreografie der Figuren nach einer Karte (Millisekunden). */
export const ACTIVITY_CHOR_HITSTOP_MS = 250;
export const ACTIVITY_CHOR_ANTIZIPATION_MS = 180;
export const ACTIVITY_CHOR_WALK_START_MS = ACTIVITY_CHOR_HITSTOP_MS + ACTIVITY_CHOR_ANTIZIPATION_MS;
export const ACTIVITY_CHOR_STEP_1_4_MS = 340;
export const ACTIVITY_CHOR_STEP_5_6_MS = 280;
export const ACTIVITY_CHOR_LANDUNG_MS = 240;
export const ACTIVITY_CHOR_VERSTOSS_MS = 600;
export const ACTIVITY_CHOR_AUFLOESUNG_MS = 2_400;
export const ACTIVITY_CHOR_AUFLOESUNG_REDUZIERT_MS = 1_200;

export function activityChorSchrittMs(schritte: number): number {
  return Math.max(0, Math.trunc(schritte)) >= 5
    ? ACTIVITY_CHOR_STEP_5_6_MS
    : ACTIVITY_CHOR_STEP_1_4_MS;
}

/** Reine Bewegungsdauer: 250 + 180 + Felder * (340|280) + 240 ms. */
export function activityChorDauer(schritte: number): number {
  const n = Math.max(0, Math.trunc(schritte));
  return (
    ACTIVITY_CHOR_WALK_START_MS +
    n * activityChorSchrittMs(n) +
    ACTIVITY_CHOR_LANDUNG_MS
  );
}

/** 6 Felder: 250 + 180 + 6*280 + 240 = 2350 ms Lauf, 1680 ms reine Wegstrecke. */
export function activityChorWegMs(schritte: number): number {
  const n = Math.max(0, Math.trunc(schritte));
  return n * activityChorSchrittMs(n);
}

export type ActivityChorPhase =
  | "hitstop"
  | "antizipation"
  | "laufen"
  | "ziel"
  | "pose"
  | "verstoss";

export function activityChorPhase(
  elapsed: number,
  schritte: number,
  optionen: { art?: "ok" | "verstoss"; reduziert?: boolean } = {},
): ActivityChorPhase {
  const art = optionen.art ?? "ok";
  if (optionen.reduziert) return art === "verstoss" ? "verstoss" : "pose";
  if (art === "verstoss") return "verstoss";
  const n = Math.max(0, Math.trunc(schritte));
  const e = Math.max(0, elapsed);
  if (e < ACTIVITY_CHOR_HITSTOP_MS) return "hitstop";
  if (e < ACTIVITY_CHOR_WALK_START_MS) return "antizipation";
  const weg = activityChorWegMs(n);
  if (e < ACTIVITY_CHOR_WALK_START_MS + weg) return "laufen";
  if (e < ACTIVITY_CHOR_WALK_START_MS + weg + ACTIVITY_CHOR_LANDUNG_MS) return "ziel";
  return "pose";
}

/** Feldindex der Figur während der Choreografie. */
export function activityChorFeld(
  elapsed: number,
  von: number,
  ziel: number,
  schritte: number,
  optionen: { art?: "ok" | "verstoss"; reduziert?: boolean } = {},
): number {
  if ((optionen.art ?? "ok") === "verstoss") return von;
  if (optionen.reduziert) return ziel;
  const n = Math.max(0, Math.min(Math.max(0, ziel - von), Math.trunc(schritte)));
  const e = Math.max(ACTIVITY_CHOR_WALK_START_MS, elapsed);
  const gelaufen = Math.min(n, Math.floor((e - ACTIVITY_CHOR_WALK_START_MS) / activityChorSchrittMs(n)));
  return Math.min(ziel, von + Math.max(0, gelaufen));
}
