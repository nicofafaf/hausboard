/**
 * Datenbank-Beleg für das Gummiband.
 *
 * Die echte Feld-Action schreibt nach dem Zug Rang, Rückstand und den
 * tatsächlichen Taler-Ausgleich. Eine Führung schreibt dieselben Werte mit
 * `behind: false` und `bonus: 0`; so ist der Unterschied prüfbar.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import type { FamiliePartyGummiband, FamiliePartyRoom } from "../games/types";
import { familyPartyId } from "./history";

export async function recordGummibandAudit(input: {
  room: FamiliePartyRoom;
  playerId: string;
  source: "feld" | "minispiel";
  gummiband: FamiliePartyGummiband;
  coinsBefore: number;
  coinsAfter: number;
}): Promise<void> {
  await prisma.familiePartyGummibandAudit.create({
    data: {
      partyId: familyPartyId(input.room),
      playerId: input.playerId,
      source: input.source,
      rank: input.gummiband.rank,
      deficit: input.gummiband.deficit,
      behind: input.gummiband.behind,
      bonus: input.gummiband.bonus,
      coinsBefore: input.coinsBefore,
      coinsAfter: input.coinsAfter,
    } satisfies Prisma.FamiliePartyGummibandAuditCreateInput,
  });
}
