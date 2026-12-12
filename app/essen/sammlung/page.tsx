import Link from "next/link";
import type { Metadata } from "next";
import CookbookList from "@/components/kochbuch/CookbookList";
import { requirePerson } from "@/lib/auth";
import { COOK_FILTERS, loadCookbook, type CookFilter } from "@/lib/kochbuch/cookbook";
import "@/components/packs/dishsheet.css";
import "./kochbuch.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kochbuch · Essen · HausBoard" };

type Search = { gruppe?: string; filter?: string; q?: string; seite?: string };

function hrefFor(next: {
  group?: string;
  filter?: CookFilter;
  query?: string;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (next.group && next.group !== "alle") params.set("gruppe", next.group);
  if (next.filter && next.filter !== "kann") params.set("filter", next.filter);
  if (next.query) params.set("q", next.query);
  if (next.page && next.page > 1) params.set("seite", String(next.page));
  const suffix = params.toString();
  return suffix ? `/essen/sammlung?${suffix}` : "/essen/sammlung";
}

/**
 * Kochbuch: was kann ich jetzt kochen. Suche oben, drei Filter, eine Liste je
 * Kategorie, die Kategorien als Reiter unten. Die Liste scrollt, die Seite
 * nicht.
 */
export default async function CookbookPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  await requirePerson();
  const params = await searchParams;
  const page = Number(params.seite ?? "1");
  const view = await loadCookbook({
    group: params.gruppe,
    filter: params.filter,
    query: params.q,
    page: Number.isFinite(page) ? page : 1,
  });
  const emptyStock = view.stock.names.length === 0;

  return (
    <main className="koch">
      <header className="koch__head">
        <Link className="koch__back" href="/essen">
          <span aria-hidden>‹</span> Essen
        </Link>
        <div className="koch__headtext">
          <p className="koch__kicker">Kochbuch</p>
          <h1 className="koch__title">Was kann ich kochen?</h1>
        </div>
        <p className="koch__count">
          <strong>{view.cookableCount}</strong> von {view.total}
        </p>
      </header>

      <form className="koch__search" action="/essen/sammlung" method="get">
        {view.group !== "alle" ? <input type="hidden" name="gruppe" value={view.group} /> : null}
        {view.filter !== "kann" ? <input type="hidden" name="filter" value={view.filter} /> : null}
        <label className="koch__searchlabel" htmlFor="koch-q">
          Gericht suchen
        </label>
        <div className="koch__searchrow">
          <input
            id="koch-q"
            name="q"
            defaultValue={view.query}
            placeholder="Name eingeben"
            maxLength={80}
            autoComplete="off"
          />
          <button type="submit">Suchen</button>
          {view.query ? <Link href={hrefFor({ group: view.group, filter: view.filter })}>Zurücksetzen</Link> : null}
        </div>
      </form>

      <div className="koch__filters" role="group" aria-label="Filter">
        {COOK_FILTERS.map((filter) => (
          <Link
            key={filter.id}
            className={`koch__chip${view.filter === filter.id ? " is-active" : ""}`}
            href={hrefFor({ group: view.group, filter: filter.id, query: view.query })}
            aria-current={view.filter === filter.id ? "page" : undefined}
          >
            {filter.label}
            <small>
              {filter.id === "kann"
                ? view.cookableCount
                : filter.id === "fehlt"
                  ? view.missingCount
                  : view.total}
            </small>
          </Link>
        ))}
      </div>

      <div className="koch__listwrap">
        {emptyStock ? (
          <section className="koch__note">
            <h2>Noch kein Bestand.</h2>
            <p>
              Trag ein, was im Haus ist. Dann zeigt das Kochbuch, was du sofort kochen kannst.
            </p>
            <Link className="koch__primary" href="/einkauf">
              Zum Einkauf
            </Link>
          </section>
        ) : view.rows.length === 0 ? (
          <section className="koch__note">
            <h2>Kein Gericht passt.</h2>
            <p>
              {view.query
                ? `Nichts gefunden für „${view.query}“.`
                : view.filter === "kann"
                  ? "Für keins reicht der Bestand gerade. Zeig, was fehlt."
                  : "In dieser Kategorie ist noch nichts."}
            </p>
            <Link className="koch__primary" href={hrefFor({ group: view.group, filter: "alles" })}>
              Alles zeigen
            </Link>
          </section>
        ) : (
          <>
            <p className="koch__hint" role="status">
              {view.shown} {view.shown === 1 ? "Gericht" : "Gerichte"}
              {view.group !== "alle"
                ? ` in ${view.categories.find((entry) => entry.id === view.group)?.label ?? "dieser Gruppe"}`
                : ""}
              {view.query ? ` für „${view.query}“` : ""}
            </p>
            <CookbookList rows={view.rows} />
            {view.pages > 1 ? (
              <nav className="koch__pages" aria-label="Seiten">
                {view.page > 1 ? (
                  <Link href={hrefFor({ group: view.group, filter: view.filter, query: view.query, page: view.page - 1 })}>
                    ‹ Zurück
                  </Link>
                ) : (
                  <span>‹ Zurück</span>
                )}
                <span>
                  Seite {view.page} von {view.pages}
                </span>
                {view.page < view.pages ? (
                  <Link href={hrefFor({ group: view.group, filter: view.filter, query: view.query, page: view.page + 1 })}>
                    Weiter ›
                  </Link>
                ) : (
                  <span>Weiter ›</span>
                )}
              </nav>
            ) : null}
          </>
        )}
      </div>

      <nav className="koch__tabs" aria-label="Kategorien">
        <Link
          className={`koch__tab${view.group === "alle" ? " is-active" : ""}`}
          href={hrefFor({ filter: view.filter, query: view.query })}
          aria-current={view.group === "alle" ? "page" : undefined}
        >
          Alle
          <small>{view.total}</small>
        </Link>
        {view.categories.map((category) => (
          <Link
            key={category.id}
            className={`koch__tab${view.group === category.id ? " is-active" : ""}`}
            href={hrefFor({ group: category.id, filter: view.filter, query: view.query })}
            aria-current={view.group === category.id ? "page" : undefined}
          >
            {category.label}
            <small>{category.count}</small>
          </Link>
        ))}
      </nav>
    </main>
  );
}
