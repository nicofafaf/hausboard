import Link from "next/link";
import type { ShoppingItemRow } from "@/lib/repo";

/** Kleine Startseiten-Karte: nur die nächsten drei Dinge, der Rest auf /einkauf. */
export default function ShoppingTeaser({ items }: { items: ShoppingItemRow[] }) {
  const open = items.filter((item) => !item.done);

  return (
    <section className="panel shop-teaser">
      <div className="review__head">
        <h2 className="panel__title">Einkauf</h2>
        <span className="review__label">{open.length === 1 ? "1 offen" : `${open.length} offen`}</span>
      </div>
      {open.length === 0 ? (
        <p className="panel__meta">Die Liste ist leer. Trag ein, was beim nächsten Einkauf mit soll.</p>
      ) : (
        <ul className="shop-teaser__list">
          {open.slice(0, 3).map((item) => (
            <li key={item.id}>
              <span>{item.name}</span>
              {item.quantity ? <span className="shop-teaser__qty">{item.quantity}</span> : null}
            </li>
          ))}
        </ul>
      )}
      <div className="evening__actions">
        <Link className="btn btn--quiet" href="/einkauf">
          Liste öffnen
        </Link>
      </div>
    </section>
  );
}
