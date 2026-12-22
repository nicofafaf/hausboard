import DetailPage from "@/components/shell/DetailPage";
import HouseBoard from "@/components/haushalt/HouseBoard";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildHouseView, isKnownFloor } from "@/lib/haushalt/house";
import { openTaskRows, splitByPoints, type OpenTaskRow } from "@/lib/haushalt/fairness";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
import { residents } from "@/lib/haushalt/residents";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
import { effectiveSound } from "@/lib/sound/tones";
import { navFor } from "@/lib/shell/nav";
import "./haus.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus · HausBoard" };

/**
 * Haus: oben die Wahrheit der Woche, darunter der eigene Anteil je Person und
 * die offenen Aufgaben in der Reihenfolge, in der sie dran sind. Die Liste
 * scrollt, die Seite nicht.
 */
export default async function HousePage({
  searchParams,
}: {
  searchParams: Promise<{ stock?: string }>;
}) {
  const params = await searchParams;
  const viewer = await requirePerson();
  const dayKey = todayKey();
  await settlePendingCompletions();
  const snapshot = await loadSnapshot(dayKey);
  const canWork = canSeeTasks(viewer);

  const tasks = buildTaskViews(snapshot).filter(
    (task) =>
      task.scope === "SHARED" ||
      task.ownerIds.includes(viewer.personId) ||
      task.assigneeId === viewer.personId,
  );
  const { scored, zero } = splitByPoints(openTaskRows(tasks, dayKey));
  // Drei klare Gruppen: heute/überfällig, der Rest der Woche (morgen und
  // spätere offene Aufgaben) und Aufgaben ohne Punkte.
  const todayRows = scored.filter((row) => row.rank <= 1);
  const scoredIds = new Set(scored.map((row) => row.task.id));
  const laterRows: OpenTaskRow[] = tasks
    .filter(
      (task) =>
        task.points > 0 &&
        !task.completedInPeriod &&
        !task.voluntary &&
        !scoredIds.has(task.id),
    )
    .map((task) => ({ task, rank: 3 }));
  const weekRows = [
    ...scored.filter((row) => row.rank > 1),
    ...laterRows.sort((left, right) => left.task.title.localeCompare(right.task.title, "de")),
  ];
  const householdPeople = residents(snapshot.people);
  const wahrheit = buildWahrheit({
    people: householdPeople,
    completions: snapshot.completions,
    tasks,
    dayKey,
  });
  const people = residents(snapshot.people).map((person) => ({
    id: person.id,
    name: person.name,
    photo: person.photo ?? null,
  }));
  const sound = effectiveSound(viewer.soundOn, viewer.role);
  const house = buildHouseView(snapshot, canWork ? viewer.personId : "");
  const activeFloor =
    params.stock && isKnownFloor(params.stock)
      ? params.stock
      : (house.floors.find((floor) => floor.floor === "1") ?? house.floors[0])?.floor ?? "1";

  return (
    <DetailPage
      title="Haus"
      context={
        <p className="stage__day">
          {todayRows.length + weekRows.length + zero.length} offen
        </p>
      }
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/" }}
      showBack={false}
    >
      <section className="haus" aria-label="Haushalt">
        <HouseBoard
          people={wahrheit.people.map((person) => ({
            id: person.personId,
            name: person.name,
            points: person.points,
            expectation: person.expectation,
            isTop: person.personId === wahrheit.topId,
            inRotation: true,
          }))}
          todayRows={todayRows.map(({ task, rank }) => ({
            id: task.id,
            title: task.title,
            areaId: task.areaId,
            areaName: task.areaName,
            points: task.points,
            daysSince: task.daysSince,
            overdue: task.overdue,
            rank,
          }))}
          weekRows={weekRows.map(({ task, rank }) => ({
            id: task.id,
            title: task.title,
            areaId: task.areaId,
            areaName: task.areaName,
            points: task.points,
            daysSince: task.daysSince,
            overdue: task.overdue,
            rank,
          }))}
          zeroRows={zero.map(({ task, rank }) => ({
            id: task.id,
            title: task.title,
            areaId: task.areaId,
            areaName: task.areaName,
            points: task.points,
            daysSince: task.daysSince,
            overdue: task.overdue,
            rank,
          }))}
          sentence={wahrheit.sentence}
          canWork={canWork}
          sound={sound}
          floors={house.floors}
          activeFloor={activeFloor}
          viewerId={viewer.personId}
        />
      </section>
    </DetailPage>
  );
}
