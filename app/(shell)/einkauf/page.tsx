import { cookies } from "next/headers";
import DetailPage from "@/components/shell/DetailPage";
import ShoppingBoard, { type BoardTexte } from "@/components/shopping/ShoppingBoard";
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
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import { kategorieName } from "@/lib/i18n/ui";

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
  // W7 P2: Sprache aus dem eigenen Cookie; Vorgabe Deutsch.
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
  const boardTexte: BoardTexte = {
    ariaListe: tr("board.ariaListe"),
    hinweis: tr("board.hinweis"),
    allesErledigt: tr("board.allesErledigt"),
    nochNichts: tr("board.nochNichts"),
    allesText: tr("board.allesText"),
    leerText: tr("board.leerText"),
    dringend: tr("board.dringend"),
    erledigt1: tr("board.erledigt1"),
    erledigtN: tr("board.erledigtN"),
    aufraeumen: tr("board.aufraeumen"),
    geloescht: tr("board.geloescht"),
    rueckgaengig: tr("board.rueckgaengig"),
    ariaErledigt: tr("board.ariaErledigt"),
    ariaOeffnen: tr("board.ariaOeffnen"),
    zaehlerLeer: tr("board.zaehlerLeer"),
    zaehler: tr("board.zaehler"),
  };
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
      title={tr("einkauf.titel")}
      icon="list"
      nav={navFor(viewer.role)}
      activeHref="/einkauf"
      back={{ href: "/", label: tr("start.titel") }}
    >
      <section className="hero">
        <p className="eyebrow">{tr("einkauf.titel")}</p>
        <h1 className="hero__title"><Icon name="list" size={28} /> {tr("einkauf.frage")}</h1>
      </section>

      {params.fehler ? <Fehler title={tr("einkauf.fehlerTitel")} text={params.fehler.slice(0, 160)} /> : null}

      {canWrite ? (
      <form action={addShoppingItemAction} className="shopnow__add">
        <input
          name="name"
          className="shopnow__input"
          placeholder={tr("einkauf.was")}
          maxLength={80}
          required
          autoComplete="off"
          aria-label={tr("einkauf.was")}
        />
        <input
          name="quantity"
          className="shopnow__input shopnow__input--qty"
          placeholder={tr("einkauf.menge")}
          maxLength={40}
          autoComplete="off"
          aria-label={tr("einkauf.menge")}
        />
        <select name="category" className="shopnow__select" defaultValue="Vorrat" aria-label={tr("einkauf.kategorie")}>
          {SHOPPING_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {kategorieName(sprache, category)}
            </option>
          ))}
        </select>
        <PrimaerKnopf type="submit" className="shopnow__addbtn">
          <Icon name="plus" size={18} /> {tr("einkauf.hinzufuegen")}
        </PrimaerKnopf>
      </form>
      ) : null}

      {canWrite && frequent.length > 0 ? (
        <section className="shopnow__suggestions" aria-label={tr("einkauf.oftGekauft")}>
          <span className="shopnow__suggestion-label">{tr("einkauf.oftGekauft")}</span>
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
        <section className="shopnow__suggestions" aria-label={tr("einkauf.fehltAria")}>
          <span className="shopnow__suggestion-label">{tr("einkauf.fehlt")}</span>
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
            <h2 className="panel__title"><Icon name="plate" size={20} /> {tr("einkauf.wochenplan")}</h2>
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
                        ? tr("einkauf.zutatenGekauft")
                        : tr("einkauf.zutatenVon", { b: progress.bought, t: progress.total })}
                    </span>
                  </div>
                  <Fortschritt
                    value={progress.bought}
                    max={progress.total}
                    label={progress.complete ? tr("einkauf.zutatenGekauft") : tr("einkauf.zutaten")}
                    tone={progress.complete ? "success" : "brass"}
                  />
                  {!progress.complete && progress.missing.length > 0 ? (
                    <p className="mealcard__missing">
                      {tr("einkauf.fehltListe", { liste: progress.missing.map((ingredient) => ingredient.name).join(", ") })}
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
        <summary>{tr("einkauf.essenskarte")}</summary>
        <form action={addMealCardAction} className="shopnow__mealform">
          <input
            name="title"
            className="shopnow__input"
            placeholder={tr("einkauf.gericht")}
            maxLength={80}
            required
            aria-label={tr("einkauf.gericht")}
          />
          <input
            name="ingredients"
            className="shopnow__input"
            placeholder={tr("einkauf.zutatenFeld")}
            maxLength={400}
            required
            aria-label={tr("einkauf.zutaten")}
          />
          <SekundaerKnopf type="submit">
            {tr("einkauf.eintragen")}
          </SekundaerKnopf>
        </form>
      </details>
      ) : null}

      {items.length === 0 ? (
        <Karte as="section">
          <Leer
            title={canWrite ? tr("einkauf.leerTitel") : tr("einkauf.leerTitelRead")}
            text={canWrite ? tr("einkauf.leerText") : tr("einkauf.leerTextRead")}
            symbol="list"
            action={
              canWrite ? undefined : <SekundaerKnopf href="/">{tr("einkauf.zurUebersicht")}</SekundaerKnopf>
            }
          />
        </Karte>
      ) : (
        <ShoppingBoard items={items} readOnly={!canWrite} texte={boardTexte} />
      )}

      {canWrite && offeneMitBetrag.length > 0 ? (
        <details className="shopnow__newmeal" data-einkauf-kosten>
          <summary>{tr("einkauf.kosten")}</summary>
          <div className="shopnow__mealform">
            {offeneMitBetrag.map((eintrag) => (
              <AusgabenBetrag
                key={eintrag.id}
                art="einkauf"
                id={eintrag.id}
                titel={eintrag.name}
                sprache={sprache}
                cents={eintrag.costCents}
              />
            ))}
            <p className="shopnow__hint">
              <a href="/ausgaben">{tr("einkauf.zurAusgaben")}</a>
            </p>
          </div>
        </details>
      ) : null}
    </DetailPage>
  );
}
