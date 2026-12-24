/**
 * Die Daten für das Startbild „Heute“ an einer Stelle: Startseite und
 * TV-Bühne lesen denselben Stand, damit Held und Kacheln nie auseinanderlaufen.
 */
import { canSeeTasks, type FamilyViewer } from "../access";
import { addDays, todayKey, weekKeyOf } from "../date";
import { runningRooms } from "../games/runtime";
import { GAMES, GAME_IDS } from "../games/types";
import { buildMyTasks } from "../haushalt/meine";
import { buildTaskViews } from "../haushalt/board";
import { buildEvening } from "../haushalt/evening";
import { now } from "../clock";
import { buildWasteView } from "../haushalt/waste";
import {
  listPendingConfirmations,
  listShoppingItems,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "../repo";
import type { Snapshot } from "../types";
import { getActiveWeekPack, type WeekPackView } from "../wochenpack/store";
import type { StartInput } from "./start";

export interface StartData {
  input: StartInput;
  snapshot: Snapshot;
  mealPack: WeekPackView | null;
}

export async function loadStartData(viewer: FamilyViewer): Promise<StartData> {
  const dayKey = todayKey();
  const showTasks = canSeeTasks(viewer);
  const [snapshot, wasteSchedules, wasteConfirmations, wasteExceptions, pending, mealPack, shopping] =
    await Promise.all([
      loadSnapshot(dayKey),
      listWasteSchedules(),
      listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
      listWasteExceptions(),
      showTasks ? listPendingConfirmations(viewer.personId) : Promise.resolve([]),
      getActiveWeekPack(weekKeyOf(dayKey)),
      listShoppingItems(),
    ]);
  const mine = showTasks ? buildMyTasks(snapshot, viewer.personId, dayKey) : null;
  const waste = buildWasteView(wasteSchedules, dayKey, wasteConfirmations, wasteExceptions);
  const running = runningRooms()[0] ?? null;
  const shoppingOpen = shopping.filter((item) => !item.done).length;

  // Drei Aufgaben, jede genau einmal: überfällig zuerst, dann heute, dann Woche.
  const tasks = mine
    ? [...mine.overdue, ...mine.today, ...mine.week]
        .filter((task, index, all) => all.findIndex((entry) => entry.id === task.id) === index)
        .slice(0, 5)
    : [];

  const nextWaste = waste.nextPickups[0] ?? null;
  // Offen ist, was das Pack an Karten hat und noch nicht aufgedeckt ist.
  const mealOpen = mealPack ? Math.max(0, mealPack.cards.length - mealPack.revealedCount) : 7;
  const meals = mealPack
    ? mealPack.cards
        .filter((card) => card.drawIndex < mealPack.revealedCount)
        .map((card) => ({ name: card.recipe.name, dayIndex: card.dayIndex }))
    : [];

  const evening = buildEvening(buildTaskViews(snapshot), now());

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
    evening: { started: evening.started, points: evening.points },
  };

  return { input, snapshot, mealPack };
}
