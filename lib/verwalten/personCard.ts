/**
 * Das Blatt „Person“: Name, Rolle und Foto prüfen – reine Funktionen.
 * Rollen hier nur ADMIN, FAMILY und FRIEND; Gäste und TV haben ein eigenes Blatt.
 */

export const CARD_ROLES = ["ADMIN", "FAMILY", "FRIEND"] as const;
export type CardRole = (typeof CARD_ROLES)[number];

export const CARD_ROLE_LABEL: Record<CardRole, string> = {
  ADMIN: "Admin",
  FAMILY: "Familie",
  FRIEND: "Freund",
};

export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const PHOTO_MAX_BYTES = 300_000;

export type NameResult = { ok: true; name: string } | { ok: false; error: string };

export function parseCardName(raw: unknown): NameResult {
  const name = String(raw ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (name.length === 0) return { ok: false, error: "Die Person braucht einen Namen." };
  if (name.length > 40) return { ok: false, error: "Der Name ist zu lang (max. 40 Zeichen)." };
  return { ok: true, name };
}

export function parseCardRole(raw: unknown): CardRole | null {
  const value = String(raw ?? "").toUpperCase();
  return (CARD_ROLES as readonly string[]).includes(value) ? (value as CardRole) : null;
}

/** Fehler beim Foto, oder null wenn es passt. Ein leeres Feld ist kein Fehler. */
export function photoProblem(type: string, size: number): string | null {
  if (size <= 0) return null;
  if (!(PHOTO_TYPES as readonly string[]).includes(type)) return "Das Foto muss ein Bild sein.";
  if (size > PHOTO_MAX_BYTES) return "Das Foto ist zu groß (max. 300 KB).";
  return null;
}
