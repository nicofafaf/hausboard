import DetailPage from "@/components/shell/DetailPage";
import HouseTaskList from "@/components/haushalt/HouseTaskList";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildFairness, openTaskRows, splitByPoints } from "@/lib/haushalt/fairness";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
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
  const fairness = buildFairness(snapshot.people, snapshot.completions, tasks, dayKey);
  const people = snapshot.people
    .filter((person) => person.active)
    .map((person) => ({ id: person.id, name: person.name, photo: person.photo ?? null }));
  const maxPoints = Math.max(1, ...fairness.people.map((person) => person.points));
  const truth = fairness.people.map((person) => `${person.name} ${person.points}`).join(", ");

  return (
    <DetailPage
      title="Haus"
      context={<p className="stage__day">{scored.length + zero.length} offen</p>}
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/" }}
    >
      <section className="haus" aria-label="Haushalt">
        <section className="haus__truth" aria-label="Diese Woche">
          <p className="haus__truthline">Diese Woche: {truth} Punkte</p>
          <div className="haus__bars">
            {fairness.people.map((person) => (
              <div key={person.personId} className="haus__barcol">
                <span
                  className={`haus__bar${person.personId === fairness.topId ? " is-top" : ""}`}
                  style={{ height: `${Math.max(4, Math.round((person.points / maxPoints) * 44))}px` }}
                />
                <span className="haus__barname">{person.name}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="haus__fair" aria-label="Anteil diese Woche">
          <ul className="haus__fairlist">
            {fairness.people.map((person) => (
              <li key={person.personId} className="haus__fairrow">
                <div className="haus__fairhead">
                  <span>{person.name}</span>
                  <span>
                    {person.points} von {Math.round(person.expectation)}
                  </span>
                </div>
                <div className="haus__fairbar" aria-hidden>
                  <span
                    className={person.percent >= 1 ? "is-full" : ""}
                    style={{ width: `${Math.min(100, Math.round(person.percent * 100))}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="haus__sentence">{fairness.sentence}</p>
        </section>

        <div className="haus__list">
          <HouseTaskList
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
            people={people}
            canWork={canWork}
          />
        </div>
      </section>
    </DetailPage>
  );
}
