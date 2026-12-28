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
