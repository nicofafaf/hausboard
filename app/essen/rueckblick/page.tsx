import Link from "next/link";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import "../essen-budget-fix.css";
import { MealBudgetCard, WeekTalerTable } from "@/components/essen/BudgetPhone";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadTalerWeek } from "@/lib/taler/store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wochenrückblick · HausBoard" };

/** Wochenrückblick am Handy: Punkte, Taler-Gutschrift, Ausgaben und Gespartes. */
export default async function TalerReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ woche?: string }>;
}) {
  const params = await searchParams;
  const dayKey = todayKey();
  const view = await loadTalerWeek(dayKey);
  const showPrevious = params.woche === "vorige";
  const review = showPrevious ? view.previous : view.current;

  const summary = {
    spentCents: review.totalSpentCents,
    budgetCents: review.budgetCents,
    savedCents: review.savedCents,
    goalCents: review.goalCents,
    goalPercent: review.goalPercent,
    hasEntries: review.hasEntries,
    hasBudget: review.hasBudget,
  };

  return (
    <EssenShell
      title="Rückblick"
      week={weekKeyOf(dayKey).split("-W")[1]}
      back={{ href: "/essen/budget" }}
    >
      <div className="budgtrev">
        <div className="budgt__top">
          <Link className="budgt__back" href="/essen/budget">
            <span aria-hidden>‹</span> Budget
          </Link>
          <h1 className="budgt__title">Rückblick</h1>
          <span aria-hidden />
        </div>

        <MealBudgetCard
          summary={summary}
          weekKey={review.weekKey}
          from={review.from}
          to={review.to}
          kicker={showPrevious ? "Vorwoche" : "Diese Woche"}
        />

        <WeekTalerTable
          review={review}
          heading={showPrevious ? "Vorwoche abgeschlossen" : "Diese Woche"}
          href={showPrevious ? "/essen/rueckblick" : "/essen/rueckblick?woche=vorige"}
          hrefLabel={showPrevious ? "Diese Woche" : "Vorwoche"}
          showCreditNote
        />

        <section className="budgt__section">
          <p className="budgt__kicker">Taler-Konto</p>
          <h2 className="budgt__cardtitle">Stand des Haushalts</h2>
          <p className="budgt__hint">
            Taler entstehen nur aus erledigten Haushaltsaufgaben, nie durch echtes Geld.
            Taler sind ein Bonus obendrauf und kein Ersatz fürs Sparen.
          </p>
          <p className="budgt__amount">{view.balance} Taler</p>
        </section>
      </div>
    </EssenShell>
  );
}
