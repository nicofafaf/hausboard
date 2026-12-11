/**
 * Sicherheitswort und Notfall-Code. Beides wird nur als scrypt-Hash gespeichert.
 * Fünf Fehlversuche sperren genau diese Person für 60 Sekunden.
 */
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hashCode, verifyCode } from "@/lib/codes";
import {
  makeRecoveryCode,
  normalizePhrase,
  validatePhrase,
  SECURITY_LOCK_MS,
  SECURITY_MAX_FAILS,
} from "./phraseRules";

export const SECURITY_COOKIE = "hausboard_security";
export const SECURITY_UNLOCK_MS = 15 * 60 * 1000;
export { makeRecoveryCode, normalizePhrase, validatePhrase, PHRASE_MIN, PHRASE_MAX, SECURITY_MAX_FAILS, SECURITY_LOCK_MS } from "./phraseRules";

export async function setSecurityPhrase(personId: string, phrase: string): Promise<string> {
  const recoveryCode = makeRecoveryCode();
  await prisma.person.update({
    where: { id: personId },
    data: {
      securityPhraseHash: hashCode(phrase),
      securityPhraseSetAt: new Date(),
      recoveryCodeHash: hashCode(recoveryCode),
      recoveryCodeSetAt: new Date(),
      securityFails: 0,
      securityLockedUntil: null,
    },
  });
  return recoveryCode;
}

export async function hasSecurityPhrase(personId: string): Promise<boolean> {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: { securityPhraseHash: true },
  });
  return Boolean(person?.securityPhraseHash);
}

export type PhraseCheck =
  | { ok: true }
  | { ok: false; reason: "locked"; retryAfterMs: number }
  | { ok: false; reason: "wrong"; remaining: number };

/** Prüft das Wort und führt die Fehlerzählung. Gibt nie das Wort zurück. */
export async function checkSecurityPhrase(personId: string, phrase: string): Promise<PhraseCheck> {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: {
      securityPhraseHash: true,
      securityFails: true,
      securityLockedUntil: true,
    },
  });
  if (!person?.securityPhraseHash) {
    return { ok: false, reason: "wrong", remaining: SECURITY_MAX_FAILS };
  }
  const now = Date.now();
  if (person.securityLockedUntil && person.securityLockedUntil.getTime() > now) {
    return {
      ok: false,
      reason: "locked",
      retryAfterMs: person.securityLockedUntil.getTime() - now,
    };
  }
  if (verifyCode(phrase, person.securityPhraseHash)) {
    await prisma.person.update({
      where: { id: personId },
      data: { securityFails: 0, securityLockedUntil: null },
    });
    return { ok: true };
  }
  const fails = (person.securityLockedUntil ? 0 : person.securityFails) + 1;
  if (fails >= SECURITY_MAX_FAILS) {
    await prisma.person.update({
      where: { id: personId },
      data: { securityFails: fails, securityLockedUntil: new Date(now + SECURITY_LOCK_MS) },
    });
    return { ok: false, reason: "locked", retryAfterMs: SECURITY_LOCK_MS };
  }
  await prisma.person.update({ where: { id: personId }, data: { securityFails: fails } });
  return { ok: false, reason: "wrong", remaining: SECURITY_MAX_FAILS - fails };
}

/** Notfall-Code verbraucht sich beim Zurücksetzen; danach gibt es einen neuen. */
export async function resetSecurityPhraseWithRecovery(
  personId: string,
  recoveryCode: string,
  newPhrase: string,
): Promise<"ok" | "wrong" | "locked"> {
  const person = await prisma.person.findUnique({
    where: { id: personId },
    select: {
      recoveryCodeHash: true,
      securityFails: true,
      securityLockedUntil: true,
    },
  });
  const now = Date.now();
  if (person?.securityLockedUntil && person.securityLockedUntil.getTime() > now) return "locked";
  if (!person?.recoveryCodeHash || !verifyCode(recoveryCode, person.recoveryCodeHash)) {
    const fails = (person?.securityLockedUntil ? 0 : person?.securityFails ?? 0) + 1;
    if (fails >= SECURITY_MAX_FAILS) {
      await prisma.person.update({
        where: { id: personId },
        data: { securityFails: fails, securityLockedUntil: new Date(now + SECURITY_LOCK_MS) },
      });
      return "locked";
    }
    await prisma.person.update({ where: { id: personId }, data: { securityFails: fails } });
    return "wrong";
  }
  await prisma.person.update({
    where: { id: personId },
    data: {
      securityPhraseHash: hashCode(newPhrase),
      securityPhraseSetAt: new Date(),
      recoveryCodeHash: null,
      recoveryCodeSetAt: null,
      securityFails: 0,
      securityLockedUntil: null,
    },
  });
  return "ok";
}

function secret(): string {
  return process.env.SESSION_SECRET?.trim() || "hausboard-development-only";
}

function sign(personId: string, expires: number): string {
  return createHmac("sha256", secret()).update(`${personId}:${expires}`).digest("base64url");
}

export async function unlockSecurity(personId: string): Promise<void> {
  const expires = Date.now() + SECURITY_UNLOCK_MS;
  const store = await cookies();
  store.set(SECURITY_COOKIE, `${personId}.${expires}.${sign(personId, expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SECURITY_UNLOCK_MS / 1000),
  });
}

/** Kurzzeitige Freigabe nach erfolgreicher Eingabe des Sicherheitsworts. */
export async function isSecurityUnlocked(personId: string): Promise<boolean> {
  const store = await cookies();
  const value = store.get(SECURITY_COOKIE)?.value;
  if (!value) return false;
  const [id, expiresRaw, signature] = value.split(".");
  const expires = Number(expiresRaw);
  if (!signature || id !== personId || !Number.isFinite(expires) || expires < Date.now()) {
    return false;
  }
  const expected = sign(id, expires);
  if (expected.length !== signature.length) return false;
  return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export async function clearSecurityUnlock(): Promise<void> {
  const store = await cookies();
  store.delete(SECURITY_COOKIE);
}
