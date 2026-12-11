import Link from "next/link";
import { redirect } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import ReminderCards from "@/components/reminders/ReminderCards";
import ScoreStrip from "@/components/ui/ScoreStrip";
import WasteTeaser from "@/components/waste/WasteTeaser";
import TaskCard from "@/components/TaskCard";
import Welcome from "@/components/ui/Welcome";
import { buildTodayView } from "@/lib/haushalt/board";
import { buildMyTasks } from "@/lib/haushalt/meine";
import { now } from "@/lib/clock";
import { buildDailyClose, buildWeekStart, reminderWindow } from "@/lib/haushalt/reminders";
import { addDays, formatLongDate, todayKey } from "@/lib/date";
import {
  countJokers,
  countPendingConfirmations,
  listNotices,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadScoreEntries,
  loadSnapshot,
  settlePendingCompletions,
} from "@/lib/repo";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { buildWasteView, staleWastePickups } from "@/lib/haushalt/waste";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import { LOCKED_MESSAGE, WRONG_CODE_MESSAGE, getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Heute bleibt kurz: was jetzt dran ist, was wartet, was heute raus muss.
 * Die vollständige Liste liegt unter „Meine“ und je Etage im Haus.
 */
export default async function HeutePage({
  searchParams,
}: {
  searchParams: Promise<{ fehler?: string }>;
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
  await settlePendingCompletions();
  await ensureWasteTerms({ today: dayKey });
  const snapshot = await loadSnapshot(dayKey);
  const viewerId = viewer.personId;
  const view = buildTodayView(snapshot, viewerId);
  const mine = buildMyTasks(snapshot, viewerId, dayKey);
  const people = snapshot.people.filter((person) => person.active);
  const scores = buildScoreBoard(people, await loadScoreEntries(), dayKey);
  const [pendingCount, jokers, notices] = await Promise.all([
    countPendingConfirmations(viewerId),
    countJokers(viewerId),
    listNotices(3),
  ]);
  const wasteConfirmations = await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1));
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    wasteConfirmations,
    await listWasteExceptions(),
  );
  const staleWaste = staleWastePickups(wasteConfirmations, dayKey);
  const reminder = reminderWindow(now());
  const weeklyReminder =
    reminder?.kind === "wochenstart" ? buildWeekStart(snapshot, reminder.dayKey) : null;
  const dailyReminder =
    reminder?.kind === "tagesabschluss" ? buildDailyClose(snapshot, viewerId) : null;
  const tradePeople = people
    .filter((person) => person.id !== viewerId)
    .map((person) => ({ id: person.id, name: person.name }));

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
          {mine.openCount} offen · {mine.doneToday} erledigt
          {view.rotationAssigneeName ? ` · Rotation: ${view.rotationAssigneeName}` : ""}
          {jokers > 0 ? ` · ${jokers === 1 ? "1 Joker" : `${jokers} Joker`}` : ""}
        </p>
      </section>

      <ReminderCards weekly={weeklyReminder} daily={dailyReminder} />

      <ScoreStrip scores={scores} viewerId={viewerId} />

      {pendingCount > 0 ? (
        <Link className="confirm-banner" href="/bestaetigen">
          <strong>
            {pendingCount === 1 ? "1 wartet auf Bestätigung" : `${pendingCount} warten auf Bestätigung`}
          </strong>
          <span>Ansehen</span>
        </Link>
      ) : null}

      <WasteTeaser view={waste} dayKey={dayKey} openPickups={staleWaste} />

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">Heute dran</h2>
          <Link className="review__label" href="/meine">
            alle meine Aufgaben
          </Link>
        </div>
        {mine.today.length === 0 ? (
          <p className="empty">Für heute ist nichts offen.</p>
        ) : (
          <div className="cards">
            {mine.today.slice(0, 3).map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                people={people}
                viewerId={viewerId}
                showArea
                compact
                jokers={jokers}
                tradePeople={tradePeople}
              />
            ))}
          </div>
        )}
        {mine.today.length > 3 ? (
          <Link className="btn btn--quiet" href="/meine">
            {mine.today.length - 3} weitere
          </Link>
        ) : null}
      </section>

      {view.poolFocus.length > 0 ? (
        <section className="panel">
          <div className="review__head">
            <h2 className="panel__title">Gemeinsam</h2>
            <span className="review__label">{view.poolOpenCount} offen</span>
          </div>
          <div className="cards">
            {view.poolFocus.slice(0, 2).map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                people={people}
                viewerId={viewerId}
                showArea
                compact
                jokers={jokers}
                tradePeople={tradePeople}
              />
            ))}
          </div>
        </section>
      ) : null}

      {notices.length > 0 ? (
        <section className="panel">
          <div className="review__head">
            <h2 className="panel__title">Kurz notiert</h2>
          </div>
          <ul className="notice-list">
            {notices.slice(0, 1).map((notice) => (
              <li key={notice.id}>{notice.text}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link className="btn btn--quiet" href="/haus">
        Haus nach Etagen
      </Link>
    </DetailPage>
  );
}
