import type { Metadata } from "next";
import Link from "next/link";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import PackTv from "@/components/packs/PackTv";
import { loadPackLibrary } from "@/lib/packs/store";
import type { PackCardView } from "@/lib/packs/cards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Packs · TV · HausBoard" };

/** TV-Bühne: zeigt dasselbe Pack, der Riss kommt vom Handy. */
export default async function PackTvPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const params = await searchParams;
  const code = (params.code ?? "").replace(/\D/g, "").slice(0, 4);

  if (code.length !== 4) {
    return (
      <main className="packtv">
        <header className="packtv__head">
          <p className="packtv__kicker">Rezept-Kisten</p>
          <h1 className="packtv__title"><Icon name="tv" size={28} /> TV-Code eingeben</h1>
        </header>
        <form className="packtv__form" method="get">
          <label>
            <span>Code vom Handy</span>
            <input
              name="code"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              required
              aria-label="Vierstelliger TV-Code"
            />
          </label>
          <PrimaerKnopf type="submit">
            <Icon name="link" size={18} /> Verbinden
          </PrimaerKnopf>
        </form>
        <p className="packtv__hint">
          <SekundaerKnopf href="/packs">
            <Icon name="box" size={18} /> Zur Pack-Seite
          </SekundaerKnopf>
        </p>
      </main>
    );
  }

  const library = await loadPackLibrary();
  const fillers: PackCardView[] = library.items.flatMap((item) =>
    item.cards.map((card) => ({
      recipeId: card.recipeId,
      name: card.name,
      stage: card.stage,
      tier: item.tier,
      isNew: false,
      duplicate: true,
      timeMinutes: card.timeMinutes,
      category: card.category,
      categoryId: card.categoryId,
      accent: card.accent,
      garnishIndex: card.garnishIndex,
      hash: card.hash,
      ingredients: [],
      portions: 4,
      serial: card.serial,
    })),
  );

  return <PackTv code={code} fillers={fillers} />;
}
