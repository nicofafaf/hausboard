/**
 * Kleiner Datenbank-Beleg für jede gespielte Handkarte.
 *
 * Der Raum lebt im Speicher. Damit ein Vorher/Nachher prüfbar bleibt, schreibt
 * die echte Handy-Action einen Schnappschuss von Würfel, Feld und Punkten in
 * `FamiliePartyHandAudit`. Die reine Spiellogik bleibt ohne Datenbank.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import type { FamiliePartyRoom } from "../games/types";
import { familyPartyId } from "./history";

export interface HandCardAuditSnapshot {
  round: number;
  phase: string;
  position: string | number;
  coins: number;
  keys: { haus: number; golden: number; rostig: number };
  lastRoll: FamiliePartyRoom["lastRoll"];
  steps: number;
  extraRolls: number;
  lastMove: FamiliePartyRoom["lastMove"];
  lastField: FamiliePartyRoom["lastField"];
}

export function handCardAuditSnapshot(
  room: FamiliePartyRoom,
  playerId: string,
): HandCardAuditSnapshot {
  return {
    round: room.round,
    phase: room.phase,
    position: room.positions[playerId] ?? 0,
    coins: room.coins[playerId] ?? 0,
    keys: { ...(room.keys[playerId] ?? { haus: 0, golden: 0, rostig: 0 }) },
    lastRoll: room.lastRoll ? structuredClone(room.lastRoll) : null,
    steps: room.handSchritte[playerId] ?? 0,
    extraRolls: room.extraRolls[playerId] ?? 0,
    lastMove: room.lastMove ? structuredClone(room.lastMove) : null,
    lastField: room.lastField ? structuredClone(room.lastField) : null,
  };
}

export async function recordHandCardAudit(input: {
  room: FamiliePartyRoom;
  playerId: string;
  cardId: string;
  before: HandCardAuditSnapshot;
  after: HandCardAuditSnapshot;
}): Promise<void> {
  await prisma.familiePartyHandAudit.create({
    data: {
      partyId: familyPartyId(input.room),
      playerId: input.playerId,
      cardId: input.cardId,
      before: input.before as unknown as Prisma.InputJsonValue,
      after: input.after as unknown as Prisma.InputJsonValue,
    },
  });
}
