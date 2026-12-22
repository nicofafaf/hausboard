/**
 * VAPID-Konfiguration für Web-Push. Die Schlüssel kommen ausschließlich aus
 * der Umgebung (VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT). Fehlen
 * sie, bleibt Push still; es wird kein Schlüssel erzeugt oder gespeichert.
 */
import * as webpush from "web-push";
import { DEFAULT_SUBJECT } from "./keys";

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/** Reine Regel: liest das Schlüsselpaar aus der Umgebung, sonst null. */
export function vapidFromEnv(
  env: Record<string, string | undefined> = process.env,
): VapidConfig | null {
  const publicKey = env.VAPID_PUBLIC_KEY?.trim();
  const privateKey = env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return null;
  const subject = env.VAPID_SUBJECT?.trim() || DEFAULT_SUBJECT;
  return { publicKey, privateKey, subject };
}

/** Schlüssel einmal an web-push übergeben. */
export function configureWebPush(config: VapidConfig): boolean {
  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);
  return true;
}

/** Liest das Schlüsselpaar aus der Umgebung; null = Push nicht eingerichtet. */
export async function getVapidConfig(): Promise<VapidConfig | null> {
  return vapidFromEnv();
}

/** Beim Start einmal prüfen; ohne Umgebungswerte bleibt Push aus. */
export async function ensureVapidKeys(): Promise<VapidConfig | null> {
  return getVapidConfig();
}

export const VAPID_ENV_NAMES = ["VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY", "VAPID_SUBJECT"] as const;
