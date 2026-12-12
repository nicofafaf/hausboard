import type { Metadata } from "next";
import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { loadPackCollection } from "@/lib/packs/store";
import { PACK_TIERS, isPackTier } from "@/lib/packs/tiers";
import { AREA_NAV } from "@/lib/shell/nav";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Packs · Sammlung · HausBoard" };

function hrefFor(tier: string): string {
  return isPackTier(tier) ? `/packs/sammlung?tier=${tier}` : "/packs/sammlung";
}

/** Sammlung: alle gezogenen Gerichte, Filter nach Tier, neue zuerst. */
export default async function PackCollectionPage({
  searchParams,
}: {
  searchParams: Promise<{ tier?: string }>;
}) {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  const params = await searchParams;
  const view = await loadPackCollection(params.tier ?? null);

  return (
    <DetailPage
      title="Sammlung"
      context={<p className="stage__day">Packs</p>}
      nav={AREA_NAV}
      activeHref="/packs"
      back={{ href: "/packs" }}
      action={<Link href="/packs">Packs</Link>}
    >
      <section className="sammlung">
        <div className="sammlung__filters" role="group" aria-label="Nach Tier filtern">
          <Link className={`sammlung__filter${view.tier === "alle" ? " is-active" : ""}`} href={hrefFor("alle")}>
            Alle <b>{view.total}</b>
          </Link>
          {PACK_TIERS.map((tier) => (
            <Link
              key={tier.id}
              className={`sammlung__filter${view.tier === tier.id ? " is-active" : ""}`}
              data-tier={tier.id}
              href={hrefFor(tier.id)}
            >
              {tier.mark} {tier.name} <b>{view.counts[tier.id] ?? 0}</b>
            </Link>
          ))}
        </div>

        <p className="sammlung__count">
          {view.entries.length} Gerichte · {view.entries.filter((entry) => entry.isNew).length} neu in 24 Stunden
        </p>

        {view.entries.length === 0 ? (
          <p className="sammlung__empty">Noch keine Karten. Öffne ein Pack.</p>
        ) : (
          <ul className="sammlung__list">
            {view.entries.map((entry) => (
              <li key={entry.recipeId}>
                <details className={`samsheet samsheet--${entry.tier}${entry.isNew ? " is-new" : ""}`}>
                  <summary className="samsheet__summary">
                    <span className="samsheet__mark" aria-hidden>
                      {PACK_TIERS.find((tier) => tier.id === entry.tier)?.mark}
                    </span>
                    <span className="samsheet__main">
                      <strong className="samsheet__name">{entry.name}</strong>
                      <span className="samsheet__meta">
                        {PACK_TIERS.find((tier) => tier.id === entry.tier)?.name} ·{" "}
                        {entry.timeMinutes === null ? "Zeit offen" : `${entry.timeMinutes} Min.`}
                        {entry.drawCount > 1 ? ` · ${entry.drawCount}× gezogen` : ""}
                      </span>
                    </span>
                    {entry.isNew ? <span className="samsheet__flag">neu</span> : null}
                  </summary>
                  <div className="samsheet__body">
                    <p className="samsheet__sub">Zutaten</p>
                    <ul className="samsheet__ingredients">
                      {entry.ingredients.map((ingredient) => (
                        <li key={ingredient}>{ingredient}</li>
                      ))}
                    </ul>
                    <p className="samsheet__sub">
                      {PACK_TIERS.find((tier) => tier.id === entry.tier)?.patternWord} ·{" "}
                      {PACK_TIERS.find((tier) => tier.id === entry.tier)?.finishWord}
                    </p>
                    <Link className="btn btn--quiet" href="/einkauf">
                      Einkaufsliste
                    </Link>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DetailPage>
  );
}
