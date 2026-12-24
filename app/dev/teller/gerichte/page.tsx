import DishCard from "@/components/packs/DishCard";
import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  cardLookFromName,
  ingredientQuantity,
  portionsFromText,
  type PackCardView,
} from "@/lib/packs/cards";
import { dishLook } from "@/lib/packs/teller";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teller · 12 Gerichte" };

/** Nachweis: zwölf echte Gerichte aus zwölf Kategorien. */
export default async function GerichteDevPage() {
  await requireAdminPage();
  const rows = await prisma.recipe.findMany({
    select: {
      id: true,
      name: true,
      group: true,
      tags: true,
      timeMinutes: true,
      normal: true,
      ingredients: {
        select: { name: true, amount: true, unit: true, quantityText: true },
        orderBy: { sortOrder: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  const seen = new Set<string>();
  const picked: PackCardView[] = [];
  for (const row of rows) {
    const look = dishLook({
      id: row.id,
      name: row.name,
      group: row.group,
      tags: row.tags,
    });
    if (seen.has(look.category.id)) continue;
    seen.add(look.category.id);
    picked.push({
      recipeId: row.id,
      name: row.name,
      stage: "alltag",
      tier: "gold",
      isNew: true,
      duplicate: false,
      timeMinutes: row.timeMinutes,
      ...cardLookFromName({
        recipeId: row.id,
        name: row.name,
        group: row.group,
        tags: row.tags,
      }),
      ingredients: row.ingredients.map((ingredient) => ({
        name: ingredient.name,
        quantity: ingredientQuantity(ingredient),
      })),
      portions: portionsFromText(row.normal),
      serial: `GLD-2026-KW50-${String(picked.length + 1).padStart(2, "0")}`,
    });
    if (picked.length === 12) break;
  }

  return (
    <main>
      <h1>12 echte Gerichte</h1>
      <p className="dev__label">
        Aus der lokalen Datenbank, je eine andere Kategorie.
      </p>
      <div className="dev__cards">
        {picked.map((card) => (
          <div className="dev__card" key={card.recipeId}>
            <DishCard card={card} variant="band" />
          </div>
        ))}
      </div>
    </main>
  );
}
