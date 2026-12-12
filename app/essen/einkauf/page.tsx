import Link from "next/link";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import ShoppingBoard from "@/components/shopping/ShoppingBoard";
import { requirePerson } from "@/lib/auth";
import { canWriteShopping } from "@/lib/access";
import { listShoppingItems } from "@/lib/repo";
import { groupShoppingItems, type ShoppingItemView } from "@/lib/haushalt/shopping";
import { addShoppingItemAction } from "@/lib/haushalt/shoppingActions";
import { todayKey, weekKeyOf } from "@/lib/date";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Einkauf · Essen · HausBoard" };

export default async function EssenEinkaufPage() {
  const viewer = await requirePerson();
  const canWrite = canWriteShopping(viewer);
  const items = (await listShoppingItems()) as ShoppingItemView[];
  const groups = groupShoppingItems(items);
  const weekKey = weekKeyOf(todayKey());
  const next = groups.open[0]?.items[0]?.name ?? null;

  return (
    <EssenShell
      title="Einkauf"
      sentence={
        groups.totalCount > 0
          ? "Der Weg durch den Laden: Obst, Gemüse, Fleisch, Milch, Vorrat."
          : undefined
      }
      week={weekKey.split("-W")[1]}
      back={{ href: "/essen" }}
      action={<Link href="/einkauf">Einkauf</Link>}
    >
      {groups.totalCount === 0 ? (
        <section className="ess__note">
          <h2 className="ess__blocktitle">Die Liste ist leer.</h2>
          <Link className="ess__action" href="/essen">
            Zur Woche
          </Link>
        </section>
      ) : (
        <>
          <div className="essshop__summary">
            <p className="essshop__count">
              <strong>{groups.doneCount} von {groups.totalCount}</strong> abgehakt
            </p>
            <p className="essshop__next">{next ? `Als Nächstes: ${next}` : "Alles erledigt."}</p>
          </div>

          {canWrite ? (
            <form action={addShoppingItemAction} className="essshop__add">
              <input
                name="name"
                className="essshop__input"
                placeholder="Noch etwas?"
                maxLength={80}
                required
                autoComplete="off"
                aria-label="Noch etwas?"
              />
              <input
                name="quantity"
                className="essshop__input essshop__input--qty"
                placeholder="Menge"
                maxLength={40}
                autoComplete="off"
                aria-label="Menge"
              />
              <input type="hidden" name="category" value="Vorrat" />
              <button type="submit" className="essshop__addbtn">
                Hinzufügen
              </button>
            </form>
          ) : null}

          <div className="essshop">
            <ShoppingBoard
              items={items}
              readOnly={!canWrite}
              counterLabel={`${groups.doneCount} von ${groups.totalCount}`}
              flashMs={3000}
              hideHead
            />
          </div>
        </>
      )}
    </EssenShell>
  );
}
