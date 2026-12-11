import { redirect } from "next/navigation";
import GuestHome from "@/components/guest/GuestHome";
import Stage from "@/components/shell/Stage";
import Welcome from "@/components/ui/Welcome";
import { getViewer } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { now } from "@/lib/clock";
import { addDays, todayKey } from "@/lib/date";
import { runningRooms } from "@/lib/games/runtime";
import { GAME_IDS } from "@/lib/games/types";
import { buildTodayView, type TaskView } from "@/lib/haushalt/board";
import { buildWasteView } from "@/lib/haushalt/waste";
import {
  listShoppingItems,
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { formatDayContext, runningGameForToday, todayStage } from "@/lib/shell/today";
import type { StageCard } from "@/lib/shell/stage";
import { getActiveWeekPack } from "@/lib/wochenpack/store";
import { weekKeyOf } from "@/lib/date";

export const dynamic = "force-dynamic";

/**
 * Startseite: die Bühne für Heute. Was jetzt dran ist, steht in der Mitte;
 * Müll, Einkauf, Haushalt und Spiele liegen daneben. Alles aus echten Daten.
 */
export default async function TodayStagePage({
  searchParams,
}: {
  searchParams: Promise<{ zurueckgesetzt?: string }>;
}) {
  const params = await searchParams;
  const viewer = await getViewer();
  if (!viewer) return <Welcome message={null} />;
  if (viewer.kind === "guest") redirect("/bereich/spiele");
  if (viewer.role === "TV") redirect("/tv");
  if (viewer.role === "GUEST") return <GuestHome name={viewer.name} photo={viewer.photo} />;

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const view = buildTodayView(snapshot, canSeeTasks(viewer) ? viewer.personId : "");
  const people = snapshot.people.filter((person) => person.active);
  const shopping = (await listShoppingItems()).filter((item) => !item.done);
  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    await listWasteExceptions(),
  );

  // Jede Aufgabe genau einmal: Pool plus die Listen der Personen.
  const tasks: TaskView[] = [];
  const seen = new Set<string>();
  if (canSeeTasks(viewer)) {
    for (const task of [...view.pool, ...view.groups.flatMap((group) => group.tasks)]) {
      if (seen.has(task.id)) continue;
      seen.add(task.id);
      tasks.push(task);
    }
  }

  const cards = todayStage({
    dayKey,
    at: now(),
    tasks,
    people: people.map((person) => ({
      name: person.name,
      paused: view.groups.find((group) => group.personId === person.id)?.paused ?? false,
    })),
    rotationName: view.rotationAssigneeName,
    waste: {
      configured: waste.configuredCount > 0,
      next: waste.next
        ? {
            labels: waste.nextPickups.map((pickup) => pickup.label),
            date: waste.next.date,
            daysUntil: waste.next.daysUntil,
          }
        : null,
    },
    shopping: shopping.map((item) => ({ name: item.name, quantity: item.quantity ?? null })),
    running: runningGameForToday(runningRooms()),
    gameCount: GAME_IDS.length,
    week: { rangeLabel: view.rangeLabel, openCount: view.totalOpen },
  });

  const mealPack = await getActiveWeekPack(weekKeyOf(dayKey));
  const essenCard: StageCard = {
    id: "essen",
    title: "Essen",
    shortTitle: "Essen",
    tagline: mealPack
      ? `${mealPack.revealedCount} von 7 Gerichten gewählt. Drei Kisten, eine Woche.`
      : "Sieben Tage planen, drei Kisten öffnen.",
    meta: mealPack ? `${mealPack.revealedCount} / 7` : "Alltagskiste wartet",
    image: {
      src: "/kulissen/kueche-abend.jpg",
      alt: "Küche am Abend, gedeckter Tisch unter einer warmen Lampe",
    },
    href: "/essen",
    cta: "Essen öffnen",
    status: mealPack?.revealedCount === 7 ? "Woche voll" : "Woche planen",
    shortStatus: "Essen",
  };

  const visibleCards = (canSeeTasks(viewer)
    ? cards
    : cards
        .filter((card) => card.id !== "week" && !card.id.startsWith("task-"))
        .map((card) => (card.id === "waste" ? { ...card, cta: "Müllplan" } : card))
  ).slice(0, 4);

  const stageCards = [essenCard, ...visibleCards];

  const resetName =
    typeof params.zurueckgesetzt === "string" &&
    /^hausboard-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.dump$/.test(params.zurueckgesetzt)
      ? params.zurueckgesetzt
      : null;

  return (
    <Stage
      title="Heute"
      context={<p className="stage__day">{formatDayContext(dayKey, now())}</p>}
      cards={stageCards}
      nav={navFor(viewer.role)}
      activeHref="/"
      notice={
        resetName ? (
          <span>
            Zurückgesetzt. Sicherung: <strong>{resetName}</strong>
          </span>
        ) : null
      }
    />
  );
}
