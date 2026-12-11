import { prisma } from "../db";
import { buildReel, type BoxId, type DrawRecipe, type ReelEntry } from "./stages";
import type { WeekPackCardView } from "./store";

/** Die 40 Reel-Felder kommen aus der Datenbank, nie aus dem Browser. */
export async function reelForCard(card: WeekPackCardView, boxId: BoxId = "alltag"): Promise<ReelEntry[]> {
  const recipes = await prisma.recipe.findMany({
    select: {
      id: true,
      name: true,
      box: true,
      group: true,
      timeMinutes: true,
      costCents: true,
      tags: true,
    },
  });
  const rows: DrawRecipe[] = recipes;
  return buildReel(rows, {
    recipe: {
      id: card.recipe.id,
      name: card.recipe.name,
      box: card.recipe.box,
      group: card.recipe.group,
      timeMinutes: card.recipe.timeMinutes,
      costCents: card.recipe.costCents,
      tags: card.recipe.tags,
    },
    stage: card.stage,
    drawIndex: card.drawIndex,
  }, Math.random, boxId);
}
