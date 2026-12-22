/**
 * Datenbankseite der TV-Präsenz. Der TV meldet sich über einen eigenen
 * Endpunkt; gespeichert wird der Zeitpunkt in `Session.lastUsedAt` der
 * TV-Sitzung (Rolle TV, an keine Person gebunden). Keine neue Tabelle.
 */
import { prisma } from "../db";
import { tokenHash } from "../sessionToken";
import { TV_ONLINE_MS } from "./presence";

/** Kontakt eines gekoppelten Fernsehers verbuchen. */
export async function touchTvSession(token: string, now: number = Date.now()): Promise<boolean> {
  const result = await prisma.session.updateMany({
    where: {
      tokenHash: tokenHash(token),
      role: "TV",
      personId: null,
      expiresAt: { gt: new Date(now) },
    },
    data: { lastUsedAt: new Date(now) },
  });
  return result.count > 0;
}

/** Läuft gerade ein gekoppelter Fernseher? */
export async function readTvOnline(now: number = Date.now()): Promise<boolean> {
  const session = await prisma.session.findFirst({
    where: {
      role: "TV",
      personId: null,
      expiresAt: { gt: new Date(now) },
      lastUsedAt: { gte: new Date(now - TV_ONLINE_MS) },
    },
    select: { id: true },
  });
  return session !== null;
}
