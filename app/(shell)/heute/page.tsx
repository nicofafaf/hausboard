import Link from "next/link";
import { redirect } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import ReminderCards from "@/components/reminders/ReminderCards";
import ScoreStrip from "@/components/ui/ScoreStrip";
import WasteTeaser from "@/components/waste/WasteTeaser";
import TaskCard from "@/components/TaskCard";
import ReminderStrip from "@/components/ui/ReminderStrip";
import Welcome from "@/components/ui/Welcome";
import QuickTaskPanel from "@/components/haushalt/QuickTaskPanel";
import { loadQuickTaskPanel } from "@/lib/quickTask";
import { buildTodayView } from "@/lib/haushalt/board";
import { weekPackFor } from "@/lib/haushalt/weekPack";
import { buildReminderStrip } from "@/lib/push/strip";
import { buildMyTasks } from "@/lib/haushalt/meine";
import { now } from "@/lib/clock";
import { buildDailyClose, buildWeekStart, reminderWindow } from "@/lib/haushalt/reminders";
import { addDays, formatLongDate, todayKey } from "@/lib/date";
import {
  countJokers,
  listNotices,
  listPendingConfirmations,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadScoreEntries,
  loadSnapshot,
  settlePendingCompletions,
} from "@/lib/repo";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { residents } from "@/lib/haushalt/residents";
import { buildWasteView, staleWastePickups, wastePickupsOn } from "@/lib/haushalt/waste";
import { weekdayIndex } from "@/lib/date";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import { LOCKED_MESSAGE, WRONG_CODE_MESSAGE, getViewer } from "@/lib/auth";
import { isHousehold } from "@/lib/access";
import { Icon, Karte, Leer, SekundaerKnopf } from "@/components/ui/hb";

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
  if (!isHousehold(viewer)) redirect("/");

  const dayKey = todayKey();
  await settlePendingCompletions();
  await ensureWasteTerms({ today: dayKey });
  const snapshot = await loadSnapshot(dayKey);
  const viewerId = viewer.personId;
  const view = buildTodayView(snapshot, viewerId);
  const mine = buildMyTasks(snapshot, viewerId, dayKey);
  const quick = await loadQuickTaskPanel(viewerId);
  const people = residents(snapshot.people);
  const scores = buildScoreBoard(people, await loadScoreEntries(), dayKey);
  const [jokers, notices] = await Promise.all([countJokers(viewerId), listNotices(3)]);
  const wasteConfirmations = await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1));
  const [wasteSchedules, wasteExceptions, pendingRows] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    listPendingConfirmations(viewerId),
  ]);
  const waste = buildWasteView(wasteSchedules, dayKey, wasteConfirmations, wasteExceptions);
  const tomorrow = addDays(dayKey, 1);
  const wasteTomorrow = wastePickupsOn(
    wasteSchedules,
    tomorrow,
    wasteConfirmations,
    wasteExceptions,
  )
    .filter((pickup) => !pickup.confirmation?.putOutAt)
    .map((pickup) => pickup.label);
  const nextPack = weekdayIndex(dayKey) === 6 ? weekPackFor(tomorrow, snapshot.people, snapshot.pauses) : null;
  const strip = buildReminderStrip({
    dayKey,
    pendingFrom: pendingRows[0]?.personName ?? null,
    wasteTomorrow,
    openTaskCount: mine.today.length,
    weekPackMine: nextPack?.personId === viewerId,
  });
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
      icon="sun"
      context={<p className="stage__day">{formatLongDate(dayKey)}</p>}
      nav={AREA_NAV}
      activeHref="/"
      back={{ href: "/" }}
      action={<Link href="/meine">Alle Aufgaben</Link>}
    >
      {strip ? <ReminderStrip text={strip.text} href={strip.href} /> : null}

      <section className="hero">
        <p className="eyebrow">
          {view.weekKey} · {view.rangeLabel}
        </p>
        <h1 className="hero__title"><Icon name="sun" size={28} /> Heute</h1>
        <p className="hero__meta">
          {mine.openCount} offen · {mine.doneToday} erledigt
          {view.rotationAssigneeName ? ` · Rotation: ${view.rotationAssigneeName}` : ""}
          {jokers > 0 ? ` · ${jokers === 1 ? "1 Joker" : `${jokers} Joker`}` : ""}
        </p>
      </section>

      <QuickTaskPanel {...quick} returnTo="/heute" />

      <ReminderCards weekly={weeklyReminder} daily={dailyReminder} />

      <ScoreStrip scores={scores} viewerId={viewerId} />

      <WasteTeaser view={waste} dayKey={dayKey} openPickups={staleWaste} />

      <Karte as="section">
        <div className="review__head">
          <h2 className="panel__title"><Icon name="sun" size={20} /> Heute dran</h2>
          <Link className="review__label" href="/meine"><Icon name="list" size={14} variant="small" /> alle meine Aufgaben</Link>
          {pendingRows.length > 0 ? (
            <Link className="review__label" href="/bestaetigen"><Icon name="check" size={14} variant="small" /> {pendingRows.length === 1 ? "1 bestätigen" : `${pendingRows.length} bestätigen`}</Link>
          ) : null}
        </div>
        {mine.today.length === 0 ? (
          <Leer
            title="Für heute ist nichts offen."
            text="Deine Aufgaben sind erledigt oder heute nicht fällig. Schau in deine Wochenliste oder komm morgen wieder."
            symbol="sun"
            action={<SekundaerKnopf href="/meine">Meine Aufgaben ansehen</SekundaerKnopf>}
          />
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
          <SekundaerKnopf href="/meine">
            {mine.today.length - 3} weitere
          </SekundaerKnopf>
        ) : null}
      </Karte>

      {view.poolFocus.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="user" size={20} /> Gemeinsam</h2>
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
        </Karte>
      ) : null}

      {notices.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="info" size={20} /> Kurz notiert</h2>
          </div>
          <ul className="notice-list">
            {notices.slice(0, 1).map((notice) => (
              <li key={notice.id}>{notice.text}</li>
            ))}
          </ul>
        </Karte>
      ) : null}
    </DetailPage>
  );
}
