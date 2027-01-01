/**
 * W6 P7: Kurzer, ruhiger Startauftritt am Handy (Haus, Figur, ein Satz).
 * Höchstens 1,2 s sichtbar, danach ruhig ausblenden; die Startseite ist
 * spätestens nach 1,5 s frei. Bei „Bewegung reduzieren" gar kein Auftritt.
 */

/** Gesamtdauer, in der der Auftritt sichtbar ist (ms). */
export const AUFTRITT_MAX_MS = 1200;
/** Dauer des ruhigen Ausblendens (ms). */
export const AUFTRITT_AUSBLEND_MS = 300;
/** Harte Obergrenze: danach ist der Auftritt immer weg (ms). */
export const AUFTRITT_GRENZE_MS = AUFTRITT_MAX_MS + AUFTRITT_AUSBLEND_MS;
/** Merkzettel je Sitzung (sessionStorage), nicht je Tag. */
export const AUFTRITT_SCHLUESSEL = "hausboard.auftritt.v1";
/** Breite ab dem der Rechner-Aufbau greift; dort kein Auftritt. */
export const AUFTRITT_DESKTOP_BREITE = 1024;
/** Merkzettel: TagKey, an dem der Auftritt am Handy lief (W7 P4). */
export const AUFTRITT_TAG_SCHLUESSEL = "hausboard.auftritt.tag.v1";

/** Heutiger Tag in Berlin als YYYY-MM-DD (für den Merkzettel). */
export function auftrittTagKey(now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/**
 * W7 P4: Lief der Startauftritt heute schon am Handy, wird die tägliche
 * Begrüßung fürs Handy an diesem Tag übersprungen (nicht doppelt). Die
 * Begrüßung am TV und am Rechner bleibt unberührt.
 */
export function begruessungVomAuftrittUeberholt(
  geraet: "handy" | "rechner" | "tv",
  auftrittTag: string | null | undefined,
  tagKey: string,
): boolean {
  return geraet === "handy" && Boolean(auftrittTag) && auftrittTag === tagKey;
}

export type AuftrittPhase = "aus" | "sichtbar" | "blendet";

/** Darf der Auftritt jetzt laufen? */
export function auftrittErlaubt(reducedMotion: boolean, schonGesehen: boolean, desktop: boolean): boolean {
  if (reducedMotion || desktop || schonGesehen) return false;
  return true;
}

/** Ein kurzer, ruhiger Satz; W8 P1: auch auf Englisch. */
export function auftrittSatz(name?: string | null, sprache: "de" | "en" = "de"): string {
  const sauber = (name ?? "").trim();
  if (sprache === "en") return sauber ? `All set, ${sauber}.` : "All set.";
  return sauber ? `Alles bereit, ${sauber}.` : "Alles bereit.";
}

/** Nächste Phase zum Zeitpunkt `ms` nach dem Öffnen. */
export function auftrittPhase(ms: number): AuftrittPhase {
  if (ms < 0) return "aus";
  if (ms < AUFTRITT_MAX_MS) return "sichtbar";
  if (ms < AUFTRITT_GRENZE_MS) return "blendet";
  return "aus";
}
