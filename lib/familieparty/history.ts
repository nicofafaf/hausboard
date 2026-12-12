/**
 * FamilieParty im sichtbaren Verlauf: eine Zeile je beendeter Partie mit
 * Datum, Sieger und Talerstand. Die Partie-ID kommt aus `taler.ts`, damit
 * Gutschrift und Verlauf dieselbe Partie meinen.
 */
import { prisma } from "../db";
import type { FamiliePartyRoom } from "../games/types";

export interface PartyHistoryPlayer {
  personId: string;
  name: string;
  coins: number;
}

export interface PartyHistorySummary {
  partyId: string;
  playedAt: Date;
  rounds: number;
  winnerId: string | null;
  winnerName: string;
  winnerCoins: number;
  rows: PartyHistoryPlayer[];
}

export interface FamilyPartyHistoryEntry {
  id: string;
  partyId: string;
  playedAt: Date;
  rounds: number;
  winnerId: string | null;
  winnerName: string;
  winnerCoins: number;
  rows: PartyHistoryPlayer[];
}

export function familyPartyId(room: FamiliePartyRoom): string {
  return `${room.code}:${Math.trunc(room.createdAt ?? 0)}`;
}

/**
 * Baut den Verlaufseintrag aus dem fertigen Raum. Der Sieger kommt aus dem
 * Finale; die Taler sind der Endstand der Partie, nicht das Wochenlimit.
 */
export function partyHistoryForRoom(room: FamiliePartyRoom): PartyHistorySummary {
  const result = room.finale?.result;
  const winnerIds = result?.winnerIds ?? room.winnerIds ?? [];
  const winnerNames = result?.winnerNames ?? winnerIds
    .map((id) => room.players.find((player) => player.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  const rows = room.players.map((player) => ({
    personId: player.id,
    name: player.name,
    coins: Math.max(0, Math.floor(room.coins[player.id] ?? 0)),
  }));
  return {
    partyId: familyPartyId(room),
    playedAt: new Date(room.updatedAt || Date.now()),
    rounds: Math.max(1, Math.trunc(room.totalRounds || room.round || 1)),
    winnerId: winnerIds[0] ?? null,
    winnerName: winnerNames.length > 0 ? winnerNames.join(" & ") : "Unentschieden",
    winnerCoins: winnerIds[0] ? rows.find((row) => row.personId === winnerIds[0])?.coins ?? 0 : 0,
    rows,
  };
}

/** Prisma liefert JSON ohne Garantie; nur ein echtes Personen-Array zählt. */
export function partyHistoryPlayers(value: unknown): PartyHistoryPlayer[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is PartyHistoryPlayer =>
      Boolean(row) &&
      typeof row === "object" &&
      typeof (row as PartyHistoryPlayer).personId === "string" &&
      typeof (row as PartyHistoryPlayer).name === "string" &&
      typeof (row as PartyHistoryPlayer).coins === "number",
  );
}

/** Liest die letzten Partien für /verlauf, gefiltert nach Person und Zeitraum. */
export async function loadFamilyPartyHistory(input: {
  personId?: string | null;
  from?: string | null;
  to?: string | null;
  take?: number;
}): Promise<FamilyPartyHistoryEntry[]> {
  const take = Math.min(50, Math.max(1, input.take ?? 20));
  const playedAt: { gte?: Date; lte?: Date } = {};
  if (input.from) playedAt.gte = new Date(`${input.from}T00:00:00.000Z`);
  if (input.to) playedAt.lte = new Date(`${input.to}T23:59:59.999Z`);

  const rows = await prisma.familiePartyHistory.findMany({
    where: Object.keys(playedAt).length > 0 ? { playedAt } : undefined,
    orderBy: { playedAt: "desc" },
    take: 100,
  });

  return rows
    .map((row) => ({
      id: row.id,
      partyId: row.partyId,
      playedAt: row.playedAt,
      rounds: row.rounds,
      winnerId: row.winnerId,
      winnerName: row.winnerName,
      winnerCoins: row.winnerCoins,
      rows: partyHistoryPlayers(row.rows),
    }))
    .filter((row) => !input.personId || row.rows.some((player) => player.personId === input.personId))
    .slice(0, take);
}

/** Datum in der Zeitzone des Haushalts, nicht in UTC. */
export function partyHistoryDate(value: Date): string {
  return value.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Berlin",
  });
}
