/**
 * Partie-Taler in die Haushaltskasse. Eine beendete Partie schreibt jedem
 * angemeldeten Familienmitglied seine Taler einmalig gut. Gäste, Zuschauer und
 * TV bekommen nichts. Pro Person und Woche sind höchstens 100 Taler drin.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import type { FamiliePartyRoom } from "../games/types";
import { familyPartyId, partyHistoryForRoom } from "./history";
import { chronikAusFamilieParty, settleChronik } from "../spiele/chronik";
import { settleAlbum } from "../spiele/album";
import { settleRekorde } from "../spiele/rekorde";
import { settleRuhm } from "../spiele/ruhm";

export const PARTY_TALER_CAP = 100;

/** Was von einem Betrag nach dem Wochenlimit noch übrig bleibt. */
export function partyTalerAmount(
  earned: number,
  alreadyGranted: number,
  cap: number = PARTY_TALER_CAP,
): number {
  const safeEarned = Math.max(0, Math.floor(Number.isFinite(earned) ? earned : 0));
  const safeAlready = Math.max(0, Math.floor(Number.isFinite(alreadyGranted) ? alreadyGranted : 0));
  return Math.max(0, Math.min(safeEarned, Math.max(0, cap - safeAlready)));
}

export interface PartyTalerRow {
  personId: string;
  personName: string;
  earned: number;
  credited: number;
  skipped: "duplicate" | "cap" | "not_family" | null;
}

const settled = (globalThis as unknown as { hbPartyTalerSettled?: Set<string> })
  .hbPartyTalerSettled ??= new Set<string>();

/**
 * Schreibt die Gutschriften einer beendeten Partie. Die Partie-ID ist die
 * Raumkennung plus Startzeit; zusammen mit der Person ist sie in der Datenbank
 * eindeutig. Mehrfache Aufrufe sind dadurch folgenlos.
 */
export async function creditPartyTaler(room: FamiliePartyRoom): Promise<PartyTalerRow[]> {
  if (room.game !== "familieparty" || !room.finished) return [];
  // Die Startzeit trennt auch eine später wiederverwendete Raumkennung von der
  // alten Partie.
  const partyId = familyPartyId(room);
  if (settled.has(partyId)) return [];

  // Der Verlauf ist sichtbar und unabhängig von der Kasse: Auch eine Partie
  // ohne Familienkonto bleibt als Ergebnis erhalten. Die eindeutige Partie-ID
  // macht den Aufruf idempotent.
  const history = partyHistoryForRoom(room);
  const historyRows = history.rows as unknown as Prisma.InputJsonValue;
  await prisma.familiePartyHistory.upsert({
    where: { partyId },
    create: { ...history, rows: historyRows },
    update: {
      playedAt: history.playedAt,
      rounds: history.rounds,
      winnerId: history.winnerId,
      winnerName: history.winnerName,
      winnerCoins: history.winnerCoins,
      rows: historyRows,
    },
  });
  // Dieselbe beendete Partie geht einmalig in die Spiel-Chronik und ins
  // Rekordbuch (nur Haushalt, Gäste nie). Der Verlauf oben bleibt unberührt.
  const chronik = chronikAusFamilieParty(room);
  if (await settleChronik(chronik)) {
    await settleRekorde(chronik);
    await settleRuhm(chronik);
    await settleAlbum(chronik);
  }

  const familyPlayers = room.players.filter(
    (player) => !player.guest && player.id.startsWith("p:"),
  );
  if (familyPlayers.length === 0) {
    settled.add(partyId);
    return [];
  }
  const personIds = familyPlayers.map((player) => player.id.slice(2));
  const people = await prisma.person.findMany({
    where: {
      id: { in: personIds },
      active: true,
      role: { in: ["ADMIN", "FAMILY"] },
    },
    select: { id: true, name: true },
  });
  const allowedPeople = new Map(people.map((person) => [person.id, person]));
  const weekKey = weekKeyOf(todayKey());
  const rows: PartyTalerRow[] = [];

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.talerGrant.findMany({
        where: { partyId, personId: { in: personIds } },
        select: { personId: true },
      });
      const done = new Set(existing.map((grant) => grant.personId));
      const granted = await tx.talerGrant.groupBy({
        by: ["personId"],
        where: { personId: { in: personIds }, weekKey },
        _sum: { amount: true },
      });
      const already = new Map(granted.map((row) => [row.personId, row._sum.amount ?? 0]));

      for (const player of familyPlayers) {
        const personId = player.id.slice(2);
        const person = allowedPeople.get(personId);
        const earned = Math.max(0, Math.floor(room.coins[player.id] ?? 0));
        if (!person) {
          rows.push({
            personId,
            personName: player.name,
            earned,
            credited: 0,
            skipped: "not_family",
          });
          continue;
        }
        if (done.has(personId)) {
          rows.push({
            personId,
            personName: person.name,
            earned,
            credited: 0,
            skipped: "duplicate",
          });
          continue;
        }

        const credited = partyTalerAmount(earned, already.get(personId) ?? 0);
        await tx.talerGrant.create({
          data: {
            partyId,
            personId,
            personName: person.name,
            weekKey,
            earned,
            amount: credited,
          },
        });
        if (credited > 0) {
          // Das Konto zuerst: TalerEntry hat einen Fremdschlüssel darauf. Auf
          // einer frischen Datenbank ohne Starthaben fehlt die Zeile sonst und
          // die ganze Gutschrift scheitert mit P2003.
          await tx.talerAccount.upsert({
            where: { id: "haushalt" },
            create: { id: "haushalt", balance: credited },
            update: { balance: { increment: credited } },
          });
          await tx.talerEntry.create({
            data: {
              amount: credited,
              reason: `FamilieParty ${partyId}`,
              source: "partie",
              ref: `party:${partyId}:${personId}`,
            },
          });
        }
        already.set(personId, (already.get(personId) ?? 0) + credited);
        rows.push({
          personId,
          personName: person.name,
          earned,
          credited,
          skipped: credited === 0 ? "cap" : null,
        });
      }
    });
  } catch (error) {
    // Zwei Geräte schließen dieselbe Partie gleichzeitig: Die unique Partie-
    // und Personen-Spalte lässt nur eine Buchung zu.
    if ((error as { code?: string }).code === "P2002") return [];
    throw error;
  }

  settled.add(partyId);
  return rows;
}
