import { canJoin } from "./engine";
import type { Room } from "./types";

export type JoinResolution =
  | { kind: "form" }
  | { kind: "incomplete" }
  | { kind: "unknown" }
  | { kind: "finished" }
  | { kind: "full" }
  | { kind: "running" }
  | { kind: "redirect"; href: string };

/**
 * Entscheidet den Code-Eingang ohne Datenbank: leer, zu kurz, unbekannt,
 * vorbei, läuft schon oder direkt in den Raum. Die Seite rendert nur das
 * Ergebnis; die Prüfung bleibt an einer Stelle.
 */
export function resolveJoinCode(
  code: string,
  room: Room | null,
  meId: string,
): JoinResolution {
  if (code.length === 0) return { kind: "form" };
  if (code.length < 6) return { kind: "incomplete" };
  if (!room) return { kind: "unknown" };
  if (canJoin(room) || room.players.some((player) => player.id === meId)) {
    return { kind: "redirect", href: `/spiele/${room.game}/${code}` };
  }
  if (room.finished || room.phase === "ergebnis") return { kind: "finished" };
  if (room.phase === "lobby") return { kind: "full" };
  // Einfache Spiele nehmen ein späteres Handy auch in der laufenden Runde auf.
  if (room.game !== "familieparty" && room.players.length < 8) {
    return { kind: "redirect", href: `/spiele/${room.game}/${code}` };
  }
  return { kind: "running" };
}
