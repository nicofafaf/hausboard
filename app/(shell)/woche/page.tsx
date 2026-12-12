import Link from "next/link";
import TaskCard from "@/components/TaskCard";
import DetailPage from "@/components/shell/DetailPage";
import WeekStartBlock from "@/components/week/WeekStartBlock";
import WeekTv from "@/components/week/WeekTv";
import WeekViewSwitch from "@/components/week/WeekViewSwitch";
import WeekMeals from "@/components/wochenpack/WeekMeals";
import WeekReviewPanel from "@/components/week/WeekReviewPanel";
import { AREA_NAV } from "@/lib/shell/nav";
import { buildTaskViews, buildWeekView } from "@/lib/haushalt/board";
import { buildFourWeeks, buildWeekReview } from "@/lib/haushalt/weekReview";
import { addDays, endOfIsoWeek, startOfIsoWeek, todayKey, weekKeyOf, weekdayShort } from "@/lib/date";
import { buildLoadBalance } from "@/lib/load";
import { buildWeekRanking, winnerNames } from "@/lib/haushalt/weekRanking";
import {
  listJokersBetween,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  countPushSubscriptions,
  loadHistoryEntries,
  loadSnapshot,
} from "@/lib/repo";
import { getWeekPack } from "@/lib/wochenpack/store";
import "../../wochenpack.css";
import { wastePickupsBetween } from "@/lib/haushalt/waste";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import { requireHouseholdPage } from "@/lib/auth";
import { now } from "@/lib/clock";
import { loadWeekStartScreen } from "@/lib/weekStartData";

export const dynamic = "force-dynamic";

export default async function WeekPage({
  searchParams,
}: {
  searchParams: Promise<{ zutaten?: string }>;
}) {
  const viewer = await requireHouseholdPage();
  const viewerId = viewer.personId;
  const params = await searchParams;
  const dayKey = todayKey();
  const mealPack = await getWeekPack(weekKeyOf(dayKey));
  const pushCount = await countPushSubscriptions(viewerId);
  const weekStartScreen = await loadWeekStartScreen(now());
  await ensureWasteTerms({ today: dayKey });
  const snapshot = await loadSnapshot(dayKey);
  const view = buildWeekView(snapshot);
  const people = snapshot.people.filter((person) => person.active);
  const entries = await loadHistoryEntries({
    personId: null,
    from: addDays(startOfIsoWeek(dayKey), -27),
    viewerId,
    limit: 2000,
  });
  const review = buildWeekReview(entries, people, buildTaskViews(snapshot), dayKey);
  const fourWeeks = buildFourWeeks(entries, people, dayKey);
  const balance = buildLoadBalance(entries, people, dayKey);
  const weekStart = startOfIsoWeek(dayKey);
  const weekEnd = endOfIsoWeek(dayKey);
  const ranking = buildWeekRanking(
    people,
    snapshot.completions,
    await listJokersBetween(weekStart, weekEnd),
    dayKey,
  );
  const noWeekPoints = ranking.rows.every((row) => row.points === 0 && row.done === 0);
  const wasteWeek = wastePickupsBetween(
    await listWasteSchedules(),
    weekStart,
    weekEnd,
    dayKey,
    await listWasteConfirmations(weekStart, weekEnd),
    await listWasteExceptions(),
  );

  const normal = (
    <DetailPage
      title="Woche"
      context={<p className="stage__day">{view.rangeLabel}</p>}
      nav={AREA_NAV}
      activeHref="/woche"
      back={{ href: "/" }}
      action={<Link href="/rueckblick">Rückblick</Link>}
    >
      <WeekReviewPanel review={review} weeks={fourWeeks} />

      {weekStartScreen ? <WeekStartBlock view={weekStartScreen} /> : null}

      {params.zutaten ? (
        <p className="notice wpack__notice" role="status">
          {params.zutaten} Zutaten in die Einkaufsliste.{" "}
          <Link href="/einkauf">Ansehen</Link>
        </p>
      ) : null}

      {pushCount === 0 ? (
        <p className="notice wpack__notice">
          Kein Push eingerichtet. <Link href="/einstellungen">Einstellungen</Link>
        </p>
      ) : null}

      {mealPack?.lockedAt ? (
        <WeekMeals pack={mealPack} />
      ) : (
        <section className="panel wmeals">
          <div className="review__head">
            <h2 className="panel__title">Essen diese Woche</h2>
            <Link className="review__label" href="/woche/pack">
              {mealPack ? "Pack festlegen" : "Wochenpack öffnen"}
            </Link>
          </div>
          <p className="empty">
            {mealPack ? "Das Pack liegt bereit." : "Noch kein Pack gezogen."}
          </p>
        </section>
      )}

      <section className="weekwin">
        <p className="eyebrow">Woche {ranking.weekKey}</p>
        <h1 className="weekwin__name">{winnerNames(ranking.winners)}</h1>
        {noWeekPoints ? null : (
          <p className="weekwin__meta">
            {ranking.winners[0]?.points ?? 0} Punkte · {ranking.winners[0]?.done ?? 0} erledigt
            {ranking.tie ? " · Gleichstand" : ""}
          </p>
        )}
        {noWeekPoints ? null : (
          <ol className="weekrank">
            {ranking.rows.map((row, index) => (
              <li
                key={row.personId}
                className={row.points === ranking.winners[0]?.points && row.points > 0 ? "weekrank__row is-leading" : "weekrank__row"}
              >
                <span className="weekrank__place">{index + 1}</span>
                <span className="weekrank__name">{row.name}</span>
                <span className="weekrank__points">{row.points}</span>
                <span className="weekrank__meta">
                  {row.done} erledigt · {row.confirmed} bestätigt
                  {row.jokers > 0 ? ` · ${row.jokers === 1 ? "1 Joker" : `${row.jokers} Joker`}` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
        <div className="weekwin__links">
          <Link className="btn btn--quiet" href="/tv/rueckblick">
            Am TV
          </Link>
        </div>
      </section>

      {wasteWeek.length > 0 ? (
        <section className="panel waste-weekbar">
          <div className="review__head">
            <h2 className="panel__title">Müll diese Woche</h2>
            <span className="review__label">
              {wasteWeek.length === 1 ? "1 Termin" : `${wasteWeek.length} Termine`}
            </span>
          </div>
          <ul className="waste-weekbar__list">
            {wasteWeek.map((pickup) => (
              <li
                key={`${pickup.kind}-${pickup.date}`}
                className={`waste-tone--${pickup.tone}${
                  pickup.date === dayKey || pickup.daysUntil === 1 ? " is-soon" : ""
                }`}
              >
                <span className="waste-weekbar__day">
                  {weekdayShort(pickup.date)} {pickup.date.slice(8, 10)}.
                </span>
                <span className="waste-badge">{pickup.label}</span>
                {pickup.movedFrom ? (
                  <span className="waste-weekbar__note">verschoben</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {balance.totalCount > 0 ? (
        <section className="panel load">
          <div className="review__head">
            <h2 className="panel__title">Gemeinsame Last</h2>
            <span className="review__label">letzte {balance.weeks} Wochen</span>
          </div>
          <p className="review__message">{balance.message}</p>
          <ul className="load__list">
            {balance.people.map((person) => (
              <li key={person.personId} className="load__row">
                <div className="load__head">
                  <span>{person.name}</span>
                  <span className="load__meta">
                    {person.count} erledigt{person.points > 0 ? ` · ${person.points} Punkte` : ""}
                  </span>
                </div>
                <div className="load__bar" aria-hidden>
                  <span style={{ width: `${Math.round(person.share * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {view.totalOpen + view.totalDone > 0 ? (
      <details className="weektasks">
        <summary>
          Alle Aufgaben · {view.totalOpen} offen · {view.totalDone} erledigt
        </summary>
        <div className="columns">
          {view.groups.map((group) => (
          <section key={group.key} className="board">
            <header className="board__head">
              <h2>{group.label}</h2>
              <p>
                {group.openCount} offen · {group.openPoints} Punkte offen · {group.doneCount} erledigt
              </p>
            </header>
            {group.tasks.length === 0 ? (
              <p className="empty">Keine Gemeinschaftsaufgaben diese Woche.</p>
            ) : (
              <div className="cards">
                {group.tasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    people={people}
                    viewerId={viewerId}
                    showArea
                    showDetails={false}
                    showWeek
                  />
                ))}
              </div>
            )}
          </section>
          ))}
        </div>
      </details>
      ) : null}
    </DetailPage>
  );

  const tv = (
    <WeekTv
      view={{
        rangeLabel: view.rangeLabel,
        winner: winnerNames(ranking.winners),
        headline: noWeekPoints
          ? null
          : `${ranking.winners[0]?.points ?? 0} Punkte · ${ranking.winners[0]?.done ?? 0} erledigt${
              ranking.tie ? " · Gleichstand" : ""
            }`,
        meal: mealPack
          ? mealPack.lockedAt
            ? "Festgelegt."
            : `${mealPack.revealedCount} von ${mealPack.cards.length} Gerichten.`
          : "Noch kein Pack gezogen.",
        ranking: ranking.rows.map((row) => ({
          personId: row.personId,
          name: row.name,
          points: row.points,
          done: row.done,
          confirmed: row.confirmed,
          jokers: row.jokers,
        })),
        groups: view.groups.map((group) => ({
          label: group.label,
          openCount: group.openCount,
          doneCount: group.doneCount,
          openPoints: group.openPoints,
        })),
        totalOpen: view.totalOpen,
        totalDone: view.totalDone,
        waste: wasteWeek.map((pickup) => ({
          date: pickup.date,
          day: weekdayShort(pickup.date),
          label: pickup.label,
        })),
        balance: {
          message: balance.message,
          weeks: balance.weeks,
          people: balance.people.map((person) => ({
            personId: person.personId,
            name: person.name,
            count: person.count,
            share: person.share,
          })),
        },
      }}
    />
  );

  return <WeekViewSwitch normal={normal} tv={tv} />;
}
