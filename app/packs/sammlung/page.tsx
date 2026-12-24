import type { Metadata } from "next";
import DetailPage from "@/components/shell/DetailPage";
import Welcome from "@/components/ui/Welcome";
import { Icon, Karte, Leer, Leiste, SekundaerKnopf } from "@/components/ui/hb";
import { getViewer } from "@/lib/auth";
import { loadPackCollection } from "@/lib/packs/store";
import { PACK_TIERS, isPackTier } from "@/lib/packs/tiers";
import StufenBand from "@/components/packs/StufenBand";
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

  const tierItems = [
    {
      id: "alle",
      label: `Alle (${view.total})`,
      href: hrefFor("alle"),
    },
    ...PACK_TIERS.map((tier) => ({
      id: tier.id,
      label: `${tier.name} (${view.counts[tier.id] ?? 0})`,
      href: hrefFor(tier.id),
    })),
  ];

  return (
    <DetailPage
      title="Sammlung"
      icon="book"
      context={<p className="stage__day">Packs</p>}
      nav={AREA_NAV}
      activeHref="/packs"
      back={{ href: "/packs" }}
      action={
        <SekundaerKnopf href="/packs">
          <Icon name="box" size={18} /> Packs
        </SekundaerKnopf>
      }
    >
      <Karte as="section" className="sammlung">
        <StufenBand counts={view.counts} active={view.tier} />
        <Leiste
          ariaLabel="Nach Tier filtern"
          className="sammlung__filters"
          value={view.tier}
          items={tierItems}
        />

        <p className="sammlung__count">
          <Icon name="book" size={16} /> {view.entries.length} Gerichte ·{" "}
          {view.entries.filter((entry) => entry.isNew).length} neu in 24 Stunden
        </p>

        {view.entries.length === 0 ? (
          <Leer
            title="Noch keine Karten."
            text="Öffne ein Pack und ziehe deine erste Karte."
            symbol="box"
            action={
              <SekundaerKnopf href="/packs">
                <Icon name="chest" size={18} /> Zu den Packs
              </SekundaerKnopf>
            }
          />
        ) : (
          <ul className="sammlung__list">
            {view.entries.map((entry) => {
              const tier = PACK_TIERS.find((item) => item.id === entry.tier);
              return (
                <li key={entry.recipeId}>
                  <details className={`samsheet samsheet--${entry.tier}${entry.isNew ? " is-new" : ""}`}>
                    <summary className="samsheet__summary">
                      <span className="samsheet__mark" aria-hidden>
                        {tier?.mark}
                      </span>
                      <span className="samsheet__main">
                        <strong className="samsheet__name">
                          <Icon name="plate" size={18} /> {entry.name}
                        </strong>
                        <span className="samsheet__meta">
                          {tier?.name} ·{" "}
                          {entry.timeMinutes === null ? "Zeit offen" : `${entry.timeMinutes} Min.`}
                          {entry.drawCount > 1 ? ` · ${entry.drawCount}× gezogen` : ""}
                        </span>
                      </span>
                      {entry.isNew ? (
                        <span className="samsheet__flag">
                          <Icon name="star" size={14} variant="small" /> neu
                        </span>
                      ) : null}
                    </summary>
                    <div className="samsheet__body">
                      <p className="samsheet__sub">Zutaten</p>
                      <ul className="samsheet__ingredients">
                        {entry.ingredients.map((ingredient) => (
                          <li key={ingredient}>{ingredient}</li>
                        ))}
                      </ul>
                      <p className="samsheet__sub">
                        {tier?.patternWord} · {tier?.finishWord}
                      </p>
                      <SekundaerKnopf href="/einkauf">
                        <Icon name="list" size={18} /> Einkaufsliste
                      </SekundaerKnopf>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </Karte>
    </DetailPage>
  );
}
