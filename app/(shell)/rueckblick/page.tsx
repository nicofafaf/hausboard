import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { requireHouseholdPage } from "@/lib/auth";
import { AREA_NAV } from "@/lib/shell/nav";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import { addDays, endOfIsoWeek, formatWeekRange, startOfIsoWeek, todayKey, weekKeyOf } from "@/lib/date";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";
import { BOXES } from "@/lib/wochenpack/stages";
import { listWeekPacks } from "@/lib/wochenpack/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "Wochenrückblick · HausBoard" };

/** Zahlen der Woche, ein Satz Fazit, sonst nichts. */
export default async function ReviewPage() {
  await requireHouseholdPage();
  const dayKey = todayKey();
  const previousWeekKey = weekKeyOf(addDays(startOfIsoWeek(dayKey), -7));
  const [snapshot, allMealPacks] = await Promise.all([
    loadSnapshot(dayKey),
    Promise.all([listWeekPacks(previousWeekKey), listWeekPacks(weekKeyOf(dayKey))]),
  ]);
  const mealPacks = allMealPacks.flat();
  const summary = buildWeekSummary({
    dayKey,
    people: snapshot.people,
    tasks: buildTaskViews(snapshot),
    completions: snapshot.completions,
    jokers: await listJokersBetween(startOfIsoWeek(dayKey), endOfIsoWeek(dayKey)),
  });

  return (
    <DetailPage
      title="Rückblick"
      context={<p className="stage__day">{summary.weekKey}</p>}
      nav={AREA_NAV}
      activeHref="/woche"
      back={{ href: "/woche" }}
      action={<Link href="/woche">Woche</Link>}
    >
      <section className="rev">
        <p className="eyebrow">Woche {summary.weekKey}</p>
        <h1 className="rev__title">Wochenrückblick</h1>
        <p className="rev__range">{formatWeekRange(dayKey)}</p>
        <div className="weekwin__links">
          <Link className="btn btn--quiet" href="/tv/rueckblick">
            Am TV
          </Link>
        </div>
      </section>

      <section className="revstats" aria-label="Zahlen der Woche">
        <div className="revstat">
          <span className="revstat__value">{summary.totalPoints}</span>
          <span className="revstat__label">Punkte</span>
        </div>
        <div className="revstat">
          <span className="revstat__value">{summary.totalCount}</span>
          <span className="revstat__label">erledigt</span>
        </div>
        <div className="revstat">
          <span className="revstat__value">{summary.jokers}</span>
          <span className="revstat__label">Joker</span>
        </div>
        <div className="revstat">
          <span className="revstat__value">{summary.activeDays}</span>
          <span className="revstat__label">aktive Tage</span>
        </div>
      </section>

      {mealPacks.length > 0 ? (
        <section className="panel">
          <div className="review__head">
            <h2 className="panel__title">Essen</h2>
            <span className="review__label">Züge bis Sonntag 23:59</span>
          </div>
          <ul className="revleft">
            {mealPacks.map((pack) => {
              const label = BOXES.find((box) => box.id === pack.boxId)?.label ?? "Kiste";
              const dishes = pack.cards
                .filter((card) => card.drawIndex < pack.revealedCount)
                .map((card) => card.recipe.name);
              return (
                <li key={pack.id} className="revleft__row">
                  <span>
                    <strong>{label}</strong> · {pack.weekKey.split("-W")[1]}
                    {" · "}
                    {dishes.length > 0 ? dishes.join(", ") : "noch keine Züge"}
                  </span>
                  <span className="revleft__count">{pack.revealedCount}/7</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">Punkte je Person</h2>
          <span className="review__label">{summary.weekKey}</span>
        </div>
        <ul className="revpeople">
          {summary.people.map((person) => (
            <li key={person.personId} className="revpeople__row">
              <span className="revpeople__name">{person.name}</span>
              <span className="revpeople__points">{person.points}</span>
              <span className="revpeople__meta">{person.count} erledigt</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">{summary.bestDay ? "Bester Tag" : "Tag"}</h2>
          <span className="review__label">
            {summary.bestDay ? summary.bestDay.label : "keine Einträge"}
          </span>
        </div>
        <p className="rev__best">
          {summary.bestDay
            ? `${summary.bestDay.count} ${summary.bestDay.count === 1 ? "Erledigung" : "Erledigungen"} an diesem Tag.`
            : "Noch kein Tag mit Einträgen."}
        </p>
      </section>

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">Liegen geblieben</h2>
          <span className="review__label">{summary.left.length}</span>
        </div>
        {summary.left.length === 0 ? (
          <p className="empty">Nichts liegen geblieben.</p>
        ) : (
          <ul className="revleft">
            {summary.left.map((entry) => (
              <li key={entry.title} className="revleft__row">
                <span>{entry.title}</span>
                <span className="revleft__count">{entry.count}×</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="rev__fazit">{summary.message}</p>
    </DetailPage>
  );
}
