import DetailPage from "@/components/shell/DetailPage";
import ShoppingBoard from "@/components/shopping/ShoppingBoard";
import { requirePerson } from "@/lib/auth";
import { canWriteShopping } from "@/lib/access";
import { navFor } from "@/lib/shell/nav";
import { listMealCards, listShoppingHistory, listShoppingItems } from "@/lib/repo";
import {
  SHOPPING_CATEGORIES,
  buildShoppingSuggestions,
  groupShoppingItems,
  mealProgress,
  type ShoppingItemView,
} from "@/lib/haushalt/shopping";
import {
  addMealCardAction,
  addMealIngredientAction,
  addShoppingItemAction,
  addShoppingSuggestionAction,
} from "@/lib/haushalt/shoppingActions";
import { todayKey, weekKeyOf } from "@/lib/date";
import { Icon, Fehler, Fortschritt, Karte, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import AusgabenBetrag from "@/components/haushalt/AusgabenBetrag";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einkauf · HausBoard" };

export default async function ShoppingPage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
}) {
  const viewer = await requirePerson();
  const canWrite = canWriteShopping(viewer);
  const params = await searchParams;
  const items = (await listShoppingItems()) as ShoppingItemView[];
  const groups = groupShoppingItems(items);
  const cards = await listMealCards(weekKeyOf(todayKey()));
  const history = await listShoppingHistory();
  const suggestions = buildShoppingSuggestions(
    [...items.filter((item) => !item.done), ...history],
    cards,
    6,
  );
  const frequent = suggestions.filter((suggestion) => suggestion.reason === "frequent");
  const missing = suggestions.filter((suggestion) => suggestion.reason === "ingredient");
  // W6 P11: Kosten je Einkauf erfassen (nur offene Einträge, ruhiger Block unten).
  const offeneMitBetrag = canWrite
    ? await prisma.shoppingItem.findMany({
        where: { deletedAt: null, done: false },
        select: { id: true, name: true, costCents: true },
        orderBy: { createdAt: "desc" },
        take: 12,
      })
    : [];

  return (
    <DetailPage
      title="Einkauf"
      icon="list"
      nav={navFor(viewer.role)}
      activeHref="/einkauf"
      back={{ href: "/", label: "Heute" }}
    >
      <section className="hero">
        <p className="eyebrow">Einkauf</p>
        <h1 className="hero__title"><Icon name="list" size={28} /> Was fehlt?</h1>
      </section>

      {params.fehler ? <Fehler title="Das hat nicht geklappt." text={params.fehler.slice(0, 160)} /> : null}

      {canWrite ? (
      <form action={addShoppingItemAction} className="shopnow__add">
        <input
          name="name"
          className="shopnow__input"
          placeholder="Was?"
          maxLength={80}
          required
          autoComplete="off"
          aria-label="Was?"
        />
        <input
          name="quantity"
          className="shopnow__input shopnow__input--qty"
          placeholder="Menge"
          maxLength={40}
          autoComplete="off"
          aria-label="Menge"
        />
        <select name="category" className="shopnow__select" defaultValue="Vorrat" aria-label="Kategorie">
          {SHOPPING_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <PrimaerKnopf type="submit" className="shopnow__addbtn">
          <Icon name="plus" size={18} /> Hinzufügen
        </PrimaerKnopf>
      </form>
      ) : null}

      {canWrite && frequent.length > 0 ? (
        <section className="shopnow__suggestions" aria-label="Oft gekauft">
          <span className="shopnow__suggestion-label">Oft gekauft</span>
          {frequent.map((suggestion) => (
            <form key={suggestion.name} action={addShoppingSuggestionAction}>
              <input type="hidden" name="name" value={suggestion.name} />
              <button type="submit" className="shopnow__chip">
                + {suggestion.name}
              </button>
            </form>
          ))}
        </section>
      ) : null}

      {canWrite && missing.length > 0 ? (
        <section className="shopnow__suggestions" aria-label="Fehlt für den Wochenplan">
          <span className="shopnow__suggestion-label">Fehlt</span>
          {missing.map((suggestion) => (
            <form key={suggestion.name} action={addMealIngredientAction}>
              <input type="hidden" name="ingredientId" value={suggestion.ingredientId ?? ""} />
              <input type="hidden" name="name" value={suggestion.name} />
              <input type="hidden" name="category" value="Vorrat" />
              <button type="submit" className="shopnow__chip">
                + {suggestion.name}
              </button>
            </form>
          ))}
        </section>
      ) : null}

      {cards.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="plate" size={20} /> Wochenplan</h2>
            <span className="review__label">
              KW {weekKeyOf(todayKey()).split("-W")[1]}
            </span>
          </div>
          <ul className="mealcards">
            {cards.map((card) => {
              const progress = mealProgress(card, [...items, ...history]);
              return (
                <li key={card.id} className={progress.complete ? "mealcard is-done" : "mealcard"}>
                  <div className="mealcard__head">
                    <span className="mealcard__title"><Icon name="plate" size={18} /> {card.title}</span>
                    <span className="mealcard__state">
                      {progress.complete
                        ? "Zutaten gekauft"
                        : `${progress.bought} von ${progress.total} Zutaten`}
                    </span>
                  </div>
                  <Fortschritt
                    value={progress.bought}
                    max={progress.total}
                    label={progress.complete ? "Zutaten gekauft" : "Zutaten"}
                    tone={progress.complete ? "success" : "brass"}
                  />
                  {!progress.complete && progress.missing.length > 0 ? (
                    <p className="mealcard__missing">
                      Fehlt: {progress.missing.map((ingredient) => ingredient.name).join(", ")}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Karte>
      ) : null}

      {canWrite ? (
      <details className="shopnow__newmeal">
        <summary>Essenskarte</summary>
        <form action={addMealCardAction} className="shopnow__mealform">
          <input
            name="title"
            className="shopnow__input"
            placeholder="Gericht"
            maxLength={80}
            required
            aria-label="Gericht"
          />
          <input
            name="ingredients"
            className="shopnow__input"
            placeholder="Zutaten, durch Komma getrennt"
            maxLength={400}
            required
            aria-label="Zutaten"
          />
          <SekundaerKnopf type="submit">
            Eintragen
          </SekundaerKnopf>
        </form>
      </details>
      ) : null}

      {items.length === 0 ? (
        <Karte as="section">
          <Leer
            title={canWrite ? "Die Einkaufsliste ist leer." : "Noch nichts auf der Liste."}
            text={
              canWrite
                ? "Trag oben ein, was fehlt. Danach kannst du Dinge abhaken oder Vorschläge übernehmen."
                : "Sobald jemand etwas einträgt, erscheint es hier."
            }
            symbol="list"
            action={
              canWrite ? undefined : <SekundaerKnopf href="/">Zur Übersicht</SekundaerKnopf>
            }
          />
        </Karte>
      ) : (
        <ShoppingBoard items={items} readOnly={!canWrite} />
      )}

      {canWrite && offeneMitBetrag.length > 0 ? (
        <details className="shopnow__newmeal" data-einkauf-kosten>
          <summary>Kosten</summary>
          <div className="shopnow__mealform">
            {offeneMitBetrag.map((eintrag) => (
              <AusgabenBetrag
                key={eintrag.id}
                art="einkauf"
                id={eintrag.id}
                titel={eintrag.name}
                cents={eintrag.costCents}
              />
            ))}
            <p className="shopnow__hint">
              <a href="/ausgaben">Zur Ausgabenübersicht</a>
            </p>
          </div>
        </details>
      ) : null}
    </DetailPage>
  );
}
