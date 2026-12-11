/**
 * Hält den Müllplan aktuell, ohne dass jemand einen Rhythmus einträgt.
 *
 * Beim ersten Aufruf nach Ablauf der Frist holt der Server die echten Termine
 * und schreibt sie in die Datenbank. Danach lesen /muell, /heute und /woche
 * nur noch die Datenbank. Scheitert der Abruf, bleiben die zuletzt geladenen
 * Termine stehen und die Seite sagt ruhig, dass es gerade nicht geht.
 */
import { getSetting, saveWasteSourceTerms, setSetting } from "../repo";
import { isDayKey, type DayKey } from "../date";
import { WASTE_SOURCE_LABEL, fetchWasteSource, wasteSourceConfig } from "./wasteSource";

/** Wie lange ein Abruf gilt. Die Touren ändern sich selten. */
const TTL_HOURS = 12;

const SYNCED_AT = "waste.sourceSyncedAt";
const SYNCED_ON = "waste.sourceSyncedOn";
const SYNC_ERROR = "waste.sourceError";
const SYNC_ADDRESS = "waste.sourceAddress";
const SYNC_ATTEMPT = "waste.sourceAttemptAt";

/** Nach einem Fehler nicht bei jedem Seitenaufruf neu warten. */
const RETRY_MINUTES = 60;

export interface WasteSyncState {
  /** Zeitpunkt des letzten erfolgreichen Abrufs (ISO) oder null. */
  syncedAt: string | null;
  /** Adresse des letzten Abrufs, z. B. „Rathausstraße 39/1, Neckarsulm“. */
  address: string | null;
  /** Letzter Fehler; null, wenn der letzte Abruf geklappt hat. */
  error: string | null;
}

/** Nur ein Abruf gleichzeitig, auch wenn mehrere Seiten offen sind. */
let running: Promise<WasteSyncState> | null = null;

export async function readWasteSyncState(): Promise<WasteSyncState> {
  const [syncedAt, address, error] = await Promise.all([
    getSetting(SYNCED_AT),
    getSetting(SYNC_ADDRESS),
    getSetting(SYNC_ERROR),
  ]);
  return { syncedAt, address, error };
}

function isFresh(syncedAt: string | null, now: Date): boolean {
  if (!syncedAt) return false;
  const time = new Date(syncedAt).getTime();
  if (!Number.isFinite(time)) return false;
  return now.getTime() - time < TTL_HOURS * 3_600_000;
}

function isRecent(attemptAt: string | null, now: Date): boolean {
  if (!attemptAt) return false;
  const time = new Date(attemptAt).getTime();
  if (!Number.isFinite(time)) return false;
  return now.getTime() - time < RETRY_MINUTES * 60_000;
}

/**
 * Sorgt dafür, dass echte Termine in der Datenbank liegen.
 * `force` lädt auch dann neu, wenn der letzte Abruf noch frisch ist.
 */
export async function ensureWasteTerms({
  force = false,
  now = new Date(),
  today,
}: {
  force?: boolean;
  now?: Date;
  today: DayKey;
}): Promise<WasteSyncState> {
  const state = await readWasteSyncState();
  if (!force && isFresh(state.syncedAt, now)) return state;
  if (!force && state.error) {
    const attemptAt = await getSetting(SYNC_ATTEMPT);
    if (isRecent(attemptAt, now)) return state;
  }
  if (running) return running;

  running = (async () => {
    try {
      const result = await fetchWasteSource({ today });
      const address = `${result.street} ${result.houseNumber}, ${result.city}`;
      await saveWasteSourceTerms(result.groups, {
        note: `${WASTE_SOURCE_LABEL} · ${address}`,
      });
      await Promise.all([
        setSetting(SYNCED_AT, now.toISOString()),
        setSetting(SYNCED_ON, result.fetchedOn),
        setSetting(SYNC_ADDRESS, address),
        setSetting(SYNC_ERROR, ""),
        setSetting(SYNC_ATTEMPT, ""),
      ]);
      return { syncedAt: now.toISOString(), address, error: null };
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Die Abfuhrtermine sind gerade nicht erreichbar.";
      await Promise.all([
        setSetting(SYNC_ERROR, message).catch(() => undefined),
        setSetting(SYNC_ATTEMPT, now.toISOString()).catch(() => undefined),
      ]);
      const previous = await readWasteSyncState().catch(() => state);
      return { ...previous, error: message };
    } finally {
      running = null;
    }
  })();

  return running;
}

/** Ruhiger Satz für die Seite, wenn der Abruf scheitert. */
export function wasteSyncMessage(state: WasteSyncState): string | null {
  if (!state.error) return null;
  return "Die Abfuhrtermine sind gerade nicht erreichbar. Die zuletzt geladenen Termine bleiben stehen.";
}

/** Nur für Anzeige und Bericht: die feste Adresse aus der Umgebung. */
export function wasteSourceAddress(): string {
  const config = wasteSourceConfig();
  return `${config.street} ${config.houseNumber}, ${config.city}`;
}

/** Tag des letzten Abrufs, geprüft – die Seite zeigt ihn als Datum. */
export async function readWasteFetchedOn(): Promise<DayKey | null> {
  const value = await getSetting(SYNCED_ON);
  return isDayKey(value) ? value : null;
}
