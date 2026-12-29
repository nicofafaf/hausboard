/**
 * Reine Bau-Steine der TV-Haushaltsübersicht (/tv). Aus vorhandenen Daten
 * (Snapshot, Wochenzug, Müllplan, Wochenpack, Einkauf, Spiele) entstehen
 * ruhige, für alle lesbare Ansichten. Nichts wird erfunden; fehlt eine
 * Angabe, bleibt die Liste leer und die Ansicht sagt kurz, dass nichts ansteht.
 */
import { addDays, diffDays, weekdayShort, type DayKey } from "../date";
import type { TaskView } from "../haushalt/board";
import { focusRank } from "../haushalt/board";
import type { TvOffenHinweis } from "../haushalt/tvOffen";
import { residents } from "../haushalt/residents";
import { assigneeForWeek, isPausedOn } from "../haushalt/rotation";
import {
  buildWasteView,
  pickupWhen,
  type WasteConfirmationView,
  type WasteExceptionView,
  type WastePickup,
  type WasteScheduleView,
} from "../haushalt/waste";
import type { ShoppingItemView } from "../haushalt/shopping";
import { groupShoppingItems, shoppingProgressLabel } from "../haushalt/shopping";
import { shortenDishName } from "../wochenpack/format";
import type { WeekPackView } from "../wochenpack/store";
import type { PauseRecord, PersonRecord } from "../types";

export const TV_OVERVIEW_TASK_LIMIT = 6;

export type TvOverviewViewId = "heute" | "woche" | "muell" | "kueche" | "spiele" | "karten";

export interface TvOverviewTask {
  id: string;
  title: string;
  overdue: boolean;
  areaName: string;
  points: number;
}

export interface TvOverviewColumn {
  id: string;
  name: string;
  paused: boolean;
  openCount: number;
  overdueCount: number;
  tasks: TvOverviewTask[];
  /** Anzahl der offenen Aufgaben, die nicht mehr in die sechs Zeilen passen. */
  more: number;
}

export interface TvOverviewBoard {
  people: TvOverviewColumn[];
  pool: TvOverviewColumn | null;
  totalOpen: number;
}

function sortOpenTasks(a: TaskView, b: TaskView): number {
  if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
  const rank = focusRank(a) - focusRank(b);
  if (rank !== 0) return rank;
  if (a.points !== b.points) return b.points - a.points;
  return a.title.localeCompare(b.title, "de");
}

function toColumn(
  id: string,
  name: string,
  paused: boolean,
  tasks: TaskView[],
): TvOverviewColumn {
  const sorted = [...tasks].sort(sortOpenTasks);
  const shown = sorted.slice(0, TV_OVERVIEW_TASK_LIMIT);
  return {
    id,
    name,
    paused,
    openCount: sorted.length,
    overdueCount: sorted.filter((task) => task.overdue).length,
    tasks: shown.map((task) => ({
      id: task.id,
      title: task.title,
      overdue: task.overdue,
      areaName: task.areaName,
      points: task.points,
    })),
    more: Math.max(0, sorted.length - shown.length),
  };
}

/**
 * Offene Aufgaben je Person: feste Zuständigkeit bzw. Wochenzug für
 * gemeinsame Aufgaben, Besitzer für private Aufgaben. Was niemandem
 * zugeordnet ist, steht ruhig unter „Gemeinsam“.
 */
export function buildOverviewBoard(
  people: PersonRecord[],
  tasks: TaskView[],
  pauses: PauseRecord[],
  dayKey: DayKey,
): TvOverviewBoard {
  const ordered = residents(people)
    .slice()
    .sort((a, b) => {
      const orderA = a.rotationOrder ?? Number.MAX_SAFE_INTEGER;
      const orderB = b.rotationOrder ?? Number.MAX_SAFE_INTEGER;
      if (orderA !== orderB) return orderA - orderB;
      return a.name.localeCompare(b.name, "de");
    });

  const buckets = new Map<string, TaskView[]>();
  for (const person of ordered) buckets.set(person.id, []);
  const poolTasks: TaskView[] = [];
  const seen = new Set<string>();

  const openTasks = tasks
    .filter((task) => task.due && !task.completedInPeriod && task.status !== "pending")
    .sort((a, b) => a.id.localeCompare(b.id));

  for (const task of openTasks) {
    if (task.scope === "PRIVATE") {
      const owners = [...new Set(task.ownerIds)].filter((ownerId) => buckets.has(ownerId));
      if (owners.length === 0) {
        poolTasks.push(task);
        continue;
      }
      for (const ownerId of owners) {
        buckets.get(ownerId)?.push(task);
      }
      continue;
    }
    if (task.assigneeId && buckets.has(task.assigneeId)) {
      buckets.get(task.assigneeId)?.push(task);
    } else {
      poolTasks.push(task);
    }
  }

  for (const task of openTasks) seen.add(task.id);

  const columns = ordered.map((person) =>
    toColumn(
      person.id,
      person.name,
      isPausedOn(person.id, pauses, dayKey),
      buckets.get(person.id) ?? [],
    ),
  );
  const pool = poolTasks.length > 0 ? toColumn("shared", "Gemeinsam", false, poolTasks) : null;

  return {
    people: columns,
    pool,
    totalOpen: seen.size,
  };
}

// --- Müll -------------------------------------------------------------------

export interface TvOverviewWastePickup {
  key: string;
  kind: string;
  label: string;
  short: string;
  date: DayKey;
  when: string;
  whenShort: string;
  dateLabel: string;
  ownerName: string | null;
  ownerState: "done" | "claimed" | "suggested" | null;
  ownerLabel: string;
}

export interface TvOverviewWaste {
  nextDate: DayKey | null;
  nextWhen: string;
  nextDateLabel: string;
  nextPickups: TvOverviewWastePickup[];
  upcoming: TvOverviewWastePickup[];
}

function shortDayLabel(date: DayKey): string {
  return `${weekdayShort(date)} ${date.slice(8, 10)}.${date.slice(5, 7)}.`;
}

function whenShort(date: DayKey, today: DayKey): string {
  const days = diffDays(today, date);
  if (days <= 0) return "Heute";
  if (days === 1) return "Morgen";
  return `in ${days} Tagen`;
}

function toWastePickup(
  pickup: WastePickup,
  today: DayKey,
  people: PersonRecord[],
  pauses: PauseRecord[],
  nameById: Map<string, string>,
): TvOverviewWastePickup {
  const confirmation = pickup.confirmation;
  const doneBy = confirmation?.putOutAt ? (confirmation.putOutByName ?? null) : null;
  const claimedBy = confirmation?.claimedByName
    ? confirmation.claimedByName
    : confirmation?.claimedByPersonId
      ? (nameById.get(confirmation.claimedByPersonId) ?? null)
      : null;
  const suggested = assigneeForWeek(pickup.date, people, pauses)?.name ?? null;

  const ownerName = doneBy ?? claimedBy ?? suggested;
  const ownerState: TvOverviewWastePickup["ownerState"] = doneBy
    ? "done"
    : claimedBy
      ? "claimed"
      : suggested
        ? "suggested"
        : null;
  const ownerLabel = doneBy
    ? `${doneBy} hat rausgestellt`
    : claimedBy
      ? `${claimedBy} bringt sie raus`
      : suggested
        ? `${suggested} bringt sie raus`
        : "Noch niemand eingeteilt";

  return {
    key: `${pickup.kind}|${pickup.date}`,
    kind: pickup.kind,
    label: pickup.label,
    short: pickup.short,
    date: pickup.date,
    when: pickupWhen(pickup.date, today),
    whenShort: whenShort(pickup.date, today),
    dateLabel: shortDayLabel(pickup.date),
    ownerName,
    ownerState,
    ownerLabel,
  };
}

/** Nächste Abholung mit Person, dazu die weiteren Termine. */
export function buildOverviewWaste(
  rows: WasteScheduleView[],
  exceptions: WasteExceptionView[],
  confirmations: WasteConfirmationView[],
  dayKey: DayKey,
  people: PersonRecord[],
  pauses: PauseRecord[],
): TvOverviewWaste {
  const nameById = new Map(people.map((person) => [person.id, person.name]));
  const view = buildWasteView(rows, dayKey, confirmations, exceptions);
  const map = (pickup: WastePickup) => toWastePickup(pickup, dayKey, people, pauses, nameById);

  const nextPickups = view.nextPickups.map(map);
  const seen = new Set<string>();
  const upcoming: TvOverviewWastePickup[] = [];
  for (const pickup of [...view.upcoming].sort(
    (a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, "de"),
  )) {
    if (pickup.date === view.nextDate) continue;
    const key = `${pickup.kind}|${pickup.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    upcoming.push(map(pickup));
    if (upcoming.length >= 5) break;
  }

  return {
    nextDate: view.nextDate,
    nextWhen: view.nextDate ? pickupWhen(view.nextDate, dayKey) : "",
    nextDateLabel: view.nextDate ? shortDayLabel(view.nextDate) : "",
    nextPickups,
    upcoming,
  };
}

// --- Küche / Essen ----------------------------------------------------------

export interface TvOverviewMeal {
  key: string;
  day: string;
  dateLabel: string;
  name: string;
  hidden: boolean;
}

export interface TvOverviewShoppingItem {
  id: string;
  name: string;
  quantity: string | null;
}

export interface TvOverviewFood {
  packAvailable: boolean;
  weekLabel: string;
  meals: TvOverviewMeal[];
  shoppingAvailable: boolean;
  shoppingItems: TvOverviewShoppingItem[];
  shoppingMore: number;
  shoppingOpenCount: number;
  shoppingTotalCount: number;
  shoppingProgress: string;
}

/** Essensplan aus dem aktiven Wochenpack und offene Einkäufe. */
export function buildOverviewFood(
  dayKey: DayKey,
  pack: WeekPackView | null,
  items: ShoppingItemView[] | null,
): TvOverviewFood {
  const meals: TvOverviewMeal[] = pack
    ? [...pack.cards]
        .sort((a, b) => a.dayIndex - b.dayIndex || a.drawIndex - b.drawIndex)
        .slice(0, 7)
        .map((card) => {
          const date = addDays(pack.startsOn, card.dayIndex);
          const hidden = card.drawIndex >= pack.revealedCount;
          return {
            key: card.id,
            day: weekdayShort(date),
            dateLabel: `${date.slice(8, 10)}.${date.slice(5, 7)}.`,
            name: hidden ? "Noch verdeckt" : shortenDishName(card.recipe.name, 30),
            hidden,
          };
        })
    : [];
  const kw = pack?.weekKey?.split("-W")[1] ?? "";
  const weekLabel = kw ? `KW ${kw}` : "";

  if (!items) {
    return {
      packAvailable: Boolean(pack),
      weekLabel,
      meals,
      shoppingAvailable: false,
      shoppingItems: [],
      shoppingMore: 0,
      shoppingOpenCount: 0,
      shoppingTotalCount: 0,
      shoppingProgress: "",
    };
  }

  const groups = groupShoppingItems(items);
  const openItems = groups.open.flatMap((group) => group.items);
  const shown = openItems.slice(0, 6);
  return {
    packAvailable: Boolean(pack),
    weekLabel,
    meals,
    shoppingAvailable: true,
    shoppingItems: shown.map((item) => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
    })),
    shoppingMore: Math.max(0, openItems.length - shown.length),
    shoppingOpenCount: groups.openCount,
    shoppingTotalCount: groups.totalCount,
    shoppingProgress: shoppingProgressLabel(groups.openCount, groups.totalCount),
  };
}

// --- Spiele und Gesamtdaten -------------------------------------------------

export interface TvOverviewGameCard {
  slug: string;
  titel: string;
  text: string;
  href: string;
  art: string;
}

export interface TvOverviewData {
  dayKey: DayKey;
  dateLabel: string;
  totalOpen: number;
  board: TvOverviewBoard;
  waste: TvOverviewWaste;
  food: TvOverviewFood;
  games: TvOverviewGameCard[];
  /** Kopfzeilen-Hinweis auf überfällige Aufgaben; null, wenn nichts überfällig ist. */
  offenHinweis: TvOffenHinweis | null;
}

export function emptyOverviewWaste(): TvOverviewWaste {
  return {
    nextDate: null,
    nextWhen: "",
    nextDateLabel: "",
    nextPickups: [],
    upcoming: [],
  };
}
