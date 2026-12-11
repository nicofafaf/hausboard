import TaskCard from "@/components/TaskCard";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import { buildWeekView } from "@/lib/haushalt/board";
import { addDays, endOfIsoWeek, startOfIsoWeek, todayKey, weekdayShort } from "@/lib/date";
import { buildLoadBalance } from "@/lib/load";
import { buildWeekReview } from "@/lib/haushalt/review";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadHistoryEntries,
  loadSnapshot,
} from "@/lib/repo";
import { wastePickupsBetween } from "@/lib/haushalt/waste";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import { requireFamily } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function WeekPage() {
  const viewer = await requireFamily();
  const viewerId = viewer.personId;
  const dayKey = todayKey();
  await ensureWasteTerms({ today: dayKey });
  const snapshot = await loadSnapshot(dayKey);
  const view = buildWeekView(snapshot);
  const people = snapshot.people.filter((person) => person.active);
  const entries = await loadHistoryEntries({
    personId: null,
    from: addDays(startOfIsoWeek(dayKey), -21),
    viewerId,
    limit: 2000,
  });
  const review = buildWeekReview(entries, people, dayKey);
  const balance = buildLoadBalance(entries, people, dayKey);
  const weekStart = startOfIsoWeek(dayKey);
  const weekEnd = endOfIsoWeek(dayKey);
  const wasteWeek = wastePickupsBetween(
    await listWasteSchedules(),
    weekStart,
    weekEnd,
    dayKey,
    await listWasteConfirmations(weekStart, weekEnd),
    await listWasteExceptions(),
  );

  return (
    <DetailPage
      title="Woche"
      context={<p className="stage__day">{view.rangeLabel}</p>}
      nav={AREA_NAV}
      activeHref="/woche"
      back={{ href: "/", label: "Heute" }}
    >
      <section className="hero">
        <p className="eyebrow">Woche {view.weekKey}</p>
        <h1 className="hero__title">{view.rangeLabel}</h1>
        <p className="hero__meta">
          {view.totalOpen} offen · {view.totalOpenPoints} Punkte · {view.totalDone} erledigt ·{" "}
          {view.totalDonePoints} Punkte
        </p>
      </section>

      <section className="panel review">
        <div className="review__head">
          <h2 className="panel__title">Diese Woche</h2>
          <span className="review__label">{review.weekKey}</span>
        </div>
        {review.totalCount > 0 ? (
          <>
            <div className="review__stats">
              <div className="review__stat">
                <span className="review__value">{review.totalCount}</span>
                <span className="review__label">erledigt</span>
              </div>
              <div className="review__stat">
                <span className="review__value">{review.totalPoints}</span>
                <span className="review__label">Punkte</span>
              </div>
              <div className="review__stat">
                <span className="review__value">{review.activeDays}</span>
                <span className="review__label">aktive Tage</span>
              </div>
            </div>
            {review.people.length > 0 ? (
              <div className="review__people">
                {review.people.map((person) => (
                  <span key={person.personId} className="review__person">
                    {person.name} · {person.count}
                    {person.points > 0 ? ` · ${person.points} Punkte` : ""}
                  </span>
                ))}
              </div>
            ) : null}
            {review.highlights.length > 0 ? (
              <ul className="review__highlights">
                {review.highlights.map((highlight) => (
                  <li key={highlight.title}>
                    <strong>{highlight.title}</strong>
                    {highlight.count > 1 ? ` · ${highlight.count}×` : ""} · {highlight.areaName}
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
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

      <section className="panel load">
        <div className="review__head">
          <h2 className="panel__title">Gemeinsame Last</h2>
          <span className="review__label">letzte {balance.weeks} Wochen</span>
        </div>
        <p className="review__message">{balance.message}</p>
        {balance.totalCount > 0 ? (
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
        ) : null}
      </section>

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
    </DetailPage>
  );
}
