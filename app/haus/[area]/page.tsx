import Link from "next/link";
import { notFound } from "next/navigation";
import RoomHero from "@/components/room/RoomHero";
import TaskCard from "@/components/TaskCard";
import { formatDate, todayKey } from "@/lib/date";
import {
  ARCHETYPE_LABEL,
  buildHouseView,
  findHouseRoom,
  tasksForArea,
} from "@/lib/haushalt/house";
import { floorLabel } from "@/lib/haushalt/board";
import { loadSnapshot } from "@/lib/repo";
import { requireFamily } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function RoomPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { area: areaId } = await params;
  const viewer = await requireFamily();
  const snapshot = await loadSnapshot(todayKey());
  const viewerId = viewer.personId;

  const data = tasksForArea(snapshot, areaId, viewerId);
  if (!data) notFound();

  const room = findHouseRoom(buildHouseView(snapshot, viewerId), areaId);
  if (!room) notFound();

  const people = snapshot.people.filter((person) => person.active);
  const openPoints = data.tasks
    .filter((task) => task.due && !task.completedInPeriod)
    .reduce((sum, task) => sum + task.points, 0);

  return (
    <div className="page">
      <nav className="breadcrumb" aria-label="Pfad">
        <Link href="/haus" className="breadcrumb__back">
          ← Haus
        </Link>
        <span className="breadcrumb__sep" aria-hidden>
          /
        </span>
        <span>{floorLabel(room.floor)}</span>
        <span className="breadcrumb__sep" aria-hidden>
          /
        </span>
        <span className="breadcrumb__current">{room.name}</span>
      </nav>

      <RoomHero
        archetype={room.archetype}
        name={room.name}
        floor={floorLabel(room.floor)}
        archetypeLabel={ARCHETYPE_LABEL[room.archetype]}
      />

      <div className="roomstats">
        <div className="roomstat">
          <span className="roomstat__value">{room.openCount}</span>
          <span className="roomstat__label">offen</span>
        </div>
        <div className="roomstat">
          <span className="roomstat__value">{room.doneCount}</span>
          <span className="roomstat__label">erledigt</span>
        </div>
        <div className="roomstat">
          <span className="roomstat__value">{room.tasksVisible ? openPoints : "–"}</span>
          <span className="roomstat__label">Punkte offen</span>
        </div>
        <div className="roomstat">
          <span className="roomstat__value roomstat__value--small">
            {room.lastCompletedOn ? formatDate(room.lastCompletedOn) : "–"}
          </span>
          <span className="roomstat__label">zuletzt erledigt</span>
        </div>
      </div>

      <section className="board">
        <header className="board__head">
          <h2>Aufgaben in diesem Raum</h2>
          <p>
            {data.tasks.length} Aufgaben
            {room.tasksVisible && openPoints > 0 ? ` · ${openPoints} P. offen` : ""}
          </p>
        </header>

        {!room.tasksVisible ? (
          <p className="notice">
            Privater Bereich: {room.owners.length > 0 ? room.owners.join(" und ") : "zugeordnete Personen"}{" "}
            sehen die Aufgaben hier. Für alle anderen bleibt der Raum im Grundriss sichtbar, die
            Zahlen nicht.
          </p>
        ) : data.tasks.length === 0 ? (
          <p className="empty">In diesem Bereich ist gerade nichts hinterlegt.</p>
        ) : (
          <div className="cards">
            {data.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                people={people}
                viewerId={viewerId}
                showDetails
              />
            ))}
          </div>
        )}
      </section>

      <p className="panel__hint">
        Die 3D-Szene ist eine stilisierte Darstellung des Raumtyps, kein Modell deines echten
        Zimmers. Aufgaben und Punkte sind echt.
      </p>
    </div>
  );
}
