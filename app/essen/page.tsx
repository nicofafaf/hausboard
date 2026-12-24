import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import { Icon, Karte, Leiste, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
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
  const weekStateText = wochenpackState({
    active: Boolean(active),
    locked: Boolean(active?.lockedAt),
    weekFull,
    revealedCount: weekCards.length,
    boxLabel: activeBox?.box.label ?? null,
  });
  const budgetStateText = budgetCardState({
    spentLabel: euroLabel(budgetCard.spentCents),
    savedLabel: euroLabel(budgetCard.savedCents),
    hasBudget: budgetCard.hasBudget,
  });
  const reviewStateText = rueckblickState(
    taler.current.people.map((person) => ({ name: person.name, points: person.points })),
  );

  const weekAction =
    !active || !weekFull ? (
      <PrimaerKnopf href="/essen/kisten">
        <Icon name="chest" size={18} /> {active ? "Weiterziehen" : "Kiste öffnen"}
      </PrimaerKnopf>
    ) : active.lockedAt ? (
      <SekundaerKnopf href="/einkauf">
        <Icon name="list" size={18} /> Zum Einkauf
      </SekundaerKnopf>
    ) : (
      <form action={lockWeekPackAction}>
        <input type="hidden" name="weekKey" value={active.weekKey} />
        <input type="hidden" name="boxId" value={active.boxId} />
        <PrimaerKnopf type="submit">
          <Icon name="check" size={18} /> Woche festlegen
        </PrimaerKnopf>
      </form>
    );

  return (
    <EssenShell title="Essen" week={weekKey.split("-W")[1]}>
      <div className="eh">
        <div className="eh__grid">
          <Karte as="article" aria-labelledby="eh-week-title">
            <p className="eh__kicker">Wochenpack</p>
            <h2 className="eh__title" id="eh-week-title">
              <Icon name="box" size={22} /> Wochenpack
            </h2>
            <p className="eh__state">{weekStateText}</p>
            <div className="eh__action">{weekAction}</div>
          </Karte>

          <Karte as="article" aria-labelledby="eh-budget-title">
            <p className="eh__kicker">Budget</p>
            <h2 className="eh__title" id="eh-budget-title">
              <Icon name="budget" size={22} /> Budget
            </h2>
            <p className="eh__state">{budgetStateText}</p>
            <div className="eh__action">
              <SekundaerKnopf href="/essen/budget">
                <Icon name="budget" size={18} /> Budget öffnen
              </SekundaerKnopf>
            </div>
          </Karte>

          <Karte as="article" aria-labelledby="eh-review-title">
            <p className="eh__kicker">Rückblick</p>
            <h2 className="eh__title" id="eh-review-title">
              <Icon name="book" size={22} /> Rückblick
            </h2>
            <p className="eh__state">{reviewStateText}</p>
            <div className="eh__action">
              <SekundaerKnopf href="/essen/rueckblick">
                <Icon name="book" size={18} /> Rückblick öffnen
              </SekundaerKnopf>
            </div>
          </Karte>
        </div>

        <Leiste
          ariaLabel="Weitere Essensseiten"
          className="eh__more"
          value=""
          items={[
            { id: "staffel", label: "Kistenstaffel", href: "/essen/kisten/staffel", symbol: "chest" },
            { id: "packs", label: "Kisten", href: "/essen/kisten", symbol: "box" },
            { id: "sammlung", label: "Sammlung", href: "/essen/sammlung", symbol: "book" },
          ]}
        />
      </div>
    </EssenShell>
  );
}
