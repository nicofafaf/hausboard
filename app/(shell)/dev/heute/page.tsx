import { notFound } from "next/navigation";
import Stage from "@/components/shell/Stage";
import type { TaskView } from "@/lib/haushalt/board";
import { todayKey } from "@/lib/date";
import { AREA_NAV } from "@/lib/shell/nav";
import { formatDayContext, todayStage } from "@/lib/shell/today";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: die Heute-Bühne ohne Anmeldung, damit das Bild
 * prüfbar ist. Die Zahlen sind Beispielwerte, keine echten Hausdaten.
 * `?leer=1` zeigt den ruhigen Tag, `?spiel=1` eine laufende Partie.
 */
function task(over: Partial<TaskView> & { id: string; title: string }): TaskView {
  return {
    details: null,
    scope: "SHARED",
    points: 0,
    areaId: "area",
    areaName: "Küche",
    floor: "EG",
    floorLabel: "Erdgeschoss",
    rhythm: { type: "weekly" },
    rhythmLabel: "Wöchentlich",
    due: true,
    overdue: false,
    daysSince: 9,
    statusReason: "diese Woche offen",
    occurrenceKey: "2026-W50",
    weekKey: "2026-W50",
    weekNumber: 50,
    voluntary: false,
    statusLabel: "offen",
    completedInPeriod: false,
    completedOccurrenceKey: null,
    lastCompletedOn: null,
    lastCompletedByName: null,
    assigneeId: null,
    assigneeName: null,
    ownerIds: [],
    dueOn: null,
    onUseRequestId: null,
    isOnUse: false,
    status: "open",
    pendingConfirmationId: null,
    pendingById: null,
    pendingByName: null,
    pendingSince: null,
    rejectReason: null,
    released: false,
    ...over,
  };
}

export default async function DevTodayPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const empty = params.leer === "1";
  const dayKey = todayKey();

  const cards = todayStage({
    dayKey,
    at: new Date(),
    tasks: empty
      ? []
      : [
          task({
            id: "t1",
            title: "Kühlschrank auswischen",
            points: 2,
            overdue: true,
            daysSince: 16,
            statusLabel: "offen",
          }),
          task({ id: "t2", title: "Bad putzen", points: 3, areaName: "Bad", floor: "oben" }),
        ],
    people: [
      { name: "Nico", paused: false },
      { name: "Selina", paused: false },
      { name: "Lukas", paused: false },
    ],
    rotationName: "Selina",
    waste: empty
      ? { configured: false, next: null }
      : {
          configured: true,
          next: { labels: ["Restmüll", "Bio"], date: dayKey, daysUntil: 1 },
        },
    shopping: empty
      ? []
      : [
          { name: "Milch", quantity: "2 l" },
          { name: "Brot", quantity: null },
          { name: "Kaffee", quantity: "500 g" },
        ],
    running:
      params.spiel === "1"
        ? { code: "2048", game: "familieparty", title: "FamilieParty", round: 3 }
        : null,
    gameCount: 5,
    week: { rangeLabel: "07.12.2026 – 13.12.2026", openCount: empty ? 0 : 6 },
  });

  return (
    <Stage
      title="Heute"
      context={<p className="stage__day">{formatDayContext(dayKey, new Date())}</p>}
      cards={cards}
      nav={AREA_NAV}
      activeHref="/"
      initialIndex={0}
    />
  );
}
