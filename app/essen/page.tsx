import Link from "next/link";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import { loadMealBudgetCard, loadTalerWeek } from "@/lib/taler/store";
import { todayKey, weekKeyOf } from "@/lib/date";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { lockWeekPackAction } from "@/lib/wochenpack/actions";
import { euroLabel } from "@/lib/settings/model";
import { budgetCardState, rueckblickState, wochenpackState } from "@/lib/essen/cards";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen · HausBoard" };

/** Essen: drei Karten – Wochenpack, Budget, Rückblick. Je eine Zeile, eine Aktion. */
export default async function EssenPage() {
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const [{ active, boxes, weekCards, freeSlots, weekFull }, budgetCard, taler] = await Promise.all([
    loadShelf(weekKey),
    loadMealBudgetCard(day),
    loadTalerWeek(day),
  ]);

  const activeBox = active ? boxes.find((entry) => entry.box.id === active.boxId) : null;
  const weekState = wochenpackState({
    active: Boolean(active),
    locked: Boolean(active?.lockedAt),
    weekFull,
    revealedCount: weekCards.length,
    boxLabel: activeBox?.box.label ?? null,
  });
  const budgetState = budgetCardState({
    spentLabel: euroLabel(budgetCard.spentCents),
    savedLabel: euroLabel(budgetCard.savedCents),
    hasBudget: budgetCard.hasBudget,
  });
  const reviewState = rueckblickState(
    taler.current.people.map((person) => ({ name: person.name, points: person.points })),
  );

  const weekAction =
    !active || !weekFull ? (
      <Link className="eh__btn" href="/essen/kisten">
        {active ? "Weiterziehen" : "Kiste öffnen"}
      </Link>
    ) : active.lockedAt ? (
      <Link className="eh__btn" href="/essen/einkauf">
        Zum Einkauf
      </Link>
    ) : (
      <form action={lockWeekPackAction}>
        <input type="hidden" name="weekKey" value={active.weekKey} />
        <input type="hidden" name="boxId" value={active.boxId} />
        <button className="eh__btn" type="submit">
          Woche festlegen
        </button>
      </form>
    );

  return (
    <EssenShell title="Essen" week={weekKey.split("-W")[1]}>
      <div className="eh">
        <div className="eh__grid">
          <article className="eh__card" aria-labelledby="eh-week-title">
            <p className="eh__kicker">Wochenpack</p>
            <h2 className="eh__title" id="eh-week-title">
              Wochenpack
            </h2>
            <p className="eh__state">{weekState}</p>
            <div className="eh__action">{weekAction}</div>
          </article>

          <article className="eh__card" aria-labelledby="eh-budget-title">
            <p className="eh__kicker">Budget</p>
            <h2 className="eh__title" id="eh-budget-title">
              Budget
            </h2>
            <p className="eh__state">{budgetState}</p>
            <div className="eh__action">
              <Link className="eh__btn" href="/essen/budget">
                Budget öffnen
              </Link>
            </div>
          </article>

          <article className="eh__card" aria-labelledby="eh-review-title">
            <p className="eh__kicker">Rückblick</p>
            <h2 className="eh__title" id="eh-review-title">
              Rückblick
            </h2>
            <p className="eh__state">{reviewState}</p>
            <div className="eh__action">
              <Link className="eh__btn" href="/essen/rueckblick">
                Rückblick öffnen
              </Link>
            </div>
          </article>
        </div>

        <nav className="eh__more" aria-label="Weitere Essensseiten">
          <Link href="/essen/kisten/staffel">Kistenstaffel</Link>
          <Link href="/packs">Packs</Link>
          <Link href="/essen/sammlung">Sammlung</Link>
        </nav>
      </div>
    </EssenShell>
  );
}
