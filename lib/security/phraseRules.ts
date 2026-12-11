/** Reine Regeln für das Sicherheitswort, ohne Datenbank und ohne Next. */
import { randomBytes } from "node:crypto";

export const PHRASE_MIN = 12;
export const PHRASE_MAX = 64;
export const SECURITY_MAX_FAILS = 5;
export const SECURITY_LOCK_MS = 60 * 1000;

export function normalizePhrase(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validatePhrase(value: unknown): string | null {
  const phrase = normalizePhrase(value);
  if (phrase.length < PHRASE_MIN) {
    return `Das Sicherheitswort braucht mindestens ${PHRASE_MIN} Zeichen.`;
  }
  if (phrase.length > PHRASE_MAX) {
    return `Das Sicherheitswort darf höchstens ${PHRASE_MAX} Zeichen haben.`;
  }
  return null;
}

/** Einmaliger Notfall-Code, lesbar gruppiert. 32 Zeichen ohne I/O/0/1. */
const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeRecoveryCode(): string {
  const raw = Array.from(randomBytes(12), (byte) => RECOVERY_ALPHABET[byte % 32]).join("");
  return raw.match(/.{1,4}/g)?.join("-") ?? raw;
}
