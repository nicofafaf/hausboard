/**
 * Hauschronik: jede Ziehung eines mythischen Gerichts bleibt als Eintrag
 * erhalten. Datum, wer gezogen hat, welches Gericht und welche Kiste.
 */
import { prisma } from "../db";
import { CHEST_BY_ID, isChestId, type ChestId } from "../kisten/staffel";

export interface ChronikEntryView {
  id: string;
  drawId: string;
  chestId: ChestId;
  chestLabel: string;
  recipeId: string;
  recipeName: string;
  personId: string | null;
  personName: string;
  drawnAt: string;
}

export const CHRONIK_LIMIT = 60;

type ChronikRow = {
  id: string;
  drawId: string;
  chestId: string;
  recipeId: string;
  recipeName: string;
  personId: string | null;
  personName: string;
  drawnAt: Date;
};

export function toChronikView(row: ChronikRow): ChronikEntryView {
  const chestId: ChestId = isChestId(row.chestId) ? row.chestId : "mythic";
  return {
    id: row.id,
    drawId: row.drawId,
    chestId,
    chestLabel: CHEST_BY_ID[chestId].label,
    recipeId: row.recipeId,
    recipeName: row.recipeName,
    personId: row.personId,
    personName: row.personName,
    drawnAt: row.drawnAt.toISOString(),
  };
}

export async function loadChronik(limit: number = CHRONIK_LIMIT): Promise<ChronikEntryView[]> {
  const rows = await prisma.chronikEntry.findMany({
    orderBy: { drawnAt: "desc" },
    take: limit,
  });
  return rows.map((row) => toChronikView(row as ChronikRow));
}
