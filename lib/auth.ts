/**
 * Sitzungen: Cookie + Datenbank. Der Cookie enthält nur ein Zufallstoken,
 * gespeichert wird dessen SHA-256-Hash mit Ablaufdatum.
 *
 * - Familie: 90 Tage, httpOnly, sameSite=lax
 * - Gast: 6 Stunden, nie länger als der Gast-Code, endet beim Widerruf
 */
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  FAMILY_SESSION_MS,
  GUEST_CODE_MS,
  emptyAttemptState,
  guestSessionEnd,
  isAdmin,
  isExpired,
  isLocked,
  registerFailure,
  type AttemptState,
  type FamilyViewer,
  type Viewer,
} from "./access";
import { prisma } from "./db";

export const SESSION_COOKIE = "hausboard_session";

export const WRONG_CODE_MESSAGE = "Der Code passt nicht. Bitte noch einmal.";
export const LOCKED_MESSAGE = "Zu viele Versuche. Bitte kurz warten.";
export { GUEST_CODE_MS };

/**
 * Token-Hash mit SESSION_SECRET als Pepper: Ein neues Secret macht alle
 * Sitzungen ungültig, die Datenbank allein reicht nicht zum Einloggen.
 */
function tokenHash(token: string): string {
  const pepper = process.env.SESSION_SECRET?.trim() ?? "";
  return createHash("sha256").update(`${pepper}:${token}`).digest("hex");
}

async function setSessionCookie(token: string, maxAgeMs: number): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.max(1, Math.floor(maxAgeMs / 1000)),
  });
}

export async function createFamilySession(
  personId: string,
  role: "ADMIN" | "FAMILY",
): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: tokenHash(token),
      personId,
      role,
      expiresAt: new Date(Date.now() + FAMILY_SESSION_MS),
    },
  });
  await setSessionCookie(token, FAMILY_SESSION_MS);
}

/**
 * Kurzlebige Gast-Sitzung ohne Gast-Code – für den Beitritt zu einem laufenden
 * Spielabend über den Code am TV. Sie gilt nur für diesen Abend und läuft mit
 * ihm ab; der Haushalts-Gast-Code bleibt davon unberührt.
 */
export async function createEphemeralGuestSession(ttlMs: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + Math.max(60_000, ttlMs));
  const session = await prisma.session.create({
    data: {
      tokenHash: tokenHash(token),
      personId: null,
      role: "GUEST",
      expiresAt,
    },
  });
  await setSessionCookie(token, expiresAt.getTime() - Date.now());
  return session.id;
}

export async function createGuestSession(
  guestCodeId: string,
  codeExpiresAt: Date,
): Promise<void> {
  const endsAt = guestSessionEnd(codeExpiresAt);
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: tokenHash(token),
      personId: null,
      role: "GUEST",
      guestCodeId,
      expiresAt: new Date(endsAt),
    },
  });
  await setSessionCookie(token, endsAt - Date.now());
}

/** Wer sitzt vor dem Bildschirm? Pro Request nur einmal gefragt. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: tokenHash(token) },
    include: { person: true },
  });
  if (!session) return null;

  if (isExpired(session.expiresAt)) {
    await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  if (session.role === "GUEST" || !session.person) {
    if (session.guestCodeId) {
      const code = await prisma.guestCode.findUnique({ where: { id: session.guestCodeId } });
      if (!code || code.revokedAt !== null || isExpired(code.expiresAt)) {
        await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => undefined);
        return null;
      }
    } else if (session.role === "GUEST") {
      return {
        kind: "guest",
        role: "GUEST",
        expiresAt: session.expiresAt.getTime(),
        sessionId: session.id,
      };
    } else {
      return null;
    }
    return {
      kind: "guest",
      role: "GUEST",
      expiresAt: session.expiresAt.getTime(),
      sessionId: session.id,
    };
  }

  return {
    kind: "family",
    personId: session.person.id,
    name: session.person.name,
    role: session.person.role === "ADMIN" ? "ADMIN" : "FAMILY",
    adult: session.person.adult,
  };
});

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: tokenHash(token) } }).catch(() => undefined);
  }
  store.delete(SESSION_COOKIE);
}

export async function destroySessionsForPerson(personId: string): Promise<void> {
  await prisma.session.deleteMany({ where: { personId } });
}

export async function destroyGuestSessions(): Promise<void> {
  await prisma.session.deleteMany({ where: { role: "GUEST" } });
}

/** Schreibende Aktionen: ohne Familien-Sitzung geht es zurück zur Code-Eingabe. */
export async function requireFamily(): Promise<FamilyViewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind !== "family") redirect("/bereich/spiele");
  return viewer;
}

export async function requireAdmin(): Promise<FamilyViewer> {
  const viewer = await requireFamily();
  if (!isAdmin(viewer)) redirect("/");
  return viewer;
}

// --- Bremse gegen Durchprobieren (pro Prozess, pro IP) ----------------------

const globalForAttempts = globalThis as unknown as {
  hausboardAttempts?: Map<string, AttemptState>;
};
const attempts = (globalForAttempts.hausboardAttempts ??= new Map<string, AttemptState>());

export async function clientIp(): Promise<string> {
  const headerStore = await headers();
  const forwarded = headerStore.get("x-forwarded-for");
  const raw = forwarded?.split(",")[0]?.trim() || headerStore.get("x-real-ip") || "lokal";
  return raw.slice(0, 64);
}

export function attemptsFor(ip: string): AttemptState {
  return attempts.get(ip) ?? emptyAttemptState();
}

export function isIpLocked(ip: string): boolean {
  return isLocked(attemptsFor(ip));
}

export function noteFailure(ip: string): AttemptState {
  const next = registerFailure(attemptsFor(ip));
  attempts.set(ip, next);
  return next;
}

export function clearAttempts(ip: string): void {
  attempts.delete(ip);
}
