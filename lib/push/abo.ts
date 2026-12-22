/**
 * Ein Abo je Gerät: speichern, senden, aufräumen. Tote Endpunkte (404/410)
 * fliegen sofort raus; andere Fehler zählen mit, ab fünf Versuchen ist das
 * Abo weg.
 */
import * as webpush from "web-push";
import { prisma } from "../db";
import type { PushDraft } from "./notifications";
import type { ParsedPushSubscription } from "./subscription";

export const FAIL_LIMIT = 5;

export interface AboRow {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  failCount: number;
}

export interface SendResult {
  ok: boolean;
  status?: number;
  error?: string;
}

/** Derselbe Endpunkt bleibt ein Abo; ein zweites Anmelden ändert nur die Zeile. */
export async function saveAbo(
  personId: string,
  subscription: ParsedPushSubscription,
  userAgent: string | null,
) {
  return prisma.pushSubscription.upsert({
    where: { endpoint: subscription.endpoint },
    update: {
      p256dh: subscription.p256dh,
      auth: subscription.auth,
      personId,
      userAgent,
      lastSeenAt: new Date(),
    },
    create: {
      endpoint: subscription.endpoint,
      p256dh: subscription.p256dh,
      auth: subscription.auth,
      personId,
      userAgent,
    },
  });
}

/** Abo nur für die eigene Person entfernen; fremde Endpunkte bleiben unberührt. */
export async function deleteOwnAbo(endpoint: string, personId: string): Promise<number> {
  const result = await prisma.pushSubscription.deleteMany({ where: { endpoint, personId } });
  return result.count;
}

/** Bei Abmeldung: Geräte-Abos dieser Person entfernen. */
export async function deletePushSubscriptionsForPerson(personId: string): Promise<number> {
  const result = await prisma.pushSubscription.deleteMany({ where: { personId } });
  return result.count;
}

export function isDeadStatus(status: number): boolean {
  return status === 404 || status === 410;
}

export function nextFailCount(current: number): number {
  return Math.max(0, current) + 1;
}

export function shouldDropAbo(failCount: number): boolean {
  return failCount >= FAIL_LIMIT;
}

function errorStatus(error: unknown): number {
  if (typeof error === "object" && error !== null && "statusCode" in error) {
    return Number((error as { statusCode?: unknown }).statusCode) || 0;
  }
  return 0;
}

function errorText(error: unknown): string {
  const status = errorStatus(error);
  const message = error instanceof Error ? error.message : "Fehler";
  return `${status || "Netzwerk"}: ${message}`.slice(0, 300);
}

/** Eine Nachricht an ein Gerät. Ergebnis und Aufräumen bleiben hier. */
export async function sendToAbo(subscription: AboRow, payload: PushDraft): Promise<SendResult> {
  try {
    await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: { p256dh: subscription.p256dh, auth: subscription.auth },
      },
      JSON.stringify(payload),
      { TTL: 60 * 60 * 4 },
    );
    await prisma.pushSubscription
      .update({
        where: { id: subscription.id },
        data: {
          lastOkAt: new Date(),
          lastSuccessAt: new Date(),
          failCount: 0,
          lastError: null,
        },
      })
      .catch(() => undefined);
    return { ok: true };
  } catch (error) {
    const status = errorStatus(error);
    const text = errorText(error);
    // Kein Endpunkt und kein Token in Logs: der Endpunkt ist ein Geheimnis.
    console.warn(`Push nicht zugestellt (${status || "Netzwerk"}).`);

    if (isDeadStatus(status)) {
      await prisma.pushSubscription
        .deleteMany({ where: { id: subscription.id } })
        .catch(() => undefined);
      return { ok: false, status, error: text };
    }

    const fails = nextFailCount(subscription.failCount);
    if (shouldDropAbo(fails)) {
      await prisma.pushSubscription
        .deleteMany({ where: { id: subscription.id } })
        .catch(() => undefined);
    } else {
      await prisma.pushSubscription
        .update({ where: { id: subscription.id }, data: { failCount: fails, lastError: text } })
        .catch(() => undefined);
    }
    return { ok: false, status, error: text };
  }
}
