/**
 * Sitzungen: Cookie + Datenbank. Der Cookie enthält nur ein Zufallstoken,
 * gespeichert wird dessen SHA-256-Hash mit Ablaufdatum.
 *
 * - Familie: 30 Tage auf demselben Gerät, httpOnly, sameSite=lax
 * - TV: 6 Monate, damit der Fernseher nicht jede Woche neu angemeldet wird
 * - Gast: 6 Stunden, nie länger als der Gast-Code, endet beim Widerruf
 */
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { forbidden, redirect } from "next/navigation";
import {
  GUEST_CODE_MS,
  REMEMBERED_SESSION_MS,
  TV_SESSION_MS,
  emptyAttemptState,
  guestSessionEnd,
  isAdmin,
  isExpired,
  isGuestExpired,
  isHousehold,
  isLocked,
  canSeeTv,
  normalizeRole,
  registerFailure,
  type AttemptState,
  type FamilyViewer,
  type Role,
  type Viewer,
} from "./access";
import { prisma } from "./db";
import { tokenHash } from "./sessionToken";
import { destroyTvDevice, getTvViewer } from "./tv/device";
import { TV_MIRROR_COOKIE, TV_REMOTE_COOKIE } from "./tv/remote";

export const SESSION_COOKIE = "hausboard_session";

export const WRONG_CODE_MESSAGE = "Der Code passt nicht. Tippe ihn neu ein.";
export const LOCKED_MESSAGE = "Zu viele Versuche. Warte kurz und versuche es erneut.";
export { GUEST_CODE_MS };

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
  role: Role,
  options: { remember?: boolean; deviceName?: string; userAgent?: string } = {},
): Promise<void> {
  const remember = options.remember !== false;
  const lifetime = role === "TV" ? TV_SESSION_MS : REMEMBERED_SESSION_MS;
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: tokenHash(token),
      personId,
      role,
      expiresAt: new Date(Date.now() + lifetime),
      deviceName: options.deviceName?.slice(0, 80) ?? null,
      userAgent: options.userAgent?.slice(0, 300) ?? null,
      lastUsedAt: new Date(),
      remembered: remember,
    },
  });
  await prisma.person
    .update({ where: { id: personId }, data: { lastSeenAt: new Date() } })
    .catch(() => undefined);
  await setSessionCookie(token, lifetime);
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

  if (!session.person) {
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

  const person = session.person;
  const role = normalizeRole(person.role);
  if (!person.active) return null;
  if (isGuestExpired(role, person.expiresAt)) {
    await prisma.session.deleteMany({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }

  // Letzte Aktivität höchstens alle fünf Minuten schreiben.
  const now = Date.now();
  const lastSeen = person.lastSeenAt?.getTime() ?? 0;
  if (now - lastSeen > 5 * 60 * 1000) {
    await prisma.person
      .update({ where: { id: person.id }, data: { lastSeenAt: new Date() } })
      .catch(() => undefined);
  }
  if (now - session.lastUsedAt.getTime() > 5 * 60 * 1000) {
    await prisma.session
      .update({ where: { id: session.id }, data: { lastUsedAt: new Date() } })
      .catch(() => undefined);
  }

  return {
    kind: "family",
    personId: person.id,
    name: person.name,
    role,
    adult: person.adult,
    canConfirm: person.canConfirm,
    earnsPoints: person.earnsPoints,
    getsReminders: person.getsReminders,
    expiresAt: person.expiresAt?.getTime() ?? null,
    photo: person.photo ?? null,
    soundOn: person.soundOn ?? null,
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
  await prisma.pushSubscription.deleteMany({ where: { personId } }).catch(() => undefined);
}

/** „Alle Geräte abmelden“: alle Sitzungen löschen, auch diese hier. */
export async function destroyAllOwnSessions(personId: string): Promise<void> {
  const store = await cookies();
  await destroySessionsForPerson(personId);
  store.delete(SESSION_COOKIE);
}

export async function destroyGuestSessions(): Promise<void> {
  await prisma.session.deleteMany({ where: { role: "GUEST" } });
}

/** Jede angemeldete Person – auch Freund, Gast und TV. */
export async function requirePerson(): Promise<FamilyViewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind !== "family") redirect("/bereich/spiele");
  return viewer;
}

/** Seiten für den Haushalt: Freunde und Gäste gehen zurück zur Bühne. */
export async function requireHouseholdPage(): Promise<FamilyViewer> {
  const viewer = await getViewer();
  if (!viewer) redirect("/");
  if (viewer.kind !== "family") redirect("/bereich/spiele");
  if (viewer.role === "GUEST") forbidden();
  if (!isHousehold(viewer)) redirect("/");
  return viewer;
}

export async function requireAdminPage(): Promise<FamilyViewer> {
  const viewer = await requireHouseholdPage();
  if (!isAdmin(viewer)) redirect("/");
  return viewer;
}

/** Schreibende Aktionen: nur Haushalt. Sonst 403, nicht nur versteckt. */
export async function requireFamily(): Promise<FamilyViewer> {
  const viewer = await requirePerson();
  if (!isHousehold(viewer)) forbidden();
  return viewer;
}

/**
 * TV-Seiten: Ein gepaartes Gerät (`hausboard_tv`) zählt wie eine TV-Sitzung,
 * ohne PIN. Andere Rollen brauchen weiterhin ihre eigene Anmeldung.
 */
export async function getTvPageViewer(): Promise<FamilyViewer | null> {
  const viewer = await getViewer();
  if (viewer?.kind === "family") {
    if (viewer.role === "TV") return viewer;
    // Gespiegelte TV-Seite am Handy: nur für dieses Gerät, wenn es mit dem TV
    // gekoppelt ist und die Person zur Kopplung passt. Der TV-Rahmen bleibt
    // sonst weiter der TV-Rolle vorbehalten.
    const store = await cookies();
    if (store.get(TV_MIRROR_COOKIE)?.value === "1") {
      const token = store.get(TV_REMOTE_COOKIE)?.value;
      if (token) {
        const remote = await prisma.tvRemote.findUnique({ where: { tokenHash: tokenHash(token) } });
        if (remote && remote.expiresAt.getTime() > Date.now() && remote.personId === viewer.personId) {
          return { ...viewer, role: "TV" };
        }
      }
    }
    return viewer;
  }
  return getTvViewer();
}

/** TV-Seiten: ohne Sitzung zum Anmeldebild, sonst nur die TV-Rolle. */
export async function requireTvPage(): Promise<FamilyViewer> {
  const viewer = await getTvPageViewer();
  if (!viewer) redirect("/tv");
  if (viewer.kind !== "family") redirect("/tv");
  if (!canSeeTv(viewer)) forbidden();
  return viewer;
}

/** Admin-Aktionen: nur Admin. Sonst 403. */
export async function requireAdmin(): Promise<FamilyViewer> {
  const viewer = await requirePerson();
  if (!isAdmin(viewer)) forbidden();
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
