import Link from "next/link";
import { notFound } from "next/navigation";
import Stage from "@/components/shell/Stage";
import ShoppingStageBody from "@/components/shopping/ShoppingStageBody";
import type { ShoppingItemView } from "@/lib/haushalt/shopping";
import { AREA_NAV } from "@/lib/shell/nav";
import { shoppingStageCards } from "@/lib/shell/shoppingStage";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: die Einkaufs-Bühne ohne Anmeldung, damit das Bild
 * prüfbar ist. Die Dinge sind Beispielwerte, keine echten Hausdaten.
 * `?leer=1` zeigt die leere Liste.
 */
export default async function DevShoppingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const empty = params.leer === "1";
  const now = Date.now();
  const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();

  const items: ShoppingItemView[] = empty
    ? []
    : [
        {
          id: "1",
          name: "Milch",
          quantity: "2 l",
          category: "Kühlregal",
          done: false,
          priority: false,
          createdByName: "Nico",
          createdAt: ago(2),
          completedAt: null,
        },
        {
          id: "2",
          name: "Brot",
          quantity: null,
          category: "Sonstiges",
          done: false,
          priority: false,
          createdByName: "Selina",
          createdAt: ago(1),
          completedAt: null,
        },
        {
          id: "3",
          name: "Kaffee",
          quantity: "500 g",
          category: "Vorrat",
          done: false,
          priority: true,
          createdByName: "Lukas",
          createdAt: ago(0),
          completedAt: null,
        },
        {
          id: "4",
          name: "Haferflocken",
          quantity: null,
          category: "Vorrat",
          done: true,
          priority: false,
          createdByName: "Nico",
          createdAt: ago(4),
          completedAt: ago(1),
        },
      ];

  const cards = shoppingStageCards(items);
  const open = items
    .filter((item) => !item.done)
    .sort((left, right) => Number(Boolean(right.priority)) - Number(Boolean(left.priority)))
    .slice(0, 3);

  return (
    <Stage
      title="Einkauf"
      context={
        <p className="stage__day">
          {open.length === 0
            ? "Liste ist leer"
            : open.length === 1
              ? "1 Ding offen"
              : `${open.length} Dinge offen`}
        </p>
      }
      cards={cards}
      nav={AREA_NAV}
      activeHref="/bereich/einkauf"
      bodies={{ "shopping-main": <ShoppingStageBody items={open} /> }}
      actions={{
        "shopping-main": (
          <Link className="stage__cta" href="/einkauf">
            Liste öffnen
          </Link>
        ),
      }}
    />
  );
}
