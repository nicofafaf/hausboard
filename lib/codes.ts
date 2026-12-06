/**
 * Familien- und Gast-Codes: Erzeugen, Hashen, Prüfen.
 *
 * Gespeichert wird ausschließlich `scrypt`-Hash mit Zufallssalz – der Code ist
 * damit nicht rückrechenbar, auch nicht für den Admin. Ein neu gesetzter Code
 * wird genau einmal zurückgegeben (an die Verwaltungsseite), nie gespeichert.
 */
import { randomBytes, randomInt, scryptSync, timingSafeEqual } from "node:crypto";

const PREFIX = "s1";
const KEY_LENGTH = 32;
const SCRYPT = { N: 16384, r: 8, p: 1 } as const;

/** 4 bis 6 Ziffern, wie in der Aufgabe gefordert. */
export function isWellFormedCode(input: string): boolean {
  return /^\d{4,6}$/.test(input);
}

/** Entfernt Leerzeichen und alles außer Ziffern (Tastatureingabe, Copy/Paste). */
export function normalizeCode(input: string): string {
  return input.replace(/\D/g, "").slice(0, 6);
}

/** Zufälliger Code mit führenden Nullen (z. B. "00417"). */
export function generateCode(digits: number): string {
  const length = Math.min(6, Math.max(4, Math.trunc(digits)));
  let code = "";
  for (let index = 0; index < length; index += 1) {
    code += String(randomInt(0, 10));
  }
  return code;
}

export function hashCode(code: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(code, salt, KEY_LENGTH, SCRYPT);
  return [PREFIX, SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64url"), hash.toString("base64url")].join(
    "$",
  );
}

export function verifyCode(code: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== PREFIX) return false;
  const [, n, r, p, saltPart, hashPart] = parts;
  const salt = Buffer.from(saltPart, "base64url");
  const expected = Buffer.from(hashPart, "base64url");
  if (salt.length === 0 || expected.length === 0) return false;

  try {
    const actual = scryptSync(code, salt, expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
    });
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
