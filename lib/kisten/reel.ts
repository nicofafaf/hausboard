import { prisma } from "../db";
import type { DrawRecipe, ReelEntry } from "../wochenpack/stages";
import { buildKistenReel } from "./staffel";
import type { KistenDrawView } from "./store";

/** Die 40 Bandfelder kommen aus der Datenbank, nie aus dem Browser. */
export async function reelForKistenDraw(
  draw: KistenDrawView,
  random: () => number = Math.random,
): Promise<ReelEntry[]> {
  const rows = await prisma.recipe.findMany({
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
  const recipes: DrawRecipe[] = rows;
  return buildKistenReel(
    recipes,
    {
      recipe: {
        id: draw.recipe.id,
        name: draw.recipe.name,
        box: 0,
        group: draw.recipe.group,
        timeMinutes: draw.recipe.timeMinutes,
        costCents: draw.recipe.costCents,
        tags: draw.recipe.tags,
      },
      stage: draw.stage,
      fitNote: null,
    },
    draw.chestId,
    random,
  );
}
