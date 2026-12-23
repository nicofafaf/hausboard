import Link from "next/link";
import { formatEuro, type WeekTalerReview } from "@/lib/taler/woche";
import type { TalerWeekView } from "@/lib/taler/store";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon } from "@/components/ui/hb";

function shortDate(dayKey: string): string {
  return `${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
}

function tvHint(review: WeekTalerReview): string {
  if (!review.hasEntries) return TV_EMPTY.budgetEntries;
  if (!review.hasBudget) return TV_EMPTY.sonntagBudget;
  if (review.savedCents >= review.goalCents) return "Ziel erreicht: mindestens 50 Euro gespart.";
  if (review.totalSpentCents >= review.budgetCents) return "Wochenbudget aufgebraucht.";
  return `Noch ${formatEuro(review.goalCents - review.savedCents)} bis zum Ziel.`;
}

/** Budget und Wochenrückblick am TV: groß, ruhig, ohne Scrollen. */
export default function BudgetTv({ view }: { view: TalerWeekView }) {
  const review = view.current;
  const previous = view.previous;
  const barWidth = Math.max(0, Math.min(100, review.goalPercent));

  return (
    <main className="budtv tvframe" aria-label="Essensbudget und Wochenrückblick am TV">
      <TvFace topic="budget" />
      <header className="budtv__top tvframe__head">
        <span className="budtv__brand"><Icon name="budget" size={32} variant="filled" /> HausBoard</span>
        <span className="budtv__week">
          Woche {view.weekKey} · {shortDate(view.from)}–{shortDate(view.to)}
        </span>
        <TvClock />
        <Link className="budtv__back" href="/tv">
          Zurück
        </Link>
      </header>

      <div className="budtv__grid">
        <section className="budtv__panel budtv__panel--budget" aria-labelledby="budtv-budget-title">
          <p className="budtv__kicker"><Icon name="coin" size={24} /> Essensbudget</p>
          <h1 className="budtv__title" id="budtv-budget-title">
            Diese Woche ausgegeben
          </h1>
          <p className="budtv__amount">{formatEuro(review.totalSpentCents)}</p>
          <p className="budtv__saved">
            Gespart: {formatEuro(review.savedCents)} · Ziel mindestens {formatEuro(review.goalCents)}
          </p>
          <div
            className="budtv__bar"
            role="progressbar"
            aria-label="Gespart diese Woche"
            aria-valuemin={0}
            aria-valuemax={review.goalCents}
            aria-valuenow={review.savedCents}
            aria-valuetext={`${formatEuro(review.savedCents)} von ${formatEuro(review.goalCents)}`}
          >
            <span style={{ width: `${barWidth}%` }} />
          </div>
          <p className="budtv__hint">{tvHint(review)}</p>
          <p className="budtv__hint">
            {review.hasBudget
              ? `Wochenbudget: ${formatEuro(review.budgetCents)} · ${review.entryCount} ${review.entryCount === 1 ? "Eintrag" : "Einträge"}`
              : "Wochenbudget am Handy setzen."}
          </p>
        </section>

        <section className="budtv__panel budtv__panel--review" aria-labelledby="budtv-review-title">
          <p className="budtv__kicker"><Icon name="book" size={24} /> Wochenrückblick</p>
          <h2 className="budtv__title" id="budtv-review-title">
            Punkte und Taler
          </h2>
          <ul className="budtv__rows">
            {review.people.map((person) => (
              <li key={person.personId} className="budtv__row">
                <span className="budtv__name">{person.name}</span>
                <span className="budtv__cell">
                  <strong>{person.points}</strong> {person.points === 1 ? "Punkt" : "Punkte"}
                </span>
                <span className="budtv__cell">
                  <strong>{person.taler}</strong> Taler
                </span>
              </li>
            ))}
          </ul>
          <div className="budtv__house">
            <div className="budtv__houseline">
              <span>Haus</span>
              <strong>{review.totalPoints} Punkte</strong>
              <strong>{review.totalTaler} Taler</strong>
            </div>
            <p className="budtv__hint">
              {previous.completed
                ? `Vorwoche ${previous.weekKey}: ${previous.totalCreditedTaler} Taler gutgeschrieben${previous.bonusTaler > 0 ? `, gemeinsamer Bonus +${previous.bonusTaler} Taler` : ", kein gemeinsamer Bonus"}.`
                : "Noch keine Vorwoche gutgeschrieben. Die Gutschrift kommt am Ende der Woche."}
            </p>
            <p className="budtv__hint">{review.bonusSentence}</p>
          </div>
        </section>
      </div>

      <footer className="budtv__foot">
        <span>1 Haushaltspunkt = 2 Taler</span>
        <span aria-hidden>·</span>
        <span>Taler nur aus Haushalt, nie für echtes Geld</span>
        <span aria-hidden>·</span>
        <span>Gesamt {view.balance} Taler</span>
      </footer>
    </main>
  );
}
