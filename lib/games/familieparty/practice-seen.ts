/**
 * Merker für gesehene Übungen. Serverzustand, kein localStorage.
 *
 * Familienpersonen (`p:…`) behalten ihren Merker über Räume hinweg; Gäste
 * (`g:…`) hängen an ihrer Session und beginnen mit einer neuen Session leer.
 * Wie das Rekordbuch liegt der Merker auf globalThis, damit er einen
 * Hot-Reload übersteht; die Datenbankablage ist die spätere Etappe.
 */
import type { AnyGameId } from "./minigames/catalog";

interface PracticeBook {
  seen: Record<string, AnyGameId[]>;
}

const globalForPractice = globalThis as unknown as { hbFamilyPracticeSeen?: PracticeBook };
const book = (globalForPractice.hbFamilyPracticeSeen ??= { seen: {} });

export function resetFamilyPracticeSeen(): void {
  book.seen = {};
}

export function familyPracticeSeen(playerId: string): AnyGameId[] {
  return [...(book.seen[playerId] ?? [])];
}

export function rememberFamilyPracticeSeen(playerId: string, gameId: AnyGameId): AnyGameId[] {
  const seen = book.seen[playerId] ?? [];
  if (!seen.includes(gameId)) {
    book.seen[playerId] = [...seen, gameId];
  }
  return familyPracticeSeen(playerId);
}
