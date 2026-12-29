/**
 * Datenbank-Seite der TV-Haushaltsübersicht (/tv). Jede Quelle ist einzeln
 * abgesichert: fällt eine aus (z. B. leere Datenbank), bleiben die übrigen
 * Ansichten ruhig lesbar und fehlende Angaben sagen kurz „Nichts steht an“.
 */
import { latestActivityRoom } from "../activity/runtime";
import {
  addDays,
  endOfIsoWeek,
  formatLongDate,
  startOfIsoWeek,
  todayKey,
  weekKeyOf,
  type DayKey,
} from "../date";
import { runningRooms } from "../games/runtime";
import { buildTaskViews, type TaskView } from "../haushalt/board";
import { buildTvOffen, tvOffenHinweis, type TvOffenHinweis } from "../haushalt/tvOffen";
import type { ShoppingItemView } from "../haushalt/shopping";
import { buildWeekSummary } from "../haushalt/weekSummary";
import { loadKistenOverview } from "../kisten/store";
import {
  listJokersBetween,
  listShoppingItems,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "../repo";
import { getActiveWeekPack, type WeekPackView } from "../wochenpack/store";
import { readWeekDrawState } from "../zug/server";
import { drawAssigneeMap } from "../zug/view";
import {
  buildOverviewBoard,
  buildOverviewFood,
  buildOverviewWaste,
  emptyOverviewWaste,
  type TvOverviewData,
  type TvOverviewGameCard,
} from "./overview";
import type { Snapshot } from "../types";

const GAME_ART = {
  familieparty: "/art/keyart/start/spiele/familieparty.jpg",
  activity: "/art/keyart/start/spiele/activity.jpg",
  kistenstaffel: "/art/keyart/start/spiele/kistenstaffel.jpg",
  rueckblick: "/art/keyart/start/spiele/rueckblick.jpg",
} as const;

async function loadGames(
  dayKey: DayKey,
  snapshot: Snapshot | null,
): Promise<TvOverviewGameCard[]> {
  const now = Date.now();
  let running = null;
  try {
    running = runningRooms(now, "familieparty")[0] ?? null;
  } catch {
    // Ohne laufende Runde bleibt die Karte ruhig.
  }
  let activityRoom = null;
  try {
    activityRoom = latestActivityRoom();
  } catch {
    // Ohne Activity-Zustand bleibt die Karte ruhig.
  }
  const activity =
    activityRoom && (activityRoom.phase === "spiel" || activityRoom.phase === "zug_ende")
      ? activityRoom
      : null;

  let kisten: { balance: number; latest: boolean } | null = null;
  try {
    const overview = await loadKistenOverview();
    kisten = { balance: overview.balance, latest: overview.latest !== null };
  } catch {
    // Ohne Kistendaten bleibt die Karte ruhig.
  }

  let woche: { count: number } | null = null;
  if (snapshot) {
    try {
      const summary = buildWeekSummary({
        dayKey,
        people: snapshot.people,
        tasks: buildTaskViews(snapshot),
        completions: snapshot.completions,
        jokers: await listJokersBetween(startOfIsoWeek(dayKey), endOfIsoWeek(dayKey)),
      });
      woche = { count: summary.totalCount };
    } catch {
      // Ohne Rückblickdaten bleibt die Karte ruhig.
    }
  }

  return [
    {
      slug: "familieparty",
      titel: "FamilieParty",
      text: running ? "Runde läuft" : "Startet am Handy",
      href: "/tv/familieparty",
      art: GAME_ART.familieparty,
    },
    {
      slug: "activity",
      titel: "Activity",
      text: activity
        ? "Partie läuft"
        : activityRoom?.phase === "lobby"
          ? "Lobby offen"
          : "Startet am Handy",
      href: "/tv/activity",
      art: GAME_ART.activity,
    },
    {
      slug: "kistenstaffel",
      titel: "Kistenstaffel",
      text:
        kisten === null
          ? "Nicht erreichbar"
          : kisten.latest
            ? `${kisten.balance} Taler`
            : "Noch kein Zug",
      href: "/tv/kisten",
      art: GAME_ART.kistenstaffel,
    },
    {
      slug: "rueckblick",
      titel: "Rückblick",
      text:
        woche === null
          ? "Nicht erreichbar"
          : woche.count === 0
            ? "Diese Woche nichts"
            : `${woche.count} diese Woche`,
      href: "/tv/rueckblick",
      art: GAME_ART.rueckblick,
    },
  ];
}

export async function loadTvOverview(dayKey: DayKey = todayKey()): Promise<TvOverviewData> {
  const weekKey = weekKeyOf(dayKey);

  let snapshot: Snapshot | null = null;
  try {
    snapshot = await loadSnapshot(dayKey);
  } catch {
    snapshot = null;
  }
  const people = snapshot?.people ?? [];
  const pauses = snapshot?.pauses ?? [];

  let drawAssignees: Record<string, string> = {};
  try {
    const draw = await readWeekDrawState(weekKey);
    drawAssignees = drawAssigneeMap(draw.record);
  } catch {
    drawAssignees = {};
  }

  let tasks: TaskView[] = [];
  if (snapshot) {
    try {
      tasks = buildTaskViews(snapshot, drawAssignees);
    } catch {
      tasks = [];
    }
  }
  const board = buildOverviewBoard(people, tasks, pauses, dayKey);

  let waste = emptyOverviewWaste();
  try {
    const [schedules, exceptions, confirmations] = await Promise.all([
      listWasteSchedules(),
      listWasteExceptions(),
      listWasteConfirmations(addDays(dayKey, -1), addDays(dayKey, 21)),
    ]);
    waste = buildOverviewWaste(schedules, exceptions, confirmations, dayKey, people, pauses);
  } catch {
    waste = emptyOverviewWaste();
  }

  let pack: WeekPackView | null = null;
  try {
    pack = await getActiveWeekPack(weekKey);
  } catch {
    pack = null;
  }
  let items: ShoppingItemView[] | null = null;
  try {
    items = await listShoppingItems();
  } catch {
    items = null;
  }
  const food = buildOverviewFood(dayKey, pack, items);
  const games = await loadGames(dayKey, snapshot);

  // Hinweis in der Kopfzeile: dieselbe Sicht wie /tv/offen, nur wenn etwas überfällig ist.
  let offenHinweis: TvOffenHinweis | null = null;
  if (snapshot) {
    try {
      offenHinweis = tvOffenHinweis(buildTvOffen(snapshot));
    } catch {
      offenHinweis = null;
    }
  }

  return {
    dayKey,
    dateLabel: formatLongDate(dayKey),
    totalOpen: board.totalOpen,
    board,
    waste,
    food,
    games,
    offenHinweis,
  };
}
