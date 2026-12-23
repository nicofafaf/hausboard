import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import ShoppingBoard from "@/components/shopping/ShoppingBoard";
import { Fortschritt, Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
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
      action={
        <SekundaerKnopf href="/einkauf">
          <Icon name="list" size={18} /> Einkauf
        </SekundaerKnopf>
      }
    >
      {groups.totalCount === 0 ? (
        <Leer
          title="Die Liste ist leer."
          text="Der Einkauf ist gerade vollständig erledigt."
          symbol="list"
          action={
            <PrimaerKnopf href="/essen">
              <Icon name="plate" size={18} /> Zur Woche
            </PrimaerKnopf>
          }
        />
      ) : (
        <>
          <Karte as="section" className="essshop__summary">
            <p className="essshop__count">
              <strong>{groups.doneCount} von {groups.totalCount}</strong> abgehakt
            </p>
            <Fortschritt value={groups.doneCount} max={groups.totalCount} label="Einkaufsliste" tone="brass" />
            <p className="essshop__next">
              <Icon name="info" size={16} /> {next ? `Als Nächstes: ${next}` : "Alles erledigt."}
            </p>
          </Karte>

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
              <PrimaerKnopf type="submit">
                <Icon name="plus" size={18} /> Hinzufügen
              </PrimaerKnopf>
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
