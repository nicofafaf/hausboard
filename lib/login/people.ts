/**
 * Anmeldung: sichere Personenliste für die Auswahl mit Gesichtern.
 * Es werden nie Code-Hashes, Sicherheitsdaten oder private Felder an die
 * Oberfläche gegeben – nur Kennung, Name, Rolle, Figur und Foto.
 */
import { isGuestExpired, normalizeRole, type Role } from "../access";

export interface LoginPerson {
  id: string;
  name: string;
  role: Role;
  avatarSeed: string | null;
  photo: string | null;
}

export interface LoginPersonRow {
  id: string;
  name: string;
  role: string;
  active: boolean;
  deletedAt: Date | null;
  codeHash: string | null;
  avatarSeed: string | null;
  photo: string | null;
  expiresAt: Date | null;
  profileDoneAt?: Date | null;
}

/** Nur aktive, einladbare Personen mit Code; TV und abgelaufene Gäste fallen weg. */
export function loginPersonFromRow(
  row: LoginPersonRow,
  now: number = Date.now(),
): LoginPerson | null {
  if (!row.active || row.deletedAt !== null || !row.codeHash) return null;
  const role = normalizeRole(row.role);
  if (role === "TV") return null;
  if (isGuestExpired(role, row.expiresAt, now)) return null;
  return {
    id: row.id,
    name: row.name.slice(0, 40),
    role,
    avatarSeed: row.avatarSeed ?? null,
    photo: row.photo ?? null,
  };
}

/** Neue Haushalts-/Familienrollen bekommen einmal das Profil (Name, Gesicht, Farbe). */
export function needsOnboarding(role: string | null | undefined, profileDoneAt: Date | number | null | undefined): boolean {
  const normalized = normalizeRole(role);
  if (normalized !== "ADMIN" && normalized !== "FAMILY" && normalized !== "FRIEND") return false;
  return profileDoneAt == null;
}

export function profileDoneTime(profileDoneAt: Date | number | null | undefined): boolean {
  return profileDoneAt != null;
}
