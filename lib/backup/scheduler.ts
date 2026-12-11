/**
 * Täglicher Lauf um 03:30 (Europe/Berlin): Sicherung schreiben, Papierkorb
 * aufräumen. Ein Timer pro Node-Prozess; der Dateiname verhindert doppelte
 * Sicherungen am selben Tag nicht – deshalb merkt sich der Prozess den Tag.
 */
import { formatClock, todayKey } from "../date";
import { purgeTrash } from "../trashData";
import { runPgDump } from "./storage";

const RUN_AT = "03:30";

const globalForBackup = globalThis as unknown as {
  hausboardBackupTimer?: ReturnType<typeof setInterval>;
  hausboardBackupDay?: string;
};

export function startBackupScheduler(): void {
  if (globalForBackup.hausboardBackupTimer) return;

  const tick = () => {
    const now = new Date();
    if (formatClock(now) !== RUN_AT) return;
    const day = todayKey(now);
    if (globalForBackup.hausboardBackupDay === day) return;
    globalForBackup.hausboardBackupDay = day;
    void runPgDump(now)
      .catch((error) => {
        console.error(
          "Tägliche Sicherung fehlgeschlagen:",
          error instanceof Error ? error.message : error,
        );
      })
      .finally(() => {
        void purgeTrash(now).catch(() => undefined);
      });
  };

  const timer = setInterval(tick, 60_000);
  timer.unref?.();
  globalForBackup.hausboardBackupTimer = timer;
}
