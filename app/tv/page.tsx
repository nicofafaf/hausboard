import { forbidden } from "next/navigation";
import TvScreen from "@/components/tv/TvScreen";
import TvIntroTon from "@/components/audio/TvIntroTon";
import TvGate from "@/components/tv/TvGate";
import Welcome from "@/components/ui/Welcome";
import { countPairedRemotes } from "@/lib/tv/remoteServer";
import { canSeeTv } from "@/lib/access";
import { getTvPageViewer } from "@/lib/auth";
import { now } from "@/lib/clock";
import { addDays, formatClock, formatLongDate, todayKey, weekKeyOf } from "@/lib/date";
import { hasRunningGame } from "@/lib/games/runtime";
import { berlinTime, reminderForTv } from "@/lib/haushalt/reminders";
import {
  countAllPendingConfirmations,
  getSetting,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  listSpecialDays,
  loadScoreEntries,
  loadSnapshot,
} from "@/lib/repo";
import { buildTaskViews } from "@/lib/haushalt/board";
import { isKnownFloor } from "@/lib/haushalt/house";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { residents } from "@/lib/haushalt/residents";
import { buildTvGuests, buildTvView } from "@/lib/tv";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { buildHaus3dView } from "@/lib/haus3d/model";
import { loadStartData } from "@/lib/shell/start-data";
import { buildWasteView, staleWastePickups, wasteLabelText } from "@/lib/haushalt/waste";
import {
  buildAnnouncementCandidates,
  parseTvAnnouncementSettings,
  selectTvAnnouncements,
  TV_ANNOUNCEMENTS_KEY,
} from "@/lib/tv/announcements";
import { todayGreeting, weekAheadLines } from "@/lib/tage/days";
import { loadWeekStartScreen } from "@/lib/weekStartData";

export const dynamic = "force-dynamic";

export default async function TvPage({
  searchParams,
}: {
  searchParams: Promise<{ ambient?: string; stock?: string; erledigt?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getTvPageViewer();
  if (!viewer) return <Welcome message={null} tv pair />;
  if (!canSeeTv(viewer)) forbidden();
  // Ein frischer Fernseher zeigt zuerst den Kopplungscode – groß und ruhig.
  // Sobald ein Handy gekoppelt ist, übernimmt die normale Hausübersicht.
  if (viewer.role === "TV" && viewer.personId.startsWith("tv:") && (await countPairedRemotes()) === 0) {
    return <TvGate />;
  }

  const dayKey = todayKey();
  // Bewusst kein stilles Auto-Bestätigen am TV: Paket 31 fragt stattdessen
  // ruhig nach, wenn jemand länger als einen Tag auf eine Bestätigung wartet.
  const snapshot = await loadSnapshot(dayKey);
  const pendingCount = await countAllPendingConfirmations();
  const dueShared = buildTaskViews(snapshot)
    .filter((task) => task.scope === "SHARED" && task.due && task.status === "open")
    .slice(0, 2)
    .map((task) => task.title);
  const dueHint = dueShared.length > 0 ? `Heute gemeinsam: ${dueShared.join(" · ")}` : null;
  const activePeople = residents(snapshot.people);
  const scores = buildScoreBoard(activePeople, await loadScoreEntries(), dayKey);
  const view = buildTvView(snapshot, scores);
  const house = buildTvHouse(snapshot);
  const haus3d = buildHaus3dView(snapshot, { viewerId: "", tvOn: true });
  const { mealPack } = await loadStartData(viewer);
  const dayIndex = (new Date(`${dayKey}T00:00:00Z`).getUTCDay() + 6) % 7;
  const revealedMeals = mealPack
    ? mealPack.cards.filter((card) => card.drawIndex < mealPack.revealedCount)
    : [];
  const dishCard = revealedMeals.find((card) => card.dayIndex === dayIndex) ?? revealedMeals[0] ?? null;
  const dish = dishCard ? { name: dishCard.recipe.name, group: dishCard.recipe.group } : null;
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
  const openWasteLine =
    staleWaste.length > 0
      ? `Noch draußen: ${staleWaste
          .map((pickup) => `${pickup.short} (seit ${Math.abs(pickup.daysUntil)} Tagen)`)
          .join(", ")}`
      : null;
  const wasteReady =
    waste.nextPickups.length > 0 &&
    waste.nextPickups.every((pickup) => pickup.confirmation?.putOutAt);
  const wasteLine =
    waste.next && waste.next.daysUntil <= 1
      ? wasteReady
        ? `Rausgestellt: ${wasteLabelText(waste.nextPickups)}`
        : `${waste.next.daysUntil === 0 ? "Heute" : "Morgen"} raus: ${wasteLabelText(
            waste.nextPickups,
          )}`
      : null;
  const stock = params.stock && isKnownFloor(params.stock) ? params.stock : null;
  const week = weekKeyOf(dayKey).split("-W")[1];
  const current = now();
  const gameActive = hasRunningGame();
  const reminder = reminderForTv(current, gameActive);
  const announcementSettings = parseTvAnnouncementSettings(
    await getSetting(TV_ANNOUNCEMENTS_KEY),
  );
  const minuteOfDay = berlinTime(current).minuteOfDay;
  const announcements = selectTvAnnouncements(
    buildAnnouncementCandidates(snapshot, waste, current.getTime()),
    announcementSettings,
    minuteOfDay,
    gameActive,
  );
  // Geburtstage und Jahrestage: Streifen für die nächsten sieben Tage und
  // eine Ansage am Tag selbst (morgens ab 7 bis zum Abendfenster, einmal).
  const specialDays = await listSpecialDays();
  const daysHint = weekAheadLines(specialDays, dayKey);
  const dayGreeting = todayGreeting(specialDays, dayKey);
  const greetingAllowed = minuteOfDay >= 7 * 60 && minuteOfDay < 22 * 60;
  // Sonntag 18:00 bis Montag 06:00: der Wochenstart übernimmt den Bildschirm.
  const weekStart = await loadWeekStartScreen(current);
  const weekStartSound = {
    enabled: announcementSettings.enabled,
    allowed:
      minuteOfDay >= announcementSettings.fromMinute &&
      minuteOfDay <= announcementSettings.toMinute,
    volume: announcementSettings.volume,
  };

  return (
    <>
      <TvIntroTon />
      <TvScreen
      initialTime={formatClock()}
      dateLabel={formatLongDate(dayKey)}
      weekLabel={`KW ${week}`}
      columns={view.columns}
      pool={view.pool}
      poolOpenCount={view.poolOpenCount}
      team={view.team}
      weekItems={view.weekItems}
      points={view.points}
      ambientTasks={view.ambientTasks}
      guests={buildTvGuests(snapshot)}
      initialAmbient={params.ambient === "1"}
      reminderKind={params.erledigt === "1" ? null : (reminder?.kind ?? null)}
      house={house}
      stock={stock}
      wasteLine={wasteLine}
      openWasteLine={openWasteLine}
      pendingCount={pendingCount}
      dueHint={dueHint}
      announcements={announcements}
      announcementDayKey={dayKey}
      announcementVolume={announcementSettings.volume}
      daysHint={daysHint}
      dayGreeting={dayGreeting}
      dayGreetingAllowed={greetingAllowed}
      weekStart={weekStart}
      weekStartSound={weekStartSound}
      haus3d={haus3d}
      dish={dish}
      />
    </>
  );
}
