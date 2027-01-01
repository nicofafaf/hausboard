/**
 * W6 P12: Regeln zur Kontolöschung. Die letzte aktive Admin-Person darf
 * nicht gelöscht werden, sonst bleibt der Haushalt ohne Verwaltung.
 */

export const LOESCH_WORT = "LÖSCHEN";

/** Schreibweise tolerant: groß/klein und Umschrift „LOESCHEN“ zählen auch. */
export function bestaetigungPasst(eingabe: unknown): boolean {
  const wert = String(eingabe ?? "")
    .trim()
    .replace(/\s+/g, "")
    .toUpperCase();
  return wert === LOESCH_WORT || wert === "LOESCHEN";
}

/**
 * @param role Rolle der löschenden Person (ADMIN | FAMILY | …)
 * @param aktiveAdminsAndere Zahl der anderen aktiven Admin-Personen
 */
export function darfKontoLoeschen(role: string | null | undefined, aktiveAdminsAndere: number): boolean {
  if (String(role).toUpperCase() !== "ADMIN") return true;
  return Math.max(0, Math.trunc(aktiveAdminsAndere)) > 0;
}

/** Was beim Löschen mit der Person passiert – reine Daten, testbar. */
export function geloeschtePersonDaten(jetzt: Date = new Date()) {
  return {
    name: "Ehemalig",
    active: false,
    photo: null,
    codeHash: null,
    codeSetAt: null,
    avatarSeed: null,
    soundOn: null,
    deletedAt: jetzt,
  };
}
