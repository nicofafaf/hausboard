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
}

/** Aktiv und Rolle ADMIN: gehören zum Haushalt. */
export function isResident(person: ResidentLike | null | undefined): boolean {
  return Boolean(person && person.active === true && person.role === "ADMIN");
}

/** Nur die Bewohner, in der übergebenen Reihenfolge. */
export function residents<T extends ResidentLike>(people: T[]): T[] {
  return people.filter((person) => isResident(person));
}

/** Alle anderen: Gäste, Freunde, Familie, TV. */
export function isGuest(person: ResidentLike | null | undefined): boolean {
  return Boolean(person && !isResident(person));
}

/** Nur die Bewohner-IDs als Menge – für schnelle Filter auf Erledigungen. */
export function residentIds(people: PersonRecord[]): Set<string> {
  return new Set(residents(people).map((person) => person.id));
}
