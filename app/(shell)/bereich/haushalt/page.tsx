import Stage from "@/components/shell/Stage";
import { requireFamily } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { completeTaskAction } from "@/lib/haushalt/actions";
import { buildWeekView } from "@/lib/haushalt/board";
import { loadSnapshot } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
import { weekStageCards } from "@/lib/shell/weekStage";

export const dynamic = "force-dynamic";

export const metadata = { title: "Woche · HausBoard" };

/**
 * Die Woche als Bühne: der größte offene Punkt in der Mitte, mit Person und
 * Fälligkeit. „Erledigt“ schreibt die Erledigung für die angemeldete Person.
 * Rotation und Pflege bleiben unter /woche und /verwaltung.
 */
export default async function WeekStagePage() {
  await requireFamily();
  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const view = buildWeekView(snapshot);
  const openTasks = view.groups
    .flatMap((group) => group.tasks)
    .filter((task) => task.due && !task.completedInPeriod);

  const cards = weekStageCards({
    openTasks,
    people: snapshot.people.map((person) => ({
      id: person.id,
      name: person.name,
      avatarSeed: person.avatarSeed ?? null,
    })),
    week: {
      rangeLabel: view.rangeLabel,
      openCount: view.totalOpen,
      doneCount: view.totalDone,
    },
  });

  const main = cards[0];
  const mainTask = openTasks.find((task) => `week-${task.id}` === main.id) ?? null;

  return (
    <Stage
      title="Woche"
      context={<p className="stage__day">{view.rangeLabel}</p>}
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
