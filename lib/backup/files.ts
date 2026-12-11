/**
 * Sicherungsdateien: Name, Auswahl der letzten 14 und die ruhige Zeile
 * „Letzte Sicherung“. Reine Funktionen für Tests und Oberfläche.
 */

export const BACKUP_KEEP = 14;
export const BACKUP_STALE_MS = 48 * 60 * 60 * 1000;

const pad = (value: number) => String(value).padStart(2, "0");

/** Name mit Datum und Uhrzeit, in der Haushalts-Zeitzone. */
export function backupFileName(at: Date = new Date(), timeZone = "Europe/Berlin"): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `hausboard-${pick("year")}-${pick("month")}-${pick("day")}_${pad(Number(pick("hour")))}-${pad(Number(pick("minute")))}.dump`;
}

export interface BackupEntry {
  name: string;
  mtime: Date;
  size: number;
}

/** Neueste zuerst; nur Dateien, die wie eine Sicherung heißen. */
export function sortBackups<T extends { name: string; mtime: Date }>(entries: T[]): T[] {
  return [...entries]
    .filter((entry) => /^hausboard-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.dump$/.test(entry.name))
    .sort((a, b) => b.mtime.getTime() - a.mtime.getTime());
}

/** Welche Dateien über die letzten 14 hinaus sind. */
export function backupsToDelete<T extends { name: string; mtime: Date }>(
  entries: T[],
  keep: number = BACKUP_KEEP,
): T[] {
  return sortBackups(entries).slice(keep);
}

/** Älter als 48 Stunden (oder gar keine Sicherung) heißt: ruhig erinnern. */
export function backupIsStale(mtime: Date | null, now: Date = new Date()): boolean {
  if (!mtime) return true;
  return now.getTime() - mtime.getTime() > BACKUP_STALE_MS;
}

function timeLabel(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(at);
}

function dayKey(at: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/** „heute 03:30“, „gestern 03:30“, sonst „10.12., 03:30“. */
export function lastBackupLabel(
  mtime: Date,
  now: Date = new Date(),
  timeZone = "Europe/Berlin",
): string {
  const today = dayKey(now, timeZone);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000), timeZone);
  const day = dayKey(mtime, timeZone);
  const time = timeLabel(mtime, timeZone);
  if (day === today) return `heute ${time}`;
  if (day === yesterday) return `gestern ${time}`;
  const short = new Intl.DateTimeFormat("de-DE", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
  }).format(mtime);
  return `${short}, ${time}`;
}

/** „11.12.2026, 17:40“ – Datum und Uhrzeit einer Sicherung. */
export function backupDateLabel(at: Date, timeZone = "Europe/Berlin"): string {
  return new Intl.DateTimeFormat("de-DE", {
    timeZone,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(at);
}

export function backupSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}
