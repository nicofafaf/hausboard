import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import BottomNav from "@/components/shell/BottomNav";
import CountUp from "@/components/shell/CountUp";
import HousePlan from "@/components/shell/HousePlan";
import StartCarousel from "@/components/shell/StartCarousel";
import GuestHome from "@/components/guest/GuestHome";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { now } from "@/lib/clock";
import { addDays, todayKey, weekKeyOf } from "@/lib/date";
import { GAMES, GAME_IDS } from "@/lib/games/types";
import { runningRooms } from "@/lib/games/runtime";
import { buildTodayView } from "@/lib/haushalt/board";
import { buildMyTasks } from "@/lib/haushalt/meine";
import { buildWasteView } from "@/lib/haushalt/waste";
import {
  listPendingConfirmations,
  listShoppingItems,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { formatDayContext } from "@/lib/shell/today";
import {
  startHero,
  startStrips,
  startTiles,
  weekdayName,
  type StartInput,
} from "@/lib/shell/start";
import { getActiveWeekPack } from "@/lib/wochenpack/store";

export const dynamic = "force-dynamic";

/**
 * Startbild „Heute“: warmes Licht über dem geprägten Grundriss, darunter vier
 * Kacheln und drei wischbare Streifen. Kein Scrollen der Seite.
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
  const shopping = await listShoppingItems();
  const shoppingOpen = shopping.filter((item) => !item.done).length;

  // Drei Aufgaben, jede genau einmal: überfällig zuerst, dann heute, dann Woche.
  const tasks = mine
    ? [...mine.overdue, ...mine.today, ...mine.week]
        .filter((task, index, all) => all.findIndex((entry) => entry.id === task.id) === index)
        .slice(0, 5)
    : [];

  const nextWaste = waste.nextPickups[0] ?? null;
  const mealOpen = mealPack ? Math.max(0, 7 - mealPack.revealedCount) : 7;
  const meals = mealPack
    ? mealPack.cards
        .filter((card) => card.drawIndex < mealPack.revealedCount)
        .map((card) => ({ name: card.recipe.name, dayIndex: card.dayIndex }))
    : [];

  const input: StartInput = {
    dayKey,
    tasks: tasks.map((task) => ({
      id: task.id,
      title: task.title,
      areaName: task.areaName,
      overdue: task.overdue,
    })),
    tasksOpen: mine?.openCount ?? 0,
    waste: {
      label: nextWaste ? nextWaste.label : null,
      daysUntil: nextWaste ? nextWaste.daysUntil : null,
    },
    pendingCount: pending.length,
    shoppingOpen,
    mealOpen,
    meals,
    running: running ? { title: GAMES[running.game].title, round: running.round } : null,
    gameCount: GAME_IDS.length,
  };

  const hero = startHero(input);
  const tiles = startTiles(input);
  const strips = startStrips(input);

  return (
    <main className="start" data-anim="tv">
      <header className="start__head">
        <p className="start__brand">
          <span className="start__mark" aria-hidden />
          HausBoard
        </p>
        <p className="start__date">{formatDayContext(dayKey, now())}</p>
      </header>

      <section className="start__hero" aria-labelledby="start-hero">
        <span className="start__licht" aria-hidden data-anim="licht" />
        <HousePlan className="start__plan" />
        <div className="start__herotext">
          <h1 className="start__day" id="start-hero">
            {weekdayName(dayKey)}.
          </h1>
          <Link className="start__item" href={hero.href}>
            <span className="start__itemtitle">{hero.title}</span>
            <span className="start__itemhint">{hero.hint}</span>
          </Link>
        </div>
      </section>

      <div className="start__grid">
        {tiles.map((tile, index) => (
          <Link
            key={tile.id}
            className={`start__tile${tile.active ? " is-active" : ""}`}
            href={tile.href}
            data-anim="karte"
            style={{ "--i": index } as CSSProperties}
          >
            <CountUp value={tile.value} />
            <span className="start__label">{tile.label}</span>
            <span className="start__unit">{tile.unit}</span>
          </Link>
        ))}
      </div>

      <div className="start__strips">
        {strips.map((strip) => (
          <StartCarousel key={strip.id} strip={strip} />
        ))}
      </div>

      <BottomNav items={navFor(viewer.role)} activeHref="/" />
    </main>
  );
}
