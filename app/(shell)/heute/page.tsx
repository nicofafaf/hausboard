import { redirect } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import ReminderCards from "@/components/reminders/ReminderCards";
import ScoreStrip from "@/components/ui/ScoreStrip";
import ShoppingTeaser from "@/components/shopping/ShoppingTeaser";
import WasteTeaser from "@/components/waste/WasteTeaser";
import TaskCard from "@/components/TaskCard";
import TodayFilterBar from "@/components/TodayFilter";
import Welcome from "@/components/ui/Welcome";
import { buildTodayView } from "@/lib/haushalt/board";
import { now } from "@/lib/clock";
import { buildDailyClose, buildWeekStart, reminderWindow } from "@/lib/haushalt/reminders";
import { addDays, formatLongDate, todayKey } from "@/lib/date";
import {
  listShoppingItems,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadScoreEntries,
  loadSnapshot,
} from "@/lib/repo";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { filterTodayView, parseTodayFilter } from "@/lib/haushalt/todayFilter";
import { buildWasteView, staleWastePickups } from "@/lib/haushalt/waste";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import { LOCKED_MESSAGE, WRONG_CODE_MESSAGE, getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HeutePage({
  searchParams,
}: {
  searchParams: Promise<{
    fehler?: string;
    q?: string;
    person?: string;
    area?: string;
    status?: string;
  }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (!viewer) {
    const message =
      params.fehler === "gesperrt"
        ? LOCKED_MESSAGE
        : params.fehler === "code"
          ? WRONG_CODE_MESSAGE
          : null;
    return <Welcome message={message} />;
  }
  if (viewer.kind === "guest") redirect("/bereich/spiele");

  const dayKey = todayKey();
  await ensureWasteTerms({ today: dayKey });
  const snapshot = await loadSnapshot(dayKey);
  const viewerId = viewer.personId;
  const view = buildTodayView(snapshot, viewerId);
  const people = snapshot.people.filter((person) => person.active);
  const viewerPaused = view.groups.find((group) => group.personId === viewerId)?.paused ?? false;
  const scores = buildScoreBoard(people, await loadScoreEntries(), dayKey);
  const shopping = await listShoppingItems();
  const wasteConfirmations = await listWasteConfirmations(
    addDays(dayKey, -7),
    addDays(dayKey, 1),
  );
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    wasteConfirmations,
    await listWasteExceptions(),
  );
  const staleWaste = staleWastePickups(wasteConfirmations, dayKey);
  const filter = parseTodayFilter(params, viewerId);
  const filtered = filterTodayView(view, filter);
  const filterPeople = people.map((person) => ({ id: person.id, name: person.name }));
  const filterAreas = snapshot.areas
    .filter((area) => area.type === "SHARED" || area.ownerIds.includes(viewerId))
    .map((area) => ({ id: area.id, name: area.name }));
  const totalTaskCount =
    view.groups.reduce((sum, group) => sum + group.tasks.length, 0) + view.pool.length;
  const visibleTaskCount =
    filtered.groups.reduce((sum, group) => sum + group.tasks.length, 0) + filtered.pool.length;
  const reminder = reminderWindow(now());
  const weeklyReminder =
    reminder?.kind === "wochenstart" ? buildWeekStart(snapshot, reminder.dayKey) : null;
  const dailyReminder =
    reminder?.kind === "tagesabschluss" ? buildDailyClose(snapshot, viewerId) : null;

  return (
    <DetailPage
      title="Heute"
      context={<p className="stage__day">{formatLongDate(dayKey)}</p>}
      nav={AREA_NAV}
      activeHref="/"
      back={{ href: "/", label: "Bühne" }}
    >
      <section className="hero">
        <p className="eyebrow">
          {view.weekKey} · {view.rangeLabel}
        </p>
        <h1 className="hero__title">Heute</h1>
        <p className="hero__meta">
          {filter.active ? filtered.totalOpen : view.totalOpen} offen ·{" "}
          {filter.active ? filtered.totalDone : view.totalDone} erledigt
          {view.rotationAssigneeName ? ` · Rotation: ${view.rotationAssigneeName}` : ""}
        </p>
      </section>

      <ReminderCards weekly={weeklyReminder} daily={dailyReminder} />

      <ScoreStrip scores={scores} viewerId={viewerId} />

      <WasteTeaser view={waste} dayKey={dayKey} openPickups={staleWaste} />

      <TodayFilterBar
        filter={filter}
        viewerId={viewerId}
        people={filterPeople}
        areas={filterAreas}
        visibleCount={visibleTaskCount}
        totalCount={totalTaskCount}
      />

      {viewerPaused ? (
        <p className="notice">
          Du bist als pausiert markiert: Die Rotation überspringt dich, deine privaten Aufgaben
          bleiben sichtbar.
        </p>
      ) : null}

      {!filter.active || filtered.pool.length > 0 ? (
        <section className="board">
          <header className="board__head">
            <h2>Gemeinsam</h2>
            {filtered.poolOpenCount > 0 ? (
              <p>
                {filtered.poolOpenCount} offen · {filtered.poolOpenPoints} Punkte offen
              </p>
            ) : null}
          </header>
          {filtered.pool.length === 0 ? (
            <p className="empty">Heute nichts Offenes.</p>
          ) : (
            <>
              <div className="cards">
                {filtered.poolFocus.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    people={people}
                    viewerId={viewerId}
                    showArea
                    compact
                  />
                ))}
              </div>
              {filtered.poolRest.length > 0 ? (
                <details className="board__more">
                  <summary>
                    Auch diese Woche ·{" "}
                    {
                      filtered.poolRest.filter((task) => task.due && !task.completedInPeriod)
                        .length
                    }{" "}
                    offen
                  </summary>
                  <div className="cards">
                    {filtered.poolRest.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        people={people}
                        viewerId={viewerId}
                        showArea
                        compact
                      />
                    ))}
                  </div>
                </details>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      <div className="columns">
        {filtered.groups.map((group) => (
          <section key={group.personId} className="board">
            <header className="board__head">
              <h2>
                {group.name}
                {group.personId === viewerId ? " · du" : ""}
                {group.paused ? " · pausiert" : ""}
              </h2>
              <p>
                {group.openCount > 0
                  ? `${group.openCount} offen · ${group.openPoints} Punkte offen`
                  : "nichts offen"}
                {group.earnedToday > 0 ? ` · ${group.earnedToday} Punkte heute` : ""}
              </p>
            </header>
            {group.assignedTasks.length === 0 ? (
              <p className="empty">Nichts Offenes in der Rotation.</p>
            ) : (
              <>
                <div className="cards">
                  {group.focusTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      people={people}
                      viewerId={viewerId}
                      showArea
                      compact
                    />
                  ))}
                </div>
                {group.restTasks.length > 0 ? (
                  <details className="board__more">
                    <summary>
                      Auch diese Woche ·{" "}
                      {
                        group.restTasks.filter((task) => task.due && !task.completedInPeriod)
                          .length
                      }{" "}
                      offen
                    </summary>
                    <div className="cards">
                      {group.restTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          people={people}
                          viewerId={viewerId}
                          showArea
                          compact
                        />
                      ))}
                    </div>
                  </details>
                ) : null}
              </>
            )}

            {group.voluntaryTasks.length > 0 ? (
              <div className="voluntary">
                <h3 className="subhead">
                  Freiwillig · {group.voluntaryOpenCount} offen · keine Punkte, keine Erinnerung
                </h3>
                <div className="cards">
                  {group.voluntaryTasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      people={people}
                      viewerId={viewerId}
                      showArea
                      showDetails={false}
                      compact
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ))}
      </div>

      <ShoppingTeaser items={shopping} />

      {filter.active && visibleTaskCount === 0 ? (
        <p className="empty">Keine Aufgabe passt zu diesem Filter.</p>
      ) : null}
    </DetailPage>
  );
}
