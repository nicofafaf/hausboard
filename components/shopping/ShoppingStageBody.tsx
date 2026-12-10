import type { ShoppingItemView } from "@/lib/haushalt/shopping";
import { addShoppingStageAction, toggleShoppingItemAction } from "@/lib/haushalt/shoppingActions";

/**
 * Die offene Liste in der Mitte der Bühne: abhaken und direkt ergänzen.
 * Beides ohne Seitenwechsel; die Karte zählt nach der Antwort neu.
 */
export default function ShoppingStageBody({ items }: { items: ShoppingItemView[] }) {
  return (
    <div className="stage-shop">
      {items.length > 0 ? (
        <div className="stage-shop__list">
          {items.map((item) => (
            <form key={item.id} action={toggleShoppingItemAction} className="stage-shop__row">
              <input type="hidden" name="id" value={item.id} />
              <input type="hidden" name="done" value="1" />
              <button
                type="submit"
                className="stage-shop__check"
                aria-label={`${item.name} abhaken`}
              />
              <span className="stage-shop__name">{item.name}</span>
              <span className="stage-shop__sub">
                {item.quantity ? <span className="stage-shop__qty">{item.quantity}</span> : null}
                {item.priority ? <span className="stage-shop__urgent">Dringend</span> : null}
              </span>
            </form>
          ))}
        </div>
      ) : null}
      <form action={addShoppingStageAction} className="stage-shop__add">
        <input
          name="name"
          className="stage-shop__input"
          placeholder="Was fehlt?"
          aria-label="Neues Ding"
          maxLength={80}
          required
          autoComplete="off"
        />
        <input type="hidden" name="category" value="Sonstiges" />
        <button type="submit" className="stage-shop__addbtn" aria-label="Hinzufügen">
          +
        </button>
      </form>
    </div>
  );
}
