import type { Metadata } from "next";
import CookbookList from "@/components/kochbuch/CookbookList";
import { Icon, Leer, Leiste, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { requirePerson } from "@/lib/auth";
import { COOK_FILTERS, loadCookbook, type CookFilter } from "@/lib/kochbuch/cookbook";
import { serverS } from "@/lib/i18n/seite";
import { testDialogAus } from "@/lib/test/dialoge";
import "@/components/packs/dishsheet.css";
import "./kochbuch.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Kochbuch · Essen · HausBoard" };

type Search = { gruppe?: string; filter?: string; q?: string; seite?: string; test_dialog?: string | string[] };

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
  const { s } = await serverS();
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
  // W9 P3: Nur für Prüfläufe (HAUSBOARD_TEST_DIALOGE=1) öffnet ?test_dialog=dish|missing ein Blatt.
  const testDialog = testDialogAus(params.test_dialog, ["dish", "missing"]);

  const filterItems = COOK_FILTERS.map((filter) => ({
    id: filter.id,
    label: `${s(filter.label)} (${
      filter.id === "kann" ? view.cookableCount : filter.id === "fehlt" ? view.missingCount : view.total
    })`,
    href: hrefFor({ group: view.group, filter: filter.id, query: view.query }),
  }));

  const tabItems = [
    {
      id: "alle",
      label: `${s("Alle")} (${view.total})`,
      href: hrefFor({ filter: view.filter, query: view.query }),
    },
    ...view.categories.map((category) => ({
      id: category.id,
      label: `${s(category.label)} (${category.count})`,
      href: hrefFor({ group: category.id, filter: view.filter, query: view.query }),
    })),
  ];

  return (
    <main className="koch">
      <header className="koch__head">
        <SekundaerKnopf href="/essen" className="koch__backbtn">
          <Icon name="chevron-left" size={18} /> {s("Essen")}
        </SekundaerKnopf>
        <div className="koch__headtext">
          <p className="koch__kicker">{s("Kochbuch")}</p>
          <h1 className="koch__title">
            <Icon name="book" size={24} /> {s("Was kann ich kochen?")}
          </h1>
        </div>
        <p className="koch__count">
          <strong>{view.cookableCount}</strong> {s("von")} {view.total}
        </p>
      </header>

      <form className="koch__search" action="/essen/sammlung" method="get">
        {view.group !== "alle" ? <input type="hidden" name="gruppe" value={view.group} /> : null}
        {view.filter !== "kann" ? <input type="hidden" name="filter" value={view.filter} /> : null}
        <label className="koch__searchlabel" htmlFor="koch-q">
          {s("Gericht suchen")}
        </label>
        <div className="koch__searchrow">
          <input
            id="koch-q"
            name="q"
            defaultValue={view.query}
            placeholder={s("Name eingeben")}
            maxLength={80}
            autoComplete="off"
          />
          <PrimaerKnopf type="submit">
            <Icon name="search" size={18} /> {s("Suchen")}
          </PrimaerKnopf>
          {view.query ? (
            <SekundaerKnopf href={hrefFor({ group: view.group, filter: view.filter })}>
              <Icon name="close" size={18} /> {s("Zurücksetzen")}
            </SekundaerKnopf>
          ) : null}
        </div>
      </form>

      <Leiste
        ariaLabel={s("Filter")}
        className="koch__filters"
        value={view.filter}
        items={filterItems}
      />

      <div className="koch__listwrap">
        {emptyStock ? (
          <Leer
            title={s("Noch kein Bestand.")}
            text={s("Trag ein, was im Haus ist. Dann zeigt das Kochbuch, was du sofort kochen kannst.")}
            symbol="chest"
            action={
              <PrimaerKnopf href="/einkauf">
                <Icon name="list" size={18} /> {s("Zum Einkauf")}
              </PrimaerKnopf>
            }
          />
        ) : view.rows.length === 0 ? (
          <Leer
            title={s("Kein Gericht passt.")}
            text={
              view.query
                ? s("Nichts gefunden für „{q}“.", { q: view.query })
                : view.filter === "kann"
                  ? s("Für keins reicht der Bestand gerade. Zeig, was fehlt.")
                  : s("In dieser Kategorie ist noch nichts.")
            }
            symbol="search"
            action={
              <PrimaerKnopf href={hrefFor({ group: view.group, filter: "alles" })}>
                <Icon name="grid" size={18} /> {s("Alles zeigen")}
              </PrimaerKnopf>
            }
          />
        ) : (
          <>
            <p className="koch__hint" role="status">
              <Icon name="plate" size={16} /> {view.shown} {view.shown === 1 ? s("Gericht") : s("Gerichte")}
              {view.group !== "alle"
                ? s(" in {gruppe}", {
                    gruppe: s(view.categories.find((entry) => entry.id === view.group)?.label ?? "dieser Gruppe"),
                  })
                : ""}
              {view.query ? s(" für „{q}“", { q: view.query }) : ""}
            </p>
            <CookbookList rows={view.rows} testDialog={testDialog} />
            {view.pages > 1 ? (
              <nav className="koch__pages" aria-label={s("Seiten")}>
                {view.page > 1 ? (
                  <SekundaerKnopf
                    href={hrefFor({ group: view.group, filter: view.filter, query: view.query, page: view.page - 1 })}
                  >
                    <Icon name="chevron-left" size={18} /> {s("Zurück")}
                  </SekundaerKnopf>
                ) : (
                  <span className="hb-btn hb-btn--secondary" aria-disabled="true">
                    <Icon name="chevron-left" size={18} /> {s("Zurück")}
                  </span>
                )}
                <span>
                  {s("Seite {a} von {b}", { a: view.page, b: view.pages })}
                </span>
                {view.page < view.pages ? (
                  <SekundaerKnopf
                    href={hrefFor({ group: view.group, filter: view.filter, query: view.query, page: view.page + 1 })}
                  >
                    {s("Weiter")} <Icon name="chevron-right" size={18} />
                  </SekundaerKnopf>
                ) : (
                  <span className="hb-btn hb-btn--secondary" aria-disabled="true">
                    {s("Weiter")} <Icon name="chevron-right" size={18} />
                  </span>
                )}
              </nav>
            ) : null}
          </>
        )}
      </div>

      <Leiste ariaLabel={s("Kategorien")} className="koch__tabs" value={view.group} items={tabItems} />
    </main>
  );
}
