import DishArt from "./DishArt";
import { cardIngredients, lookForCard, type PackCardView } from "@/lib/packs/cards";
import { DISH_CATEGORIES } from "@/lib/packs/teller";
import { PACK_TIER_BY_ID } from "@/lib/packs/tiers";

/**
 * Weiche Trennstellen für lange Gerichtnamen: Der TV zeigt sie bei 28 px
 * in einer schmalen Spalte. Getrennt wird am längsten Kategorie-Wort
 * („Pilzrahm-schnitzel“), sonst in der Mitte. Jedes Stück bleibt unter zwölf
 * Zeichen, damit der Name in zwei Zeilen passt und nicht mit „…“ endet.
 */
function weicheTrennung(name: string): { text: string; lines: number } {
  const pieces: string[] = [];
  for (const word of name.split(" ")) {
    if (word.length <= 10) {
      pieces.push(word);
      continue;
    }
    const lower = word.toLowerCase();
    let cut = 0;
    for (const category of DISH_CATEGORIES) {
      for (const keyword of category.keywords) {
        const at = lower.indexOf(keyword);
        if (keyword.length >= 4 && at >= 4 && at <= 11 && at <= word.length - 3) {
          cut = Math.max(cut, at);
        }
      }
    }
    if (cut === 0) cut = 11;
    pieces.push(`${word.slice(0, cut)}\u00AD${word.slice(cut)}`);
  }

  // Grobe Zeilenschätzung: elf Zeichen je Zeile, Trennstelle zählt mit.
  let lines = 1;
  let used = 0;
  for (const piece of pieces) {
    const width = piece.replace(/\u00AD/g, "").length + (piece.includes("\u00AD") ? 1 : 0);
    if (used === 0) {
      used = width;
    } else if (used + 1 + width <= 11) {
      used += 1 + width;
    } else {
      lines += 1;
      used = width;
    }
  }

  return { text: pieces.join(" "), lines: Math.min(3, lines) };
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
  const ingredients = cardIngredients(card);
  const name = variant === "fan" ? weicheTrennung(card.name) : { text: card.name, lines: 1 };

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
        <strong className={`dishcard__name${name.lines > 2 ? " is-long" : ""}`}>
          {name.text}
        </strong>
        <span className="dishcard__category">{card.category}</span>
        <span className="dishcard__rarity" aria-hidden>
          <i />
          <i />
          <i />
          <i />
        </span>
        <ul className="dishcard__ingredients">
          {ingredients.slice(0, maxIngredients).map((ingredient, index) => (
            <li key={`${ingredient.name}-${index}`}>
              {ingredient.name}
              {ingredient.quantity ? ` · ${ingredient.quantity}` : ""}
            </li>
          ))}
        </ul>
        <span className="dishcard__serial">{card.serial}</span>
      </div>
    </article>
  );
}
