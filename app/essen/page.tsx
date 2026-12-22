import Link from "next/link";
import type { Metadata } from "next";
import EssenPager from "@/components/essen/EssenPager";
import EssenShell from "@/components/essen/EssenShell";
import EssenWeekBand, { type BandDay } from "@/components/essen/EssenWeekBand";
import KistenRegal from "@/components/essen/KistenRegal";
import { MealBudgetTeaser } from "@/components/essen/BudgetPhone";
import { loadMealBudgetCard } from "@/lib/taler/store";
import { prisma } from "@/lib/db";
import { startOfIsoWeek, todayKey, weekKeyOf, weekdayShort } from "@/lib/date";
import { weekDates } from "@/lib/wochenpack/recipes";
import { STAGE_BY_ID } from "@/lib/wochenpack/stages";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { lockWeekPackAction } from "@/lib/wochenpack/actions";
import { essenWeekView, type CatalogueDish } from "@/lib/wochenpack/essenWeek";
import { estimateWeekCost } from "@/lib/wochenpack/prices";
import { loadCookStreak } from "@/lib/wochenpack/streak";
import { euroLabel } from "@/lib/settings/model";
import { getTodayWeather } from "@/lib/weather/today";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Essen · HausBoard" };

function shortDish(name: string): string {
  const first = name.split(/[\s–—-]+/)[0] ?? name;
  return first.length > 8 ? `${first.slice(0, 7)}…` : first;
}

export default async function EssenPage({
  searchParams,
}: {
  searchParams: Promise<{ zutaten?: string }>;
}) {
  const params = await searchParams;
  const day = todayKey();
  const weekKey = weekKeyOf(day);
  const startsOn = startOfIsoWeek(day);
  const [{ active, boxes, balance, freeSlots, multiPack, weekCards }, peopleCount, weather, streak] =
    await Promise.all([
      loadShelf(weekKey),
      prisma.person.count({ where: { active: true, role: { in: ["ADMIN", "FAMILY"] } } }),
      getTodayWeather(),
      loadCookStreak(day),
    ]);
  // Ohne aktives Pack keine leere Seite: echte Gerichte aus der Speisekarte zeigen.
  let catalogueRecipes: CatalogueDish[] = [];
  let recipeTotal = 0;
  if (!active) {
    [catalogueRecipes, recipeTotal] = await Promise.all([
      prisma.recipe.findMany({
        take: 7,
        orderBy: [{ name: "asc" }],
        select: { id: true, name: true, group: true, timeMinutes: true },
      }),
      prisma.recipe.count(),
    ]);
  }
  const weekView = essenWeekView({
    active: Boolean(active),
    weekFull: freeSlots === 0,
    cardCount: weekCards.length,
    recipes: catalogueRecipes,
    totalRecipes: recipeTotal,
  });
  const budgetCard = await loadMealBudgetCard(day);
  const dates = weekDates(startsOn);
  const cardsByDay = new Map(weekCards.map((card) => [card.dayIndex, card]));
  const days: BandDay[] = dates.map((date, index) => {
    const card = cardsByDay.get(index);
    return {
      index,
      label: weekdayShort(date),
      date: date.slice(8, 10) + ".",
      cardId: card?.id ?? null,
      boxId: card?.boxId ?? null,
      title: card?.recipe.name ?? null,
      short: card ? shortDish(card.recipe.name) : null,
      stage: card ? STAGE_BY_ID[card.stage].word : null,
      color: card ? STAGE_BY_ID[card.stage].color : null,
    };
  });
  const cost = estimateWeekCost(
    weekCards.map((card) => card.recipe),
    peopleCount,
  );
  const weekFull = freeSlots === 0;
  const action =
    !active || !weekFull ? (
      <Link href="/essen/kisten">
        {active ? "Weiterziehen" : "Alltagskiste öffnen"}
      </Link>
    ) : active.lockedAt ? (
      <Link href="/essen/einkauf">Zum Einkauf</Link>
    ) : (
      <form action={lockWeekPackAction}>
        <input type="hidden" name="weekKey" value={active.weekKey} />
        <input type="hidden" name="boxId" value={active.boxId} />
        <button type="submit">Woche festlegen</button>
      </form>
    );

  return (
    <EssenShell
      title="Essen"
      sentence={
        active
          ? "Sieben Tage, drei Kisten. Erst ziehen, dann tauschen, am Ende festlegen."
          : undefined
      }
      week={weekKey.split("-W")[1]}
      action={action}
    >
      <EssenPager
        pages={[
          {
            label: "Woche",
            content: (
              <>
      <section className="ess__block" aria-labelledby="ess-week-title">
        <div className="ess__blockhead">
          <div>
            <p className="ess__kicker">Diese Woche</p>
            <h2 className="ess__blocktitle" id="ess-week-title">
              {weekView.title}
            </h2>
          </div>
        </div>
        {weekCards.length > 0 ? (
          <EssenWeekBand
            days={days}
            editable
            note={multiPack ? "Tauschen gilt innerhalb der Kiste." : undefined}
          />
        ) : null}
        {weekView.mode === "catalogue" ? (
          <ul className="ess__dishes" aria-label="Gerichte aus der Speisekarte">
            {weekView.dishes.map((dish) => (
              <li key={dish.id} className="ess__dish">
                <span className="ess__dishname">{dish.name}</span>
                <span className="ess__dishmeta">
                  {dish.group}
                  {dish.timeMinutes !== null ? ` · ${dish.timeMinutes} Min.` : ""}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
              </>
            ),
          },
          {
            label: "Kisten",
            content: boxes.length > 0 ? (
              <KistenRegal boxes={boxes.slice(0, 2)} balance={balance} freeSlots={freeSlots} />
            ) : null,
          },
          {
            label: "Duell",
            content: (
              <>
      {boxes.length > 2 ? (
        <KistenRegal boxes={boxes.slice(2)} balance={balance} freeSlots={freeSlots} bare />
      ) : null}

      {params.zutaten ? (
        <p className="ess__notice" role="status">
          Woche festgelegt. {params.zutaten} Zutaten liegen in der Einkaufsliste.
        </p>
      ) : null}

      {weekCards.length > 0 ? (
        <section className="ess__block ess__block--duel" aria-labelledby="ess-duel-title">
        <div className="ess__blockhead">
          <div>
            <p className="ess__kicker">Koch-Duell</p>
            <h2 className="ess__blocktitle" id="ess-duel-title">
              Zwei ziehen, einer gewinnt.
            </h2>
          </div>
          <Link className="ess__action" href="/essen/duell">
            Zum Duell
          </Link>
        </div>
        <p className="ess__dueltext">
          Eine Kiste, zwei verdeckte Karten. Höhere Stufe gewinnt, bei gleicher
          Stufe die kürzere Kochzeit. Kein Taler im Einsatz.
        </p>
        </section>
      ) : null}

      {weekCards.length > 0 ? (
      <footer className="ess__sum">
        <span>
          diese Woche geschätzt {euroLabel(cost.cents)}
        </span>
        <span aria-hidden>·</span>
        <span>{euroLabel(cost.perPersonCents)} pro Person</span>
        <span aria-hidden>·</span>
        <span>{peopleCount} Personen</span>
        <Link href="/essen/budget">Budget</Link>
        <Link href="/essen/sammlung">Sammlung</Link>
        <Link href="/packs/sammlung">Packs</Link>
        <Link href="/essen/einkauf">Einkauf ansehen</Link>
      </footer>
      ) : null}
              </>
            ),
          },
          {
            label: "Budget",
            content: (
              <MealBudgetTeaser
                summary={{
                  spentCents: budgetCard.spentCents,
                  budgetCents: budgetCard.budgetCents,
                  savedCents: budgetCard.savedCents,
                  goalCents: budgetCard.goalCents,
                  goalPercent: budgetCard.goalPercent,
                  hasEntries: budgetCard.hasEntries,
                  hasBudget: budgetCard.hasBudget,
                }}
                weekKey={budgetCard.weekKey}
                from={budgetCard.from}
                to={budgetCard.to}
              />
            ),
          },
        ]}
      />
    </EssenShell>
  );
}
