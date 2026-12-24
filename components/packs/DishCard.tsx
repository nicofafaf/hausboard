import DishArt from "./DishArt";
import { Icon, type IconName } from "@/components/ui/hb";
import { cardIngredients, lookForCard, type PackCardView } from "@/lib/packs/cards";
import { DISH_CATEGORIES } from "@/lib/packs/teller";
import { PACK_TIER_BY_ID, type PackTier } from "@/lib/packs/tiers";
import {
  CARD_STATE_LABEL,
  cardPoints,
  cardStateOf,
  cardTaler,
  type CardState,
} from "@/lib/packs/value";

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

const TIER_WORD: Record<PackTier, string> = {
  bronze: "Bronze",
  silber: "Silber",
  gold: "Gold",
  prisma: "Prisma",
};

const TIER_ICON: Record<PackTier, IconName> = {
  bronze: "box",
  silber: "star",
  gold: "trophy",
  prisma: "key",
};

const STATE_ICON: Record<CardState, IconName> = {
  neu: "plus",
  doppelt: "copy",
  gesperrt: "lock",
};

/**
 * Eine Karte im Markenstil: Rahmen, Fläche, Stufenband mit Symbol, Tellerbild,
 * Name, Stufe, Wert und Zustand (neu, gesperrt, doppelt) liegen klar
 * übereinander. Handy und TV nutzen dieselbe Komponente, nur größer.
 */
export default function DishCard({
  card,
  variant = "band",
  state: stateProp,
  locked,
}: {
  card: PackCardView;
  variant?: "band" | "fan" | "sheet";
  state?: CardState;
  locked?: boolean;
}) {
  const look = lookForCard(card);
  const tier = PACK_TIER_BY_ID[card.tier];
  const maxIngredients = variant === "fan" ? 2 : 3;
  const ingredients = cardIngredients(card);
  const name = variant === "fan" ? weicheTrennung(card.name) : { text: card.name, lines: 1 };
  const state = stateProp ?? cardStateOf(card, locked);
  const points = cardPoints(card.tier, state);
  const taler = cardTaler(card.tier, state);
  const lockedNow = state === "gesperrt";

  return (
    <article
      className={`dishcard dishcard--${card.tier} dishcard--${variant} is-${state}`}
      data-tier={card.tier}
      data-state={state}
      aria-label={`${card.name}, Stufe ${TIER_WORD[card.tier]}, ${CARD_STATE_LABEL[state]}, ${points} Punkte`}
    >
      <span className="dishcard__frame" aria-hidden />
      <span className="dishcard__surface" aria-hidden />
      <div className="dishcard__band">
        <span className="dishcard__bandmark">
          <Icon name={TIER_ICON[card.tier]} size={16} />
          <span>{tier.mark} · {TIER_WORD[card.tier]}</span>
        </span>
        <span className="dishcard__bandvalue">{points} P</span>
      </div>
      <div className="dishcard__art">
        <DishArt look={look} title={card.name} />
        {lockedNow ? (
          <span className="dishcard__lock" aria-hidden>
            <Icon name="lock" size={28} />
          </span>
        ) : null}
      </div>
      <div className="dishcard__body">
        <div className="dishcard__top">
          <span className="dishcard__tier">
            {tier.mark} · {TIER_WORD[card.tier]}
          </span>
          <span className={`dishcard__flag is-${state}`}>
            <Icon name={STATE_ICON[state]} size={14} />
            {CARD_STATE_LABEL[state]}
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
        <span className="dishcard__value">
          <Icon name="coin" size={14} />
          <span>{points} {(points === 1 ? "Punkt" : "Punkte")}</span>
          <span className="dishcard__talers">{taler} Taler</span>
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
