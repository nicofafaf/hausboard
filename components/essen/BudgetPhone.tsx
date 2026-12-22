import Link from "next/link";
import {
  addMealExpenseAction,
  deleteMealExpenseAction,
  setMealBudgetAction,
} from "@/lib/taler/actions";
import {
  formatEuro,
  talerRuleSentence,
  type MealBudgetSummary,
  type WeekTalerReview,
} from "@/lib/taler/woche";
import type { TalerWeekView } from "@/lib/taler/store";

function shortDate(dayKey: string): string {
  return `${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
}

function cardHint(summary: {
  hasEntries: boolean;
  hasBudget: boolean;
  budgetCents: number;
  spentCents: number;
  savedCents: number;
  goalCents: number;
}): string {
  if (!summary.hasEntries) {
    return "Noch keine Ausgabe eingetragen. Die Karte zeigt ehrlich 0 an.";
  }
  if (!summary.hasBudget) {
    return "Wochenbudget festlegen, dann rechnet die Karte das Gesparte.";
  }
  if (summary.spentCents >= summary.budgetCents) {
    return "Das Wochenbudget ist aufgebraucht. Nichts gespart.";
  }
  if (summary.savedCents >= summary.goalCents) {
    return "Ziel erreicht: mindestens 50 Euro diese Woche gespart.";
  }
  return `Noch ${formatEuro(summary.goalCents - summary.savedCents)} bis zum Ziel.`;
}

/** Die Budgetkarte: ausgegeben, gespart, Zielbalken in Messing. */
export function MealBudgetCard({
  summary,
  weekKey,
  from,
  to,
  kicker = "Diese Woche",
}: {
  summary: MealBudgetSummary;
  weekKey: string;
  from: string;
  to: string;
  kicker?: string;
}) {
  return (
    <section className="budgt__card" aria-labelledby="budgt-card-title">
      <p className="budgt__kicker">
        {kicker} · {shortDate(from)}–{shortDate(to)}
      </p>
      <h2 className="budgt__cardtitle" id="budgt-card-title">
        Essensbudget
      </h2>
      <p className="budgt__label">Ausgegeben</p>
      <p className="budgt__amount">{formatEuro(summary.spentCents)}</p>
      <div className="budgt__goalhead">
        <span>Gespart: {formatEuro(summary.savedCents)}</span>
        <span>Ziel: mindestens {formatEuro(summary.goalCents)}</span>
      </div>
      <div
        className="budgt__bar"
        role="progressbar"
        aria-label={`Gespart in ${weekKey}`}
        aria-valuemin={0}
        aria-valuemax={summary.goalCents}
        aria-valuenow={summary.savedCents}
        aria-valuetext={`${formatEuro(summary.savedCents)} von ${formatEuro(summary.goalCents)}`}
      >
        <span style={{ width: `${summary.goalPercent}%` }} />
      </div>
      <p className="budgt__hint">{cardHint(summary)}</p>
    </section>
  );
}

/** Kompakte Karte für den Essenbereich: nur zeigen, was wirklich da ist. */
export function MealBudgetTeaser({
  summary,
  weekKey,
  from,
  to,
}: {
  summary: MealBudgetSummary;
  weekKey: string;
  from: string;
  to: string;
}) {
  return (
    <section className="budgt__teaser" aria-labelledby="budgt-teaser-title">
      <div className="budgt__teaserhead">
        <div>
          <p className="budgt__kicker">Woche {weekKey.split("-W")[1]}</p>
          <h2 className="ess__blocktitle" id="budgt-teaser-title">
            Essensbudget
          </h2>
        </div>
        <span className="budgt__teaseramount">{formatEuro(summary.spentCents)}</span>
      </div>
      <div
        className="budgt__bar"
        role="progressbar"
        aria-label={`Gespart in ${weekKey}`}
        aria-valuemin={0}
        aria-valuemax={summary.goalCents}
        aria-valuenow={summary.savedCents}
        aria-valuetext={`${formatEuro(summary.savedCents)} von ${formatEuro(summary.goalCents)}`}
      >
        <span style={{ width: `${summary.goalPercent}%` }} />
      </div>
      <p className="budgt__hint">
        Gespart: {formatEuro(summary.savedCents)} von mindestens {formatEuro(summary.goalCents)}.{" "}
        {cardHint(summary)}
      </p>
      <div className="budgt__actions">
        <Link className="budgt__primary" href="/essen/budget">
          Budget öffnen
        </Link>
        <Link className="budgt__secondary" href="/essen/rueckblick">
          Wochenrückblick
        </Link>
      </div>
    </section>
  );
}

/** Wochenrückblick-Tabelle: je Person und fürs Haus. */
export function WeekTalerTable({
  review,
  heading,
  href,
  hrefLabel,
  showCreditNote = false,
}: {
  review: WeekTalerReview;
  heading: string;
  href?: string;
  hrefLabel?: string;
  showCreditNote?: boolean;
}) {
  return (
    <section className="budgt__review" aria-labelledby={`rev-${review.weekKey}`}>
      <header className="budgt__reviewhead">
        <div>
          <p className="budgt__kicker">
            {shortDate(review.from)}–{shortDate(review.to)}
          </p>
          <h2 className="budgt__cardtitle" id={`rev-${review.weekKey}`}>
            {heading}
          </h2>
        </div>
        {href && hrefLabel ? (
          <Link className="budgt__secondary" href={href}>
            {hrefLabel}
          </Link>
        ) : null}
      </header>

      <ul className="budgt__rows">
        {review.people.map((person) => (
          <li key={person.personId} className="budgt__row">
            <span className="budgt__rowname">{person.name}</span>
            <span className="budgt__rowcell">
              <strong>{person.points}</strong> {person.points === 1 ? "Punkt" : "Punkte"}
            </span>
            <span className="budgt__rowcell">
              <strong>{review.completed ? person.creditedTaler : person.taler}</strong> Taler
            </span>
            <span className="budgt__rowmeta">
              {review.completed
                ? `gutgeschrieben · ${talerRuleSentence(person.points)}`
                : `Gutschrift am Montag · ${talerRuleSentence(person.points)}`}
            </span>
            <span className="budgt__rowmeta">
              Ausgaben eingetragen: {formatEuro(person.spentCents)}
            </span>
          </li>
        ))}
      </ul>

      <div className="budgt__house" aria-label="Fürs Haus">
        <div className="budgt__houseline">
          <span>Haus</span>
          <strong>{review.totalPoints} Punkte</strong>
          <strong>{review.totalTaler} Taler</strong>
        </div>
        <p className="budgt__housemeta">
          {review.completed
            ? `Gutgeschrieben: ${review.totalCreditedTaler} Taler${review.bonusTaler > 0 ? ` + ${review.bonusTaler} Taler gemeinsamer Bonus` : " · kein gemeinsamer Bonus"}.`
            : `Rechnerisch ${review.totalTaler} Taler, Gutschrift am Montag. ${review.bonusGranted ? `Gemeinsamer Bonus ${review.bonusTaler} Taler, wenn alle drei ihren Anteil halten.` : "Gemeinsamer Bonus noch offen."}`}
        </p>
        <p className="budgt__housemeta">{review.bonusSentence}</p>
        <p className="budgt__housemeta">
          Ausgegeben: {formatEuro(review.totalSpentCents)} · Gespart: {formatEuro(review.savedCents)} von mindestens{" "}
          {formatEuro(review.goalCents)}
          {review.hasBudget ? ` (Wochenbudget ${formatEuro(review.budgetCents)})` : " (kein Wochenbudget gesetzt)"}
        </p>
        {showCreditNote && !review.completed ? (
          <p className="budgt__housemeta">
            Die Gutschrift für diese Woche entsteht am Ende der Woche und wird einmalig gebucht.
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Komplette Budgetseite am Handy: Karte, Ausgaben eintragen, Einträge, Budget. */
export default function BudgetPhone({
  view,
  error,
  notice,
}: {
  view: TalerWeekView;
  error?: string | null;
  notice?: string | null;
}) {
  const review = view.current;
  const summary: MealBudgetSummary = {
    spentCents: review.totalSpentCents,
    budgetCents: review.budgetCents,
    savedCents: review.savedCents,
    goalCents: review.goalCents,
    goalPercent: review.goalPercent,
    hasEntries: review.hasEntries,
    hasBudget: review.hasBudget,
  };

  return (
    <div className="budgt">
      <div className="budgt__top">
        <Link className="budgt__back" href="/essen">
          <span aria-hidden>‹</span> Essen
        </Link>
        <h1 className="budgt__title">Budget</h1>
        <Link className="budgt__back" href="/essen/rueckblick">
          Rückblick
        </Link>
      </div>

      {notice ? (
        <p className="budgt__notice" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="budgt__error" role="alert">
          {error}
        </p>
      ) : null}

      <MealBudgetCard
        summary={summary}
        weekKey={view.weekKey}
        from={view.from}
        to={view.to}
      />

      <section className="budgt__section" aria-labelledby="budgt-form-title">
        <p className="budgt__kicker">Ausgabe eintragen</p>
        <h2 className="budgt__cardtitle" id="budgt-form-title">
          Was hat Essen gekostet?
        </h2>
        <form action={addMealExpenseAction} className="budgt__form">
          <label className="budgt__field">
            <span>Betrag in Euro</span>
            <input
              className="budgt__input"
              name="amount"
              inputMode="decimal"
              autoComplete="off"
              placeholder="12,50"
              required
            />
          </label>
          <label className="budgt__field">
            <span>Datum</span>
            <input
              className="budgt__input"
              name="spentOn"
              type="date"
              defaultValue={view.dayKey}
              required
            />
          </label>
          <label className="budgt__field">
            <span>Kurzer Zweck</span>
            <input
              className="budgt__input"
              name="purpose"
              maxLength={60}
              autoComplete="off"
              placeholder="Wocheneinkauf"
              required
            />
          </label>
          <button className="budgt__primary budgt__submit" type="submit">
            Ausgabe eintragen
          </button>
        </form>
      </section>

      <section className="budgt__section" aria-labelledby="budgt-list-title">
        <p className="budgt__kicker">Diese Woche</p>
        <h2 className="budgt__cardtitle" id="budgt-list-title">
          Einträge
        </h2>
        {view.expenses.length === 0 ? (
          <p className="budgt__hint">Noch keine Ausgabe eingetragen.</p>
        ) : (
          <ul className="budgt__list">
            {view.expenses.map((expense) => (
              <li key={expense.id} className="budgt__item">
                <div className="budgt__itemmain">
                  <span className="budgt__itempurpose">{expense.purpose}</span>
                  <span className="budgt__itemamount">{formatEuro(expense.amountCents)}</span>
                </div>
                <div className="budgt__itemmeta">
                  <span>
                    {shortDate(expense.spentOn)}
                    {expense.personName ? ` · ${expense.personName}` : ""}
                  </span>
                  <form action={deleteMealExpenseAction}>
                    <input type="hidden" name="id" value={expense.id} />
                    <button className="budgt__delete" type="submit">
                      Entfernen
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="budgt__section" aria-labelledby="budgt-limit-title">
        <p className="budgt__kicker">Wochenbudget</p>
        <h2 className="budgt__cardtitle" id="budgt-limit-title">
          Wovon wird gespart?
        </h2>
        <p className="budgt__hint">
          {view.current.hasBudget
            ? `Gesetzt: ${formatEuro(view.current.budgetCents)} für diese Woche. Gespart ist, was am Ende übrig bleibt.`
            : "Noch kein Wochenbudget gesetzt. Ohne Budget bleibt „gespart“ ehrlich 0."}
        </p>
        <form action={setMealBudgetAction} className="budgt__form budgt__form--inline">
          <label className="budgt__field">
            <span>Wochenbudget in Euro</span>
            <input
              className="budgt__input"
              name="budget"
              inputMode="decimal"
              autoComplete="off"
              placeholder="150"
              defaultValue={view.current.hasBudget ? String(view.current.budgetCents / 100).replace(".", ",") : ""}
              required
            />
          </label>
          <button className="budgt__primary budgt__submit" type="submit">
            Budget speichern
          </button>
        </form>
      </section>

      <section className="budgt__section" aria-labelledby="budgt-credit-title">
        <p className="budgt__kicker">Taler aus Haushalt</p>
        <h2 className="budgt__cardtitle" id="budgt-credit-title">
          Wochenbonus
        </h2>
        <p className="budgt__hint">
          {view.previous.completed
            ? `Vorwoche ${view.previous.weekKey}: ${view.previous.totalCreditedTaler} Taler gutgeschrieben${view.previous.bonusTaler > 0 ? `, dazu ${view.previous.bonusTaler} Taler gemeinsamer Bonus.` : ", kein gemeinsamer Bonus."}`
            : "Noch keine abgeschlossene Woche gebucht."}
        </p>
        <p className="budgt__hint">
          Taler gibt es nur für erledigte Aufgaben im Haushalt, nie für echtes Geld. 1 Punkt = 2 Taler.
        </p>
        <Link className="budgt__primary budgt__reviewlink" href="/essen/rueckblick">
          Wochenrückblick ansehen
        </Link>
      </section>
    </div>
  );
}
