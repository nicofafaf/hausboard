import Link from "next/link";
import { Karte } from "@/components/ui/hb";
import { weekdayShort } from "@/lib/date";
import type { WeekPackView } from "@/lib/wochenpack/store";
import { weekDates } from "@/lib/wochenpack/recipes";

export default function WeekMeals({ pack }: { pack: WeekPackView }) {
  const dates = weekDates(pack.startsOn);
  return (
    <Karte as="section" className="wmeals">
      <div className="review__head">
        <h2 className="panel__title">Essen diese Woche</h2>
        <Link className="review__label" href="/woche/pack">
          Pack ansehen
        </Link>
      </div>
      <ol className="wmeals__list">
        {pack.cards.map((card, index) => (
          <li key={card.recipe.id} className="wmeals__row">
            <span className="wmeals__day">{weekdayShort(dates[index])}</span>
            <span className="wmeals__name">{card.recipe.name}</span>
            <span className="wmeals__time">
              {card.recipe.timeMinutes ? `${card.recipe.timeMinutes} Min.` : "—"}
            </span>
          </li>
        ))}
      </ol>
    </Karte>
  );
}
