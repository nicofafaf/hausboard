/**
 * Kurzlebiger Schlüssel für Schreibzugriffe vom Fernseher.
 *
 * Am TV gibt es keine Familien-Sitzung. Wer die Zusage „ich stelle sie raus“
 * dort drücken will, braucht deshalb ein Zeichen, das nur die gerade
 * ausgelieferte TV-Seite enthält: HMAC über Müllart und Termin mit
 * SESSION_SECRET. Ohne Secret (kein Betrieb) ist alles ungültig.
 */
import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  return process.env.SESSION_SECRET?.trim() ?? "";
}

function digest(kind: string, date: string): string {
  return createHmac("sha256", secret())
    .update(`waste:${kind}:${date}`)
    .digest("base64url")
    .slice(0, 32);
}

export function wasteTvToken(kind: string, date: string): string {
  if (!secret()) return "";
  return digest(kind, date);
}

export function isValidWasteTvToken(
  token: unknown,
  kind: string,
  date: string,
): boolean {
  if (typeof token !== "string" || token.length === 0 || !secret()) return false;
  const expected = Buffer.from(digest(kind, date));
  const actual = Buffer.from(token);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}
