import PausePanel from "@/components/PausePanel";
import TaskCard from "@/components/TaskCard";
import { buildRoomsView } from "@/lib/board";
import { todayKey } from "@/lib/date";
import { loadSnapshot } from "@/lib/repo";
import { requireFamily } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RoomsPage() {
  const viewer = await requireFamily();
  const viewerId = viewer.personId;
  const snapshot = await loadSnapshot(todayKey());
  const view = buildRoomsView(snapshot, viewerId);
  const people = snapshot.people.filter((person) => person.active);
  const viewerPerson = people.find((person) => person.id === viewerId);

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Bereiche</p>
        <h1 className="hero__title">Räume</h1>
        <p className="hero__meta">
          {view.areaCount} Bereiche · {view.taskCount} Aufgaben · Rhythmus und letzte Erledigung
        </p>
      </section>

      {view.floors.map((floor) => (
        <section key={floor.floor} className="floor">
          <h2>{floor.label}</h2>
          <div className="rooms">
            {floor.areas.map((room) => (
              <article key={room.area.id} className="area">
                <header className="area__head">
                  <h3>{room.area.name}</h3>
                  <p className="area__meta">
                    {room.area.type === "PRIVATE"
                      ? `Privat · ${room.privateOwners.join(", ")}`
                      : "Gemeinschaftlich"}{" "}
                    · {room.tasks.length} Aufgaben
                  </p>
                </header>
                <div className="cards">
                  {room.tasks.map((task) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      people={people}
                      viewerId={viewerId}
                      showDetails={false}
                    />
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      {viewerPerson ? (
        <p className="toolbar__hint">
          Private Bereiche siehst du nur, wenn du ihnen zugeordnet bist (aktuell:{" "}
          {viewerPerson.name}).
        </p>
      ) : null}

      <PausePanel snapshot={snapshot} />
    </div>
  );
}
