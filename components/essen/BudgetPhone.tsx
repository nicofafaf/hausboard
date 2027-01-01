"use client";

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
import { Erfolg, Fehler, Fortschritt, Icon, Karte, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

function shortDate(dayKey: string): string {
  return `${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
}

function cardHint(s: (de: string, w?: Record<string, string | number>) => string, summary: {
  hasEntries: boolean;
  hasBudget: boolean;
  budgetCents: number;
  spentCents: number;
  savedCents: number;
  goalCents: number;
}): string {
  if (!summary.hasEntries) {
    return s("Noch keine Ausgabe eingetragen. Trage die erste oben ein.");
  }
  if (!summary.hasBudget) {
    return s("Noch kein Wochenbudget. Trage es unten ein, dann rechnet die Karte.");
  }
  if (summary.spentCents >= summary.budgetCents) {
    return s("Das Wochenbudget ist aufgebraucht. Nichts gespart.");
  }
  if (summary.savedCents >= summary.goalCents) {
    return s("Ziel erreicht: mindestens 50 Euro diese Woche gespart.");
  }
  return s("Noch {x} bis zum Ziel.", { x: formatEuro(summary.goalCents - summary.savedCents) });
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
  const s = sFuer(useSprache());
  return (
    <Karte as="section" className="budgt__card" aria-labelledby="budgt-card-title">
      <p className="budgt__kicker">
        {kicker} · {shortDate(from)}–{shortDate(to)}
      </p>
      <h2 className="budgt__cardtitle" id="budgt-card-title">
        {s("Essensbudget")}
      </h2>
      <p className="budgt__label">{s("Ausgegeben")}</p>
      <p className="budgt__amount">{formatEuro(summary.spentCents)}</p>
      <div className="budgt__goalhead">
        <span>{s("Gespart: {x}", { x: formatEuro(summary.savedCents) })}</span>
        <span>{s("Ziel: mindestens {x}", { x: formatEuro(summary.goalCents) })}</span>
      </div>
      <Fortschritt
        className="budgt__bar"
        value={summary.savedCents}
        max={summary.goalCents}
        label={s("Gespart in {x}", { x: weekKey })}
        tone="brass"
      />
      <p className="budgt__hint">{cardHint(s, summary)}</p>
    </Karte>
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
  const s = sFuer(useSprache());
  return (
    <Karte as="section" className="budgt__teaser" aria-labelledby="budgt-teaser-title">
      <div className="budgt__teaserhead">
        <div>
          <p className="budgt__kicker">{s("Woche {x}", { x: weekKey.split("-W")[1] })}</p>
          <h2 className="ess__blocktitle" id="budgt-teaser-title">
            {s("Essensbudget")}
          </h2>
        </div>
        <span className="budgt__teaseramount">{formatEuro(summary.spentCents)}</span>
      </div>
      <Fortschritt
        className="budgt__bar"
        value={summary.savedCents}
        max={summary.goalCents}
        label={s("Gespart in {x}", { x: weekKey })}
        tone="brass"
      />
      <p className="budgt__hint">
        {s("Gespart: {a} von mindestens {b}.", { a: formatEuro(summary.savedCents), b: formatEuro(summary.goalCents) })}{" "}
        {cardHint(s, summary)}
      </p>
      <div className="budgt__actions">
        <PrimaerKnopf href="/essen/budget">
          <Icon name="budget" size={18} /> {s("Budget öffnen")}
        </PrimaerKnopf>
        <SekundaerKnopf href="/essen/rueckblick">
          <Icon name="book" size={18} /> {s("Wochenrückblick")}
        </SekundaerKnopf>
      </div>
    </Karte>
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
  const s = sFuer(useSprache());
  return (
    <Karte as="section" className="budgt__review" aria-labelledby={`rev-${review.weekKey}`}>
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
          <SekundaerKnopf href={href}>
            <Icon name="calendar" size={18} /> {hrefLabel}
          </SekundaerKnopf>
        ) : null}
      </header>

      <ul className="budgt__rows">
        {review.people.map((person) => (
          <li key={person.personId} className="budgt__row">
            <span className="budgt__rowname">{person.name}</span>
            <span className="budgt__rowcell">
              <strong>{person.points}</strong> {person.points === 1 ? s("Punkt") : s("Punkte")}
            </span>
            <span className="budgt__rowcell">
              <strong>{review.completed ? person.creditedTaler : person.taler}</strong> {s("Taler")}
            </span>
            <span className="budgt__rowmeta">
              {review.completed
                ? s("gutgeschrieben · {x}", { x: s(talerRuleSentence(person.points)) })
                : s("Gutschrift am Montag · {x}", { x: s(talerRuleSentence(person.points)) })}
            </span>
            <span className="budgt__rowmeta">
              {s("Ausgaben eingetragen: {x}", { x: formatEuro(person.spentCents) })}
            </span>
          </li>
        ))}
      </ul>

      <div className="budgt__house" aria-label={s("Fürs Haus")}>
        <div className="budgt__houseline">
          <span>{s("Haus")}</span>
          <strong>{s("{n} Punkte", { n: review.totalPoints })}</strong>
          <strong>{s("{n} Taler", { n: review.totalTaler })}</strong>
        </div>
        <p className="budgt__housemeta">
          {review.completed
            ? s("Gutgeschrieben: {n} Taler{a}.", {
                n: review.totalCreditedTaler,
                a: review.bonusTaler > 0 ? s(" + {n} Taler Bonus", { n: review.bonusTaler }) : s(" · kein Bonus"),
              })
            : s("Rechnerisch {n} Taler, Gutschrift am Montag.{a}", {
                n: review.totalTaler,
                a: review.bonusGranted
                  ? s(" Bonus {n} Taler, wenn alle drei mitmachen.", { n: review.bonusTaler })
                  : s(" Bonus offen."),
              })}
        </p>
        <p className="budgt__housemeta">{s(review.bonusSentence)}</p>
        <p className="budgt__housemeta">
          {s("Ausgegeben {a} · Gespart {b} von {c}", { a: formatEuro(review.totalSpentCents), b: formatEuro(review.savedCents), c: formatEuro(review.goalCents) })}
          {review.hasBudget ? s(" · Budget {x}", { x: formatEuro(review.budgetCents) }) : s(" · kein Budget")}
        </p>
        {showCreditNote && !review.completed ? (
          <p className="budgt__housemeta">{s("Gutschrift am Ende der Woche, einmalig gebucht.")}</p>
        ) : null}
      </div>
    </Karte>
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
  const s = sFuer(useSprache());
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
        <SekundaerKnopf href="/essen" className="budgt__backbtn">
          <Icon name="chevron-left" size={18} /> {s("Essen")}
        </SekundaerKnopf>
        <h1 className="budgt__title"><Icon name="budget" size={24} /> {s("Budget")}</h1>
        <SekundaerKnopf href="/essen/rueckblick" className="budgt__backbtn">
          <Icon name="book" size={18} /> {s("Rückblick")}
        </SekundaerKnopf>
      </div>

      {notice ? <Erfolg title={notice} /> : null}
      {error ? <Fehler title={s("Die Eingabe wurde nicht gespeichert.")} text={error} /> : null}

      <MealBudgetCard
        summary={summary}
        weekKey={view.weekKey}
        from={view.from}
        to={view.to}
      />

      <Karte as="section" className="budgt__section" aria-labelledby="budgt-form-title">
        <p className="budgt__kicker">{s("Ausgabe eintragen")}</p>
        <h2 className="budgt__cardtitle" id="budgt-form-title">
          {s("Was hat Essen gekostet?")}
        </h2>
        <form action={addMealExpenseAction} className="budgt__form">
          <label className="budgt__field">
            <span>{s("Betrag in Euro")}</span>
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
            <span>{s("Datum")}</span>
            <input
              className="budgt__input"
              name="spentOn"
              type="date"
              defaultValue={view.dayKey}
              required
            />
          </label>
          <label className="budgt__field">
            <span>{s("Kurzer Zweck")}</span>
            <input
              className="budgt__input"
              name="purpose"
              maxLength={60}
              autoComplete="off"
              placeholder={s("Wocheneinkauf")}
              required
            />
          </label>
          <PrimaerKnopf type="submit">
            <Icon name="plus" size={18} /> {s("Ausgabe eintragen")}
          </PrimaerKnopf>
        </form>
      </Karte>

      <Karte as="section" className="budgt__section" aria-labelledby="budgt-list-title">
        <p className="budgt__kicker">{s("Diese Woche")}</p>
        <h2 className="budgt__cardtitle" id="budgt-list-title">
          {s("Einträge")}
        </h2>
        {view.expenses.length === 0 ? (
          <p className="budgt__hint">{s("Noch keine Ausgabe eingetragen. Trage die erste oben ein.")}</p>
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
                    <SekundaerKnopf type="submit" className="budgt__deletebtn">
                      <Icon name="trash" size={16} /> {s("Entfernen")}
                    </SekundaerKnopf>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Karte>

      <Karte as="section" className="budgt__section" aria-labelledby="budgt-limit-title">
        <p className="budgt__kicker">{s("Wochenbudget")}</p>
        <h2 className="budgt__cardtitle" id="budgt-limit-title">
          {s("Wovon wird gespart?")}
        </h2>
        <p className="budgt__hint">
          {view.current.hasBudget
            ? s("Gesetzt: {x}. Gespart ist, was übrig bleibt.", { x: formatEuro(view.current.budgetCents) })
            : s("Noch kein Wochenbudget gesetzt. Trage es hier ein.")}
        </p>
        <form action={setMealBudgetAction} className="budgt__form budgt__form--inline">
          <label className="budgt__field">
            <span>{s("Wochenbudget in Euro")}</span>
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
          <PrimaerKnopf type="submit">
            <Icon name="check" size={18} /> {s("Budget speichern")}
          </PrimaerKnopf>
        </form>
      </Karte>

      <Karte as="section" className="budgt__section" aria-labelledby="budgt-credit-title">
        <p className="budgt__kicker">{s("Taler aus Haushalt")}</p>
        <h2 className="budgt__cardtitle" id="budgt-credit-title">
          {s("Wochenbonus")}
        </h2>
        <p className="budgt__hint">
          {view.previous.completed
            ? s("Vorwoche: {n} Taler gutgeschrieben{a}", {
                n: view.previous.totalCreditedTaler,
                a: view.previous.bonusTaler > 0 ? s(", dazu {n} Taler Bonus.", { n: view.previous.bonusTaler }) : s(", kein Bonus."),
              })
            : s("Noch keine abgeschlossene Woche. Die erste Gutschrift kommt am Ende der Woche.")}
        </p>
        <p className="budgt__hint">
          {s("Taler gibt es nur für erledigte Haushaltaufgaben, nie für echtes Geld.")}
        </p>
        <Zahlenanzeige value={view.previous.totalCreditedTaler} label={s("Vorwoche gutgeschrieben")} unit={s("Taler")} />
        <PrimaerKnopf href="/essen/rueckblick">
          <Icon name="book" size={18} /> {s("Rückblick ansehen")}
        </PrimaerKnopf>
      </Karte>
    </div>
  );
}
