/**
 * VAPID-Schlüssel: genau ein Paar, beim ersten Start erzeugt und in der
 * Datenbank abgelegt. Reine Ablaufregel – der Speicher kommt von außen, damit
 * „genau einmal“ prüfbar bleibt.
 */

export const PUSH_KEY_ID = "vapid";
export const DEFAULT_SUBJECT = "mailto:hausboard@local.invalid";

export interface StoredKey {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface KeyStore {
  find(): Promise<StoredKey | null>;
  create(key: StoredKey): Promise<StoredKey>;
}

/**
 * Liefert den gespeicherten Schlüssel oder erzeugt ihn einmal. Zwei Prozesse
 * können gleichzeitig starten; dann gewinnt der erste Schreibvorgang und der
 * zweite liest ihn erneut.
 */
export async function ensureKeys(
  store: KeyStore,
  generate: () => { publicKey: string; privateKey: string },
  subject: string = DEFAULT_SUBJECT,
): Promise<StoredKey> {
  const existing = await store.find();
  if (existing) return existing;

  const fresh: StoredKey = { ...generate(), subject };
  try {
    return await store.create(fresh);
  } catch {
    const again = await store.find();
    if (again) return again;
    throw new Error("VAPID-Schlüssel konnten nicht gespeichert werden.");
  }
}
