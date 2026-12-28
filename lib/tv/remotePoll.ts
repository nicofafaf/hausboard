/**
 * Abfragetakt der Handy-Fernbedienung: reine Regeln, ohne Browser und ohne
 * Timer. Bei Fehlern wächst der Abstand ruhig an (Backoff), nach einem Erfolg
 * gilt wieder der normale Takt.
 */
export const REMOTE_POLL_MS = 400;
/** Längster Abstand zwischen zwei Versuchen, wenn die Verbindung weg ist. */
export const REMOTE_POLL_MAX_MS = 6400;
export const REMOTE_POLL_MAX_FAILURES = 5;

/**
 * Wartezeit bis zur nächsten Abfrage. `failures` ist die Zahl der
 * Fehlversuche in Folge (0 = alles gut).
 */
export function pollDelay(failures: number): number {
  if (!Number.isFinite(failures) || failures <= 0) return REMOTE_POLL_MS;
  const steps = Math.min(Math.floor(failures), REMOTE_POLL_MAX_FAILURES);
  return Math.min(REMOTE_POLL_MAX_MS, REMOTE_POLL_MS * 2 ** steps);
}

/** Ruhiger Text für den Verbindungszustand der Fernbedienung. */
export function pollStatusText(failures: number): string {
  return failures > 0
    ? "Verbindung weg. Neuer Versuch läuft automatisch."
    : "Verbunden.";
}
