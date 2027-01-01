import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import "../essen-budget-fix.css";
import { MealBudgetCard, WeekTalerTable } from "@/components/essen/BudgetPhone";
import { Icon, Karte, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadTalerWeek } from "@/lib/taler/store";
import { serverS } from "@/lib/i18n/seite";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Wochenrückblick · HausBoard" };

/** Wochenrückblick am Handy: Punkte, Taler-Gutschrift, Ausgaben und Gespartes. */
export default async function TalerReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ woche?: string }>;
}) {
  const { s } = await serverS();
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
      title={s("Rückblick")}
      week={weekKeyOf(dayKey).split("-W")[1]}
      back={{ href: "/essen/budget" }}
    >
      <div className="budgtrev">
        <div className="budgt__top">
          <SekundaerKnopf href="/essen/budget" className="budgt__backbtn">
            <Icon name="chevron-left" size={18} /> {s("Budget")}
          </SekundaerKnopf>
          <h1 className="budgt__title">
            <Icon name="book" size={24} /> {s("Rückblick")}
          </h1>
          <span aria-hidden />
        </div>

        <MealBudgetCard
          summary={summary}
          weekKey={review.weekKey}
          from={review.from}
          to={review.to}
          kicker={showPrevious ? s("Vorwoche") : s("Diese Woche")}
        />

        <WeekTalerTable
          review={review}
          heading={showPrevious ? s("Vorwoche abgeschlossen") : s("Diese Woche")}
          href={showPrevious ? "/essen/rueckblick" : "/essen/rueckblick?woche=vorige"}
          hrefLabel={showPrevious ? s("Diese Woche") : s("Vorwoche")}
          showCreditNote
        />

        <Karte as="section" className="budgt__section">
          <p className="budgt__kicker">{s("Taler-Konto")}</p>
          <h2 className="budgt__cardtitle">{s("Stand des Haushalts")}</h2>
          <p className="budgt__hint">
            {s("Taler entstehen nur aus erledigten Haushaltsaufgaben, nie durch echtes Geld. Taler sind ein Bonus obendrauf und kein Ersatz fürs Sparen.")}
          </p>
          <Zahlenanzeige value={view.balance} label={s("Taler-Konto")} unit={s("Taler")} />
        </Karte>
      </div>
    </EssenShell>
  );
}
