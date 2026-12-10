import Link from "next/link";
import Stage from "@/components/shell/Stage";
import ShoppingStageBody from "@/components/shopping/ShoppingStageBody";
import { requireFamily } from "@/lib/auth";
import { groupShoppingItems } from "@/lib/haushalt/shopping";
import { listShoppingItems } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
import { shoppingStageCards } from "@/lib/shell/shoppingStage";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einkauf · HausBoard" };

/**
 * Einkauf als Bühne: die offene Liste in der Mitte, Abhaken und Eintragen
 * direkt auf der Karte. Daneben die letzten Einträge und das zuletzt
 * Abgehakte. Die volle Liste bleibt unter /einkauf.
 */
export default async function ShoppingStagePage() {
  await requireFamily();
  const items = await listShoppingItems();
  const groups = groupShoppingItems(items);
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
          {groups.openCount === 0
            ? "Liste ist leer"
            : groups.openCount === 1
              ? "1 Ding offen"
              : `${groups.openCount} Dinge offen`}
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
