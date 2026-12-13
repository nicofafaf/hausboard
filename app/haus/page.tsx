import DetailPage from "@/components/shell/DetailPage";
import HouseBoard from "@/components/haushalt/HouseBoard";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { openTaskRows, splitByPoints } from "@/lib/haushalt/fairness";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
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
export default async function HousePage() {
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
  const wahrheit = buildWahrheit({
    people: snapshot.people,
    completions: snapshot.completions,
    tasks,
    dayKey,
  });
  const people = snapshot.people
    .filter((person) => person.active)
    .map((person) => ({ id: person.id, name: person.name, photo: person.photo ?? null }));
  const sound = effectiveSound(viewer.soundOn, viewer.role);

  return (
    <DetailPage
      title="Haus"
      context={<p className="stage__day">{scored.length + zero.length} offen</p>}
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
            inRotation:
              snapshot.people.find((entry) => entry.id === person.personId)?.rotationOrder !== null &&
              snapshot.people.find((entry) => entry.id === person.personId)?.rotationOrder !== undefined,
          }))}
          rows={scored.map(({ task, rank }) => ({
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
        />
      </section>
    </DetailPage>
  );
}
