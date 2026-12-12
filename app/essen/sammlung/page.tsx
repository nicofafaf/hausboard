import Link from "next/link";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import {
  COLLECTION_PAGE_SIZE,
  loadCollection,
  type CollectionCard,
} from "@/lib/wochenpack/collection";
import { STAGE_BY_ID, STAGES } from "@/lib/wochenpack/stages";
import { markRecipeCookedAction } from "@/lib/wochenpack/actions";
import { duelResultText } from "@/lib/wochenpack/duel";
import { recentDuels } from "@/lib/wochenpack/duelStore";
import { todayKey, weekKeyOf } from "@/lib/date";
import "./sammlung.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sammlung · Essen · HausBoard" };

type Search = { stufe?: string; q?: string; seite?: string };

function dateLabel(iso: string | null): string {
  if (!iso) return "noch nie";
  return new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function hrefFor(stage: string, query: string, page: number): string {
  const params = new URLSearchParams();
  if (stage !== "alle") params.set("stufe", stage);
  if (query) params.set("q", query);
  if (page > 1) params.set("seite", String(page));
  const suffix = params.toString();
  return suffix ? `/essen/sammlung?${suffix}` : "/essen/sammlung";
}

function Card({ card }: { card: CollectionCard }) {
  const stage = STAGE_BY_ID[card.stage];
  const ingredients = card.ingredients.slice(0, 12);
  return (
    <details
      className={`samcard${card.seen ? " samcard--seen" : " samcard--unseen"}`}
      style={{ "--stage": stage.color } as React.CSSProperties}
    >
      <summary className="samcard__summary">
        <span className="samcard__top">
          <span className="samcard__stage">{stage.word}</span>
          <span className="samcard__time">
            {card.timeMinutes === null ? "Zeit offen" : `${card.timeMinutes} Min.`}
          </span>
        </span>
        <strong className="samcard__name">{card.name}</strong>
        {card.seen ? (
          <span className="samcard__seen">
            seit {dateLabel(card.firstDrawnAt)} · {card.drawCount}× gezogen ·{" "}
            {card.cookedCount}× gekocht
          </span>
        ) : (
          <span className="samcard__unseenline">Noch nie gezogen</span>
        )}
      </summary>
      <div className="samcard__body">
        <p className="samcard__label">Zutaten</p>
        {ingredients.length ? (
          <ul className="samcard__ingredients">
            {ingredients.map((ingredient, index) => (
              <li key={`${ingredient}-${index}`}>{ingredient}</li>
            ))}
            {card.ingredients.length > ingredients.length ? (
              <li>+ {card.ingredients.length - ingredients.length} weitere</li>
            ) : null}
          </ul>
        ) : (
          <p className="samcard__quiet">Keine Zutaten hinterlegt.</p>
        )}
        {card.tags ? <p className="samcard__tags">{card.tags}</p> : null}
        <form action={markRecipeCookedAction} className="samcard__cooked">
          <input type="hidden" name="recipeId" value={card.recipeId} />
          <button type="submit">Gekocht +1</button>
        </form>
      </div>
    </details>
  );
}

export default async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const params = await searchParams;
  const page = Number(params.seite ?? "1");
  const [view, duels] = await Promise.all([
    loadCollection({
      stage: params.stufe,
      query: params.q,
      page: Number.isFinite(page) ? page : 1,
      pageSize: COLLECTION_PAGE_SIZE,
    }),
    recentDuels(6),
  ]);
  const finishedDuels = duels.filter((entry) => entry.status === "done").slice(0, 3);
  const noCollection = view.seenRecipes === 0 && !view.query && view.stage === "alle";

  return (
    <EssenShell
      title="Sammlung"
      sentence={
        noCollection
          ? undefined
          : "Jedes gezogene Gericht bleibt. Gestrichelte Karten warten noch auf ihre erste Ziehung."
      }
      week={weekKeyOf(todayKey()).split("-W")[1]}
      back={{ href: "/essen" }}
      action={<Link href="/essen">Essen</Link>}
    >
      <section className="sam" aria-label="Gerichtesammlung">
        <div className="sam__head">
          <p className="sam__count">
            <strong>{view.seenRecipes}</strong> von {view.totalRecipes} gezogen
          </p>
          <div className="sam__headlinks">
            <Link href="/essen/kisten">Kisten</Link>
            <Link href="/essen/einkauf">Einkauf</Link>
          </div>
        </div>

        {finishedDuels.length > 0 ? (
          <section className="samduel" aria-label="Koch-Duelle">
            <div className="samduel__head">
              <h2>Koch-Duelle</h2>
              <Link href="/essen/duell">Neues Duell</Link>
            </div>
            <ul>
              {finishedDuels.map((duel) => (
                <li key={duel.id}>
                  <span className="samduel__date">
                    {new Date(duel.createdAt).toLocaleDateString("de-DE", {
                      day: "2-digit",
                      month: "2-digit",
                    })}
                  </span>
                  <div className="samduel__text">
                    <strong>
                      {duel.playerAName} gegen {duel.playerBName}
                    </strong>
                    <span>
                      {duel.cardA?.name} · {duel.cardB?.name}
                    </span>
                  </div>
                  <span className="samduel__result">
                    {duelResultText({
                      outcome: duel.outcome,
                      playerAName: duel.playerAName,
                      playerBName: duel.playerBName,
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {noCollection ? (
          <div className="sam__empty">
            <h2>Noch nichts gezogen.</h2>
            <Link className="sam__primary" href="/essen/kisten">
              Kisten öffnen
            </Link>
          </div>
        ) : (
          <>
        <div className="sam__filters" aria-label="Nach Stufe filtern">
          <Link
            className={`sam__chip${view.stage === "alle" ? " is-active" : ""}`}
            href={hrefFor("alle", view.query, 1)}
            aria-current={view.stage === "alle" ? "page" : undefined}
          >
            Alle
          </Link>
          {STAGES.map((stage) => (
            <Link
              key={stage.id}
              className={`sam__chip${view.stage === stage.id ? " is-active" : ""}`}
              href={hrefFor(stage.id, view.query, 1)}
              aria-current={view.stage === stage.id ? "page" : undefined}
              style={{ "--stage": stage.color } as React.CSSProperties}
            >
              <span className="sam__dot" aria-hidden />
              {stage.word}
              <small>{view.stageCounts[stage.id]}</small>
            </Link>
          ))}
        </div>

        <form className="sam__search" action="/essen/sammlung" method="get">
          {view.stage !== "alle" ? <input type="hidden" name="stufe" value={view.stage} /> : null}
          <label htmlFor="sam-search">Gericht suchen</label>
          <div className="sam__searchrow">
            <input
              id="sam-search"
              name="q"
              defaultValue={view.query}
              placeholder="Name eingeben"
              maxLength={80}
              autoComplete="off"
            />
            <button type="submit">Suchen</button>
            {view.query ? <Link href={hrefFor(view.stage, "", 1)}>Zurücksetzen</Link> : null}
          </div>
        </form>

        <p className="sam__hint" role="status">
          {view.query
            ? `${view.cards.length} Treffer für „${view.query}“`
            : "Gestrichelt heißt: noch nie gezogen. Antippen zeigt Zeit und Zutaten."}
        </p>

        {view.cards.length ? (
          <div className="sam__grid">
            {view.cards.map((card) => (
              <Card key={card.recipeId} card={card} />
            ))}
          </div>
        ) : (
          <div className="sam__empty">
            <h2>Kein Treffer.</h2>
            <Link className="sam__primary" href="/essen/sammlung">
              Alle zeigen
            </Link>
          </div>
        )}

        {view.pages > 1 ? (
          <nav className="sam__pages" aria-label="Seiten">
            {view.page > 1 ? (
              <Link href={hrefFor(view.stage, view.query, view.page - 1)}>‹ Zurück</Link>
            ) : (
              <span>‹ Zurück</span>
            )}
            <span>
              Seite {view.page} von {view.pages}
            </span>
            {view.page < view.pages ? (
              <Link href={hrefFor(view.stage, view.query, view.page + 1)}>Weiter ›</Link>
            ) : (
              <span>Weiter ›</span>
            )}
          </nav>
        ) : null}
          </>
        )}
      </section>
    </EssenShell>
  );
}
