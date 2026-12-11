import { forbidden } from "next/navigation";
import TvScreen from "@/components/tv/TvScreen";
import Welcome from "@/components/ui/Welcome";
import { canSeeTv } from "@/lib/access";
import { getViewer } from "@/lib/auth";
import { now } from "@/lib/clock";
import { addDays, formatClock, formatLongDate, todayKey, weekKeyOf } from "@/lib/date";
import { hasRunningGame } from "@/lib/games/runtime";
import { reminderForTv } from "@/lib/haushalt/reminders";
import {
  countAllPendingConfirmations,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadScoreEntries,
  loadSnapshot,
  settlePendingCompletions,
} from "@/lib/repo";
import { buildTaskViews } from "@/lib/haushalt/board";
import { isKnownFloor } from "@/lib/haushalt/house";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { buildTvGuests, buildTvView } from "@/lib/tv";
import { buildTvHouse } from "@/lib/haushalt/tvHouse";
import { buildWasteView, staleWastePickups, wasteLabelText } from "@/lib/haushalt/waste";

export const dynamic = "force-dynamic";

export default async function TvPage({
  searchParams,
}: {
  searchParams: Promise<{ ambient?: string; stock?: string; erledigt?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} tv />;
  if (!canSeeTv(viewer)) forbidden();

  const dayKey = todayKey();
  await settlePendingCompletions();
  const snapshot = await loadSnapshot(dayKey);
  const pendingCount = await countAllPendingConfirmations();
  const dueShared = buildTaskViews(snapshot)
    .filter((task) => task.scope === "SHARED" && task.due && task.status === "open")
    .slice(0, 2)
    .map((task) => task.title);
  const dueHint = dueShared.length > 0 ? `Heute gemeinsam: ${dueShared.join(" · ")}` : null;
  const activePeople = snapshot.people.filter(
    (person) => person.active && person.role !== "GUEST" && person.role !== "TV",
  );
  const scores = buildScoreBoard(activePeople, await loadScoreEntries(), dayKey);
  const view = buildTvView(snapshot, scores);
  const house = buildTvHouse(snapshot);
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
  const reminder = reminderForTv(now(), hasRunningGame());

  return (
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
    />
  );
}
