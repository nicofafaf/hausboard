import DetailPage from "@/components/shell/DetailPage";
import { requireFamily } from "@/lib/auth";
import { AREA_NAV } from "@/lib/shell/nav";
import { listShoppingItems } from "@/lib/repo";
import { SHOPPING_CATEGORIES, groupShoppingItems, type ShoppingItemView } from "@/lib/haushalt/shopping";
import {
  addShoppingItemAction,
  clearDoneShoppingItemsAction,
  deleteShoppingItemAction,
  setShoppingItemPriorityAction,
  toggleShoppingItemAction,
} from "@/lib/haushalt/shoppingActions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einkauf · HausBoard" };

function ItemRow({ item }: { item: ShoppingItemView }) {
  return (
    <li className={item.done ? "shop__item shop__item--done" : "shop__item"}>
      <form action={toggleShoppingItemAction} className="shop__toggle">
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="done" value={item.done ? "0" : "1"} />
        <button
          type="submit"
          className={item.done ? "shop__check shop__check--done" : "shop__check"}
          aria-label={item.done ? `${item.name} wieder auf die Liste` : `${item.name} erledigt`}
        >
          {item.done ? "✓" : ""}
        </button>
      </form>
      <div className="shop__text">
        <span className="shop__name">{item.name}</span>
        {item.quantity ? <span className="shop__qty">{item.quantity}</span> : null}
      </div>
      <form action={setShoppingItemPriorityAction} className="shop__priority">
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="priority" value={item.priority ? "0" : "1"} />
        <button
          type="submit"
          className={item.priority ? "shop__urgent is-on" : "shop__urgent"}
          aria-pressed={Boolean(item.priority)}
          aria-label={item.priority ? `${item.name} nicht mehr dringend` : `${item.name} dringend`}
        >
          Dringend
        </button>
      </form>
      <form action={deleteShoppingItemAction} className="shop__delete">
        <input type="hidden" name="id" value={item.id} />
        <button type="submit" className="shop__remove" aria-label={`${item.name} entfernen`}>
          ×
        </button>
      </form>
    </li>
  );
}

export default async function ShoppingPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string; ok?: string }>;
}) {
  await requireFamily();
  const params = await searchParams;
  const groups = groupShoppingItems(await listShoppingItems());

  return (
    <DetailPage
      title="Einkauf"
      context={
        <p className="stage__day">
          {groups.openCount === 1 ? "1 offen" : `${groups.openCount} offen`}
        </p>
      }
      nav={AREA_NAV}
      activeHref="/bereich/einkauf"
      back={{ href: "/bereich/einkauf", label: "Einkauf" }}
    >
      <section className="hero">
        <p className="eyebrow">Einkauf</p>
        <h1 className="hero__title">Was fehlt?</h1>
        <p className="hero__meta">
          {groups.openCount === 1 ? "1 offenes Ding" : `${groups.openCount} offene Dinge`} · ohne
          Punkte, ohne Erinnerung, ohne Rangliste
        </p>
      </section>

      {params.fehler ? (
        <p className="notice" role="status">
          {params.fehler.slice(0, 160)}
        </p>
      ) : null}
      {params.ok ? (
        <p className="notice" role="status">
          Steht auf der Liste.
        </p>
      ) : null}

      <section className="panel">
        <h2 className="panel__title">Etwas ergänzen</h2>
        <p className="panel__meta">
          Kurz eintragen, fertig. Wer es besorgt, hakt es ab – der Rest sieht es sofort.
        </p>
        <form action={addShoppingItemAction} className="shop__add">
          <label className="shop__field" htmlFor="shop-name">
            <span>Was?</span>
            <input
              id="shop-name"
              name="name"
              className="shop__input"
              placeholder="z. B. Hafermilch"
              maxLength={80}
              required
              autoComplete="off"
            />
          </label>
          <label className="shop__field" htmlFor="shop-quantity">
            <span>Menge</span>
            <input
              id="shop-quantity"
              name="quantity"
              className="shop__input"
              placeholder="z. B. 2 l"
              maxLength={40}
              autoComplete="off"
            />
          </label>
          <label className="shop__field" htmlFor="shop-category">
            <span>Kategorie</span>
            <select id="shop-category" name="category" defaultValue="Sonstiges">
              {SHOPPING_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn shop__submit">
            Hinzufügen
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">Offen</h2>
          <span className="review__label">
            {groups.openCount === 1 ? "1 Ding" : `${groups.openCount} Dinge`}
          </span>
        </div>
        {groups.open.length === 0 ? (
          <p className="empty">Noch nichts auf der Liste. Der nächste Einkauf kann kommen.</p>
        ) : (
          groups.open.map((group) => (
            <div key={group.category} className="shop__group">
              <h3 className="shop__category">{group.category}</h3>
              <ul className="shop__items">
                {group.items.map((item) => (
                  <ItemRow key={item.id} item={item} />
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      {groups.done.length > 0 ? (
        <details className="panel shop__done">
          <summary>
            Erledigt · {groups.done.length} {groups.done.length === 1 ? "Ding" : "Dinge"}
          </summary>
          <ul className="shop__items">
            {groups.done.map((item) => (
              <ItemRow key={item.id} item={item} />
            ))}
          </ul>
          <form action={clearDoneShoppingItemsAction}>
            <button type="submit" className="btn btn--quiet">
              Erledigtes aufräumen
            </button>
          </form>
        </details>
      ) : null}
    </DetailPage>
  );
}
