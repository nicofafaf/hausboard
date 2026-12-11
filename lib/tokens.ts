/**
 * Geheime Pfad-Token für Kalender-Abos. Gespeichert wird der Klartext nur in
 * der Einstellung, verglichen wird ohne frühen Abbruch (kein Zeitkanal).
 */
import { randomBytes, timingSafeEqual } from "node:crypto";

/** 24 zufällige Bytes, url-safe. */
export function newUrlToken(): string {
  return randomBytes(24).toString("base64url");
}

export function tokensMatch(expected: string, given: string): boolean {
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(given, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
