import Link from "next/link";
import { redirect } from "next/navigation";
import BottomNav from "@/components/shell/BottomNav";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { now } from "@/lib/clock";
import { addDays, todayKey, weekKeyOf } from "@/lib/date";
import { GAME_IDS } from "@/lib/games/types";
import { runningRooms } from "@/lib/games/runtime";
import { buildTodayView } from "@/lib/haushalt/board";
import { buildMyTasks } from "@/lib/haushalt/meine";
import { buildWasteView } from "@/lib/haushalt/waste";
import {
  listPendingConfirmations,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { formatDayContext } from "@/lib/shell/today";
import { getActiveWeekPack } from "@/lib/wochenpack/store";

export const dynamic = "force-dynamic";

/**
 * Startbild „Heute": oben, was jetzt dran ist, darunter vier schwere Kacheln.
 * Jede Kachel trägt eine Zahl und führt mit einem Tipp in ihren Bereich.
 * Kein Erklärtext, kein Scrollen am Handy.
 */
export default async function TodayStartPage() {
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "guest") redirect("/bereich/spiele");
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") return <GuestHome name={viewer.name} photo={viewer.photo} />;

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const showTasks = canSeeTasks(viewer);
  const view = buildTodayView(snapshot, showTasks ? viewer.personId : "");
  const mine = showTasks ? buildMyTasks(snapshot, viewer.personId, dayKey) : null;
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    await listWasteExceptions(),
  );
  const pending = showTasks ? await listPendingConfirmations(viewer.personId) : [];
  const mealPack = await getActiveWeekPack(weekKeyOf(dayKey));
  const running = runningRooms()[0] ?? null;

  // Drei Aufgaben, jede genau einmal: überfällig zuerst, dann heute, dann Woche.
  const tasks = mine
    ? [...mine.overdue, ...mine.today, ...mine.week]
        .filter((task, index, all) => all.findIndex((entry) => entry.id === task.id) === index)
        .slice(0, 3)
    : [];

  const nextWaste = waste.nextPickups[0] ?? null;
  const wasteLabels = waste.nextPickups.map((pickup) => pickup.label).join(" & ");
  const wasteWhen = nextWaste
    ? nextWaste.daysUntil <= 0
      ? "heute"
      : nextWaste.daysUntil === 1
        ? "morgen"
        : `in ${nextWaste.daysUntil} Tagen`
    : null;

  const essenOpen = mealPack ? Math.max(0, 7 - mealPack.revealedCount) : 7;
  const gamesCount = running ? 1 : GAME_IDS.length;
  const gamesUnit = running ? "läuft" : GAME_IDS.length === 1 ? "Spiel" : "Spiele";

  return (
    <main className="start">
      <header className="start__head">
        <p className="start__brand">
          <span className="start__mark" aria-hidden />
          HausBoard
        </p>
        <p className="start__date">{formatDayContext(dayKey, now())}</p>
      </header>

      <section className="start__now" aria-labelledby="start-now">
        <h1 className="start__nowtitle" id="start-now">
          Heute dran
        </h1>

        {tasks.length > 0 ? (
          <ul className="start__tasks">
            {tasks.map((task) => (
              <li key={task.id}>
                <Link className="start__task" href={`/meine#aufgabe-${task.id}`}>
                  <span className="start__task-title">{task.title}</span>
                  <span className="start__task-area">{task.areaName}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="start__empty">Nichts offen.</p>
        )}

        {pending.length > 0 ? (
          <Link className="start__row" href="/bestaetigen">
            <span>{pending.length === 1 ? "1 bestätigen" : `${pending.length} bestätigen`}</span>
            <span className="start__row-value" aria-hidden>
              ›
            </span>
          </Link>
        ) : null}

        <Link className="start__row" href="/muell">
          <span>Müll</span>
          <span className="start__row-value">
            {nextWaste ? `${wasteLabels} · ${wasteWhen}` : "kein Termin"}
          </span>
        </Link>
      </section>

      <div className="start__grid">
        <Link className="start__tile" href="/essen">
          <span className="start__num">{essenOpen}</span>
          <span className="start__label">Essen</span>
          <span className="start__unit">Gerichte offen</span>
        </Link>
        <Link className="start__tile" href="/meine">
          <span className="start__num">{mine?.openCount ?? 0}</span>
          <span className="start__label">Aufgaben</span>
          <span className="start__unit">offen</span>
        </Link>
        <Link className="start__tile" href="/bereich/spiele">
          <span className="start__num">{gamesCount}</span>
          <span className="start__label">Spiele</span>
          <span className="start__unit">{gamesUnit}</span>
        </Link>
        <Link className="start__tile" href="/haus">
          <span className="start__num">{view.totalOpen}</span>
          <span className="start__label">Haus</span>
          <span className="start__unit">offen</span>
        </Link>
      </div>

      <BottomNav items={navFor(viewer.role)} activeHref="/" />
    </main>
  );
}
