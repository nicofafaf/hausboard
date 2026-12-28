/**
 * Bewegung auf dem Activity-Spielbrett – rein aus Serverzeit gerechnet.
 * Der Server würfelt und legt `startedAt`/`endsAt` fest; TV und Handy lesen
 * daraus nur den aktuellen Feldschritt. So springt nichts und kein Schritt
 * wird übersprungen, auch wenn ein Bild oder eine Nachricht später kommt.
 */
import { ACTIVITY_BRETT_FELDER, activityNaechstesFeld } from "./brett";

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

/** Wie viele Feldschritte der Figur nach Serverzeit schon gelaufen sind. */
export function activityMoveSchritte(move: ActivityMove, now: number): number {
  if (!Number.isFinite(now)) return 0;
  if (now >= move.endsAt) return move.die;
  const elapsed = Math.max(0, now - move.startedAt);
  return Math.min(move.die, Math.max(0, Math.floor(elapsed / ACTIVITY_MOVE_STEP_MS)));
}

/**
 * Aktueller Feldindex der laufenden Figur nach Serverzeit.
 * Genau ein Schritt alle 260 ms, am Ende exakt das Zielfeld.
 */
export function activityMoveFeld(move: ActivityMove, now: number): number {
  const schritte = activityMoveSchritte(move, now);
  return activityNaechstesFeld(move.from, schritte);
}

/** Prüft, ob ein Feldindex auf dem Rundweg liegt (0–31). */
export function istBrettFeld(index: number): boolean {
  return Number.isInteger(index) && index >= 0 && index < ACTIVITY_BRETT_FELDER;
}
