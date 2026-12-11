/**
 * Misst alle drei Kisten mit den echten Gerichten.
 * Aufruf: npx tsx scripts/wochenpack-messen.ts
 */
import { prisma } from "../lib/db";
import {
  STAGE_ORDER,
  STAGE_WEIGHTS,
  classifyStage,
  drawPack,
  type BoxId,
  type DrawRecipe,
} from "../lib/wochenpack/stages";

const RUNS = 10_000;
const PACKSIZE = 7;
const BOXES: { id: BoxId; label: string }[] = [
  { id: "alltag", label: "Alltagskiste" },
  { id: "feierabend", label: "Feierabendkiste" },
  { id: "festtag", label: "Festtagskiste" },
];

function seeded(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const recipes: DrawRecipe[] = await prisma.recipe.findMany({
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
  if (recipes.length < PACKSIZE) throw new Error("Zu wenige Gerichte in der Datenbank.");

  const corpus = new Map<string, number>();
  for (const recipe of recipes) {
    const stage = classifyStage(recipe);
    corpus.set(stage, (corpus.get(stage) ?? 0) + 1);
  }

  let failed = false;
  console.log(`Gerichte: ${recipes.length} · Packungen je Kiste: ${RUNS} · Züge je Kiste: ${RUNS * PACKSIZE}`);

  for (const box of BOXES) {
    const counts = new Map<string, number>();
    const random = seeded(20261211 + box.id.length);
    let total = 0;
    let duplicatePacks = 0;

    for (let run = 0; run < RUNS; run += 1) {
      const drawn = drawPack(recipes, box.id, random);
      if (new Set(drawn.map((card) => card.recipe.id)).size !== PACKSIZE) duplicatePacks += 1;
      for (const card of drawn) {
        counts.set(card.stage, (counts.get(card.stage) ?? 0) + 1);
        total += 1;
      }
    }

    console.log(`\n${box.label}`);
    console.log("Stufe       Korpus   Soll %   Ist %   Abweichung");
    STAGE_ORDER.forEach((stage, index) => {
      const expected = STAGE_WEIGHTS[box.id][index];
      const actual = ((counts.get(stage) ?? 0) / total) * 100;
      const difference = actual - expected;
      if (Math.abs(difference) >= 1) failed = true;
      console.log(
        `${stage.padEnd(11)} ${String(corpus.get(stage) ?? 0).padStart(6)}   ${expected
          .toFixed(2)
          .padStart(6)}   ${actual.toFixed(3).padStart(6)}   ${difference >= 0 ? "+" : ""}${difference.toFixed(3)} pp`,
      );
    });
    console.log(`Doppelte Gerichte in einem Pack: ${duplicatePacks}`);
    if (duplicatePacks > 0) failed = true;
  }

  if (failed) {
    throw new Error("Messung verfehlt: Abweichung ab 1 Prozentpunkt oder doppeltes Gericht.");
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
