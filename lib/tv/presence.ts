/**
 * TV-Präsenz: Der Fernseher meldet sich alle 20 Sekunden bei der App. Gilt der
 * letzte Kontakt länger als eine Minute her, steht der TV auf „aus“. Reine
 * Regel, ohne Datenbank – die Abfrage liegt in presenceStore.ts.
 */
export const TV_ONLINE_MS = 60_000;

export function tvOnline(lastUsedAt: Date | number | null | undefined, now: number = Date.now()): boolean {
  if (lastUsedAt === null || lastUsedAt === undefined) return false;
  const stamp = lastUsedAt instanceof Date ? lastUsedAt.getTime() : lastUsedAt;
  if (!Number.isFinite(stamp)) return false;
  const age = now - stamp;
  return age >= 0 && age < TV_ONLINE_MS;
}
