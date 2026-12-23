/**
 * Dauerhafte TV-Kopplung: Ein Klick auf „Dieses Gerät koppeln“ legt eine
 * Sitzung mit der Rolle TV an (180 Tage). Im Cookie `hausboard_tv` liegt nur
 * das Zufallstoken, in der Datenbank dessen Hash. Dieses Token wird
 * ausschließlich von den /tv/...-Seiten gelesen – nie von Admin-Seiten.
 */
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { cookies, headers } from "next/headers";
import { TV_SESSION_MS, isExpired, type FamilyViewer } from "../access";
import { prisma } from "../db";
import { deviceNameFromAgent } from "../security/device";
import { tokenHash } from "../sessionToken";
import {
  TV_COOKIE,
  TV_COOKIE_MAX_AGE,
  TV_COOKIE_OPTIONS,
  tvViewerFor,
} from "./deviceToken";

/**
 * Ein frischer Fernseher bekommt beim ersten Öffnen von /tv leise eine
 * TV-Sitzung (180 Tage). Das ist derselbe Gerätezugang, den früher der Knopf
 * „Dieses Gerät koppeln“ angelegt hat – jetzt automatisch, damit der TV
 * sofort einen Kopplungscode zeigen kann.
 */
export async function createTvDevice(): Promise<FamilyViewer> {
  const store = await cookies();

  // Schon gekoppelt: keine zweite Sitzung, kein neues Token.
  const existing = store.get(TV_COOKIE)?.value;
  if (existing) {
    const session = await prisma.session.findUnique({
      where: { tokenHash: tokenHash(existing) },
    });
    const viewer = session ? tvViewerFor(session) : null;
    if (viewer) return viewer;
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + TV_SESSION_MS);
  const headerList = await headers();
  const userAgent = headerList.get("user-agent") ?? undefined;

  const session = await prisma.session.create({
    data: {
      tokenHash: tokenHash(token),
      personId: null,
      role: "TV",
      expiresAt,
      deviceName: "TV",
      userAgent: userAgent?.slice(0, 300) ?? null,
      lastUsedAt: new Date(),
      remembered: true,
    },
  });

  store.set(TV_COOKIE, token, {
    ...TV_COOKIE_OPTIONS,
    maxAge: TV_COOKIE_MAX_AGE,
  });
  return tvViewerFor(session)!;
}

/** Gekoppelter Fernseher? Pro Request nur einmal gefragt. */
export const getTvViewer = cache(async (): Promise<FamilyViewer | null> => {
  const store = await cookies();
  const token = store.get(TV_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: tokenHash(token) },
  });
  if (!session) return null;

  if (isExpired(session.expiresAt)) {
    await prisma.session
      .deleteMany({ where: { id: session.id } })
      .catch(() => undefined);
    return null;
  }

  return tvViewerFor(session);
});

/** Abmelden am Fernseher: Sitzung löschen und das Geräte-Cookie entfernen. */
export async function destroyTvDevice(): Promise<void> {
  const store = await cookies();
  const token = store.get(TV_COOKIE)?.value;
  if (token) {
    await prisma.session
      .deleteMany({ where: { tokenHash: tokenHash(token) } })
      .catch(() => undefined);
  }
  store.delete(TV_COOKIE);
}
