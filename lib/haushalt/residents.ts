/**
 * Die eine Regel für den Haushalt: Bewohner sind aktive Personen mit Rolle
 * ADMIN. Alle anderen Rollen (FAMILY, FRIEND, GUEST, TV) sind Gäste – sie
 * dürfen TV bedienen und Spiele mitspielen, erscheinen aber nirgends im
 * Haushalt, bekommen keine Punkte und übernehmen keine Aufgaben.
 */
import type { PersonRecord } from "../types";

export interface ResidentLike {
  active: boolean;
  role: string;
  name?: string;
}

/** Testkonten tauchen nirgends im Haushalt oder in Filtern auf. */
export function isTestAccountName(name: string | null | undefined): boolean {
  return /^test(?:\b|\d|$)/i.test(String(name ?? "").trim());
}

/** Aktiv und Rolle ADMIN: gehören zum Haushalt. Testkonten nie. */
export function isResident(person: ResidentLike | null | undefined): boolean {
  return Boolean(
    person &&
      person.active === true &&
      person.role === "ADMIN" &&
      !isTestAccountName(person.name),
  );
}

/** Nur die Bewohner, in der übergebenen Reihenfolge, ohne Dubletten. */
export function residents<T extends ResidentLike>(people: T[]): T[] {
  const seen = new Set<string>();
  return people.filter((person) => {
    if (!isResident(person)) return false;
    const key = (person as { id?: string }).id ?? person.name ?? "";
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Alle anderen: Gäste, Freunde, Familie, TV. */
export function isGuest(person: ResidentLike | null | undefined): boolean {
  return Boolean(person && !isResident(person));
}

/** Nur die Bewohner-IDs als Menge – für schnelle Filter auf Erledigungen. */
export function residentIds(people: PersonRecord[]): Set<string> {
  return new Set(residents(people).map((person) => person.id));
}
