/**
 * VAPID-Konfiguration für Web-Push. Die Schlüssel liegen in der Datenbank
 * (`PushKey`) und werden beim ersten Start erzeugt – nichts in `.env`, nichts
 * nach außen.
 */
import * as webpush from "web-push";
import { prisma } from "../db";
import { DEFAULT_SUBJECT, PUSH_KEY_ID, ensureKeys, type StoredKey } from "./keys";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** Liest das Schlüsselpaar oder legt es beim ersten Aufruf an. */
export async function getVapidConfig(): Promise<VapidConfig> {
  const key: StoredKey = await ensureKeys(
    {
      find: () => prisma.pushKey.findUnique({ where: { id: PUSH_KEY_ID } }),
      create: (fresh) => prisma.pushKey.create({ data: { id: PUSH_KEY_ID, ...fresh } }),
    },
    () => webpush.generateVAPIDKeys(),
    DEFAULT_SUBJECT,
  );
  return { publicKey: key.publicKey, privateKey: key.privateKey, subject: key.subject };
}

/** Beim Start einmal aufrufen, damit der Schlüssel vor der ersten Nachricht da ist. */
export async function ensureVapidKeys(): Promise<VapidConfig> {
  return getVapidConfig();
}
