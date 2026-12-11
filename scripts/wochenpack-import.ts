/**
 * Importiert eine Wochenpack-CSV. Die Datei bleibt außerhalb des Repos.
 * Aufruf: npx tsx scripts/wochenpack-import.ts <pfad.csv>
 * Wiederholbar: gleiche Rezept-ID wird aktualisiert, Zutaten werden ersetzt.
 */
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { parseRecipeCsv } from "../lib/wochenpack/recipes";

const prisma = new PrismaClient();

async function main() {
  const path = process.argv[2] ?? "speisekarte/wochenpack-gerichte.csv";
  const parsed = parseRecipeCsv(readFileSync(path, "utf8"));
  if (parsed.recipes.length === 0) throw new Error("Keine Gerichte in der CSV gefunden.");

  for (const recipe of parsed.recipes) {
    await prisma.recipe.upsert({
      where: { id: recipe.id },
      update: {
        box: recipe.box,
        group: recipe.group,
        name: recipe.name,
        timeMinutes: recipe.timeMinutes,
        costCents: recipe.costCents,
        tags: recipe.tags,
        normal: recipe.normal,
        lowCarb: recipe.lowCarb,
        keto: recipe.keto,
        hint: recipe.hint,
      },
      create: {
        id: recipe.id,
        box: recipe.box,
        group: recipe.group,
        name: recipe.name,
        timeMinutes: recipe.timeMinutes,
        costCents: recipe.costCents,
        tags: recipe.tags,
        normal: recipe.normal,
        lowCarb: recipe.lowCarb,
        keto: recipe.keto,
        hint: recipe.hint,
      },
    });
    await prisma.ingredient.deleteMany({ where: { recipeId: recipe.id } });
    if (recipe.ingredients.length > 0) {
      await prisma.ingredient.createMany({
        data: recipe.ingredients.map((ingredient, index) => ({
          recipeId: recipe.id,
          name: ingredient.name,
          amount: ingredient.amount,
          unit: ingredient.unit,
          quantityText: ingredient.quantityText,
          raw: ingredient.raw,
          sortOrder: index,
        })),
      });
    }
  }

  console.log(
    JSON.stringify(
      {
        recipes: parsed.recipes.length,
        ingredients: parsed.recipes.reduce((sum, recipe) => sum + recipe.ingredients.length, 0),
        rows: parsed.rows,
        duplicates: parsed.duplicates,
        withoutIngredients: parsed.withoutIngredients,
        withoutTime: parsed.withoutTime,
        withoutCost: parsed.withoutCost,
      },
      null,
      2,
    ),
  );
}

main()
  .catch((error) => {
    console.error("Wochenpack-Import fehlgeschlagen:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
