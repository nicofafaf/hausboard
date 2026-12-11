import Link from "next/link";
import type { Metadata } from "next";
import EssenShell from "@/components/essen/EssenShell";
import EssenWeekBand, { type BandDay } from "@/components/essen/EssenWeekBand";
import KistenRegal from "@/components/essen/KistenRegal";
import { prisma } from "@/lib/db";
import { startOfIsoWeek, todayKey, weekKeyOf, weekdayShort } from "@/lib/date";
import { weekDates } from "@/lib/wochenpack/recipes";
import { STAGE_BY_ID } from "@/lib/wochenpack/stages";
import { loadShelf } from "@/lib/wochenpack/shelf";
import { lockWeekPackAction } from "@/lib/wochenpack/actions";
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
  const [{ active, boxes, balance, freeSlots, activeFull, weekCards }, peopleCount, weather, streak] =
    await Promise.all([
      loadShelf(weekKey),
      prisma.person.count({ where: { active: true, role: { in: ["ADMIN", "FAMILY"] } } }),
      getTodayWeather(),
      loadCookStreak(day),
    ]);
  const dates = weekDates(startsOn);
  const revealedCards = (active?.cards ?? []).filter(
    (card) => card.drawIndex < (active?.revealedCount ?? 0),
  );
  const cardsByDay = new Map(revealedCards.map((card) => [card.dayIndex, card]));
  const days: BandDay[] = dates.map((date, index) => {
    const card = cardsByDay.get(index);
    return {
      index,
      label: weekdayShort(date),
      date: date.slice(8, 10) + ".",
      cardId: card?.id ?? null,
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
  const revealed = active?.revealedCount ?? 0;

  return (
    <EssenShell
      title="Essen"
      sentence="Sieben Tage, drei Kisten. Erst ziehen, dann tauschen, am Ende festlegen."
      week={weekKey.split("-W")[1]}
    >
      {params.zutaten ? (
        <p className="ess__notice" role="status">
          Woche festgelegt. {params.zutaten} Zutaten liegen in der Einkaufsliste.
        </p>
      ) : null}

      <section className="ess__block" aria-labelledby="ess-week-title">
        <div className="ess__blockhead">
          <div>
            <p className="ess__kicker">Diese Woche</p>
            <h2 className="ess__blocktitle" id="ess-week-title">
              {active
                ? activeFull
                  ? "Die Woche steht."
                  : `${revealed} von ${active.cards.length} Gerichten.`
                : "Noch kein Gericht."}
            </h2>
          </div>
          {!active || !activeFull ? (
            <Link className="ess__action" href="/essen/kisten">
              {active ? "Weiterziehen" : "Alltagskiste öffnen"}
            </Link>
          ) : active.lockedAt ? (
            <Link className="ess__action" href="/essen/einkauf">
              Zum Einkauf
            </Link>
          ) : (
            <form action={lockWeekPackAction}>
              <input type="hidden" name="weekKey" value={active.weekKey} />
              <input type="hidden" name="boxId" value={active.boxId} />
              <button type="submit" className="ess__action">
                Woche festlegen
              </button>
            </form>
          )}
        </div>
        <EssenWeekBand days={days} editable={Boolean(active && revealed > 0)} />
        <div className="ess__facts">
          {weather ? (
            <span>
              Heute: {weather.label}, {weather.temperatureC} °C.
            </span>
          ) : null}
          <span>
            Serie:{" "}
            {streak > 0
              ? `${streak} ${streak === 1 ? "Woche" : "Wochen"} in Folge gekocht`
              : "noch keine"}
          </span>
        </div>
      </section>

      <KistenRegal boxes={boxes} balance={balance} freeSlots={freeSlots} />

      <footer className="ess__sum">
        <span>
          diese Woche geschätzt {euroLabel(cost.cents)}
        </span>
        <span aria-hidden>·</span>
        <span>{euroLabel(cost.perPersonCents)} pro Person</span>
        <span aria-hidden>·</span>
        <span>{peopleCount} Personen</span>
        <Link href="/essen/sammlung">Sammlung</Link>
        <Link href="/essen/einkauf">Einkauf ansehen</Link>
      </footer>
    </EssenShell>
  );
}
