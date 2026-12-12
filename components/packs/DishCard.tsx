import DishArt from "./DishArt";
import { lookForCard, type PackCardView } from "@/lib/packs/cards";
import { DISH_CATEGORIES } from "@/lib/packs/teller";
import { PACK_TIER_BY_ID } from "@/lib/packs/tiers";

/**
 * Weiche Trennstellen für lange Gerichtnamen: Der TV zeigt sie bei 28 px
 * in einer schmalen Spalte. Getrennt wird am längsten Kategorie-Wort
 * („Pilzrahm-schnitzel“), sonst in der Mitte; Stücke bleiben unter zehn
 * Zeichen, damit keine Silbe aus der Karte läuft.
 */
function weicheTrennung(name: string): string {
  return name
    .split(" ")
    .map((word) => {
      if (word.length <= 9) return word;
      const lower = word.toLowerCase();
      let cut = 0;
      for (const category of DISH_CATEGORIES) {
        for (const keyword of category.keywords) {
          const at = lower.indexOf(keyword);
          if (keyword.length >= 4 && at >= 3 && at <= word.length - 3) {
            cut = Math.max(cut, at);
          }
        }
      }
      if (cut === 0) cut = Math.ceil(word.length / 2);
      const parts: string[] = [];
      let rest = word;
      let take = cut;
      while (rest.length > 9) {
        parts.push(rest.slice(0, Math.min(take, 9)));
        rest = rest.slice(Math.min(take, 9));
        take = 9;
      }
      parts.push(rest);
      return parts.join("\u00AD");
    })
    .join(" ");
}

const TIER_WORD = {
  bronze: "Bronze",
  silber: "Silber",
  gold: "Gold",
  prisma: "Prisma",
} as const;

/**
 * Eine Karte: Teller groß oben, Name, Kategorie, Seltenheitsband,
 * Zutaten klein, Seriennummer unten. Kein Foto, nur die SVG-Zeichnung.
 */
export default function DishCard({
  card,
  variant = "band",
}: {
  card: PackCardView;
  variant?: "band" | "fan" | "sheet";
}) {
  const look = lookForCard(card);
  const tier = PACK_TIER_BY_ID[card.tier];
  const maxIngredients = variant === "fan" ? 2 : 3;

  return (
    <article
      className={`dishcard dishcard--${card.tier} dishcard--${variant}`}
      data-tier={card.tier}
    >
      <div className="dishcard__art">
        <DishArt look={look} title={card.name} />
      </div>
      <div className="dishcard__body">
        <div className="dishcard__top">
          <span className="dishcard__tier">
            {tier.mark} · {TIER_WORD[card.tier]}
          </span>
          <span className={`dishcard__flag${card.isNew ? " is-new" : ""}`}>
            {card.isNew ? "Neu" : "Duplikat"}
          </span>
        </div>
        <strong className="dishcard__name">
          {variant === "fan" ? weicheTrennung(card.name) : card.name}
        </strong>
        <span className="dishcard__category">{card.category}</span>
        <span className="dishcard__rarity" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
        {card.ingredients.length > 0 ? (
          <ul className="dishcard__ingredients">
            {card.ingredients.slice(0, maxIngredients).map((ingredient, index) => (
              <li key={`${ingredient.name}-${index}`}>
                {ingredient.name}
                {ingredient.quantity ? ` · ${ingredient.quantity}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
        <span className="dishcard__serial">{card.serial}</span>
      </div>
    </article>
  );
}
