/**
 * Drei Sterne-Boni vor dem Podium.
 *
 * Der Server setzt sie genau einmal, bevor die Endrangliste entsteht. So
 * zählen die Sterne in den Schlusspunkten und niemand kann sie am Handy
 * nachträglich ändern. Bei Gleichstand teilen sich alle Besten den Bonus.
 */
import type { FamiliePartyEndBonus, FamiliePartyRoom } from "../games/types";

function namen(room: FamiliePartyRoom, ids: readonly string[]): string[] {
  return ids
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
}

function minigameSiege(room: FamiliePartyRoom, playerId: string): number {
  return (room.minigameAlbum ?? []).filter((entry) => entry.winnerIds.includes(playerId)).length;
}

function letzteRundeGewinner(room: FamiliePartyRoom): string[] {
  const payout = room.lastPayout;
  if (!payout || payout.round !== room.totalRounds) return [];
  return payout.rows.filter((row) => row.place === 1).map((row) => row.playerId);
}

/** Setzt die drei Boni und schreibt je Gewinner einen Stern in den Raum. */
export function applyEndBonuses(room: FamiliePartyRoom): FamiliePartyEndBonus[] {
  if ((room.endBonuses ?? []).length > 0) return room.endBonuses;
  const bonuses: FamiliePartyEndBonus[] = [];

  const siege = room.players.map((player) => ({
    playerId: player.id,
    value: minigameSiege(room, player.id),
  }));
  const besterSiege = Math.max(0, ...siege.map((row) => row.value));
  if (besterSiege > 0) {
    const winners = siege.filter((row) => row.value === besterSiege).map((row) => row.playerId);
    bonuses.push({
      id: "minigame-siege",
      title: "Meiste Minispiel-Siege",
      subtitle: "Für die meisten gewonnenen Minispiele.",
      winnerIds: winners,
      winnerNames: namen(room, winners),
      value: besterSiege,
      unit: besterSiege === 1 ? "Sieg" : "Siege",
      stars: 1,
    });
  }

  const strecke = room.players.map((player) => ({
    playerId: player.id,
    value: room.distance?.[player.id] ?? 0,
  }));
  const besterWeg = Math.max(0, ...strecke.map((row) => row.value));
  if (besterWeg > 0) {
    const winners = strecke.filter((row) => row.value === besterWeg).map((row) => row.playerId);
    bonuses.push({
      id: "strecke",
      title: "Weitester Weg",
      subtitle: "Für die meisten zurückgelegten Felder.",
      winnerIds: winners,
      winnerNames: namen(room, winners),
      value: besterWeg,
      unit: "Felder",
      stars: 1,
    });
  }

  const letzte = letzteRundeGewinner(room);
  if (letzte.length > 0) {
    bonuses.push({
      id: "letzte-runde",
      title: "Bonus der letzten Runde",
      subtitle: "Für Platz 1 in der letzten Runde.",
      winnerIds: letzte,
      winnerNames: namen(room, letzte),
      value: 1,
      unit: "Runde",
      stars: 1,
    });
  }

  for (const bonus of bonuses) {
    for (const playerId of bonus.winnerIds) {
      room.sterne[playerId] = (room.sterne[playerId] ?? 0) + bonus.stars;
    }
  }
  room.endBonuses = bonuses;
  return bonuses;
}
