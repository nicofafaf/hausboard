import { notFound } from "next/navigation";
import Stage from "@/components/shell/Stage";
import type { TaskView } from "@/lib/haushalt/board";
import { completeTaskAction } from "@/lib/haushalt/actions";
import { AREA_NAV } from "@/lib/shell/nav";
import { weekStageCards } from "@/lib/shell/weekStage";

export const dynamic = "force-dynamic";

/**
 * Nur für die Entwicklung: die Wochen-Bühne ohne Anmeldung, damit das Bild
 * prüfbar ist. Die Aufgaben sind Beispielwerte, keine echten Hausdaten.
 * `?leer=1` zeigt die erledigte Woche.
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

export default async function DevWeekPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const empty = params.leer === "1";

  const openTasks = empty
    ? []
    : [
        task({
          id: "w1",
          title: "Bad putzen",
          areaName: "Bad",
          floor: "oben",
          points: 3,
          overdue: true,
          daysSince: 12,
          assigneeId: "p2",
          assigneeName: "Selina",
        }),
        task({
          id: "w2",
          title: "Kühlschrank auswischen",
          points: 2,
          assigneeId: "p1",
          assigneeName: "Nico",
        }),
        task({
          id: "w3",
          title: "Staubsaugen",
          areaName: "Wohnzimmer",
          points: 1,
          assigneeId: "p3",
          assigneeName: "Lukas",
        }),
        task({
          id: "w4",
          title: "Fenster putzen",
          areaName: "Flur",
          points: 1,
          assigneeId: "p1",
          assigneeName: "Nico",
        }),
      ];

  const cards = weekStageCards({
    openTasks,
    people: [
      { id: "p1", name: "Nico", avatarSeed: "1-2-3-4-5-6-7-8" },
      { id: "p2", name: "Selina", avatarSeed: "2-3-4-5-6-7-8-1" },
      { id: "p3", name: "Lukas", avatarSeed: "3-4-5-6-7-8-1-2" },
    ],
    week: {
      rangeLabel: "07.12.2026 – 13.12.2026",
      openCount: empty ? 0 : 4,
      doneCount: empty ? 6 : 2,
    },
  });

  const main = cards[0];
  const mainTask = openTasks.find((entry) => `week-${entry.id}` === main.id) ?? null;

  return (
    <Stage
      title="Woche"
      context={<p className="stage__day">07.12.2026 – 13.12.2026</p>}
      cards={cards}
      nav={AREA_NAV}
      activeHref="/bereich/haushalt"
      actions={
        mainTask
          ? {
              [main.id]: (
                <form action={completeTaskAction}>
                  <input type="hidden" name="taskId" value={mainTask.id} />
                  <button type="submit" className="stage__cta">
                    Erledigt
                  </button>
                </form>
              ),
            }
          : undefined
      }
    />
  );
}
