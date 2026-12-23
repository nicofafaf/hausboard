import { forbidden, notFound } from "next/navigation";
import DetailPage from "@/components/shell/DetailPage";
import TaskCard from "@/components/TaskCard";
import { Icon, Karte, Leer } from "@/components/ui/hb";
import { requirePerson } from "@/lib/auth";
import { canGuestSeeFloor, canSeeTasks } from "@/lib/access";
import { todayKey } from "@/lib/date";
import {
  buildHouseView,
  findHouseRoom,
  floorLabel,
  tasksForArea,
} from "@/lib/haushalt/house";
import { pointsLabel } from "@/lib/haushalt/floorPlan";
import { residents } from "@/lib/haushalt/residents";
import { loadSnapshot } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import "../haus.css";

export const dynamic = "force-dynamic";

/** Ein Raum: oben der Name, darunter die offenen Aufgaben als ruhige Zeilen. */
export default async function RoomPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { area: areaId } = await params;
  const viewer = await requirePerson();
  const snapshot = await loadSnapshot(todayKey());
  const viewerId = viewer.personId;
  const areaRecord = snapshot.areas.find((item) => item.id === areaId);
  if (
    viewer.role === "GUEST" &&
    (!areaRecord || areaRecord.type === "PRIVATE" || !canGuestSeeFloor(areaRecord.floor))
  ) {
    forbidden();
  }

  const canWork = canSeeTasks(viewer);

  const data = tasksForArea(snapshot, areaId, canWork ? viewerId : "");
  if (!data) notFound();

  const room = findHouseRoom(buildHouseView(snapshot, canWork ? viewerId : ""), areaId);
  if (!room) notFound();

  const people = residents(snapshot.people);
  const openPoints = data.tasks
    .filter((task) => task.due && !task.completedInPeriod)
    .reduce((sum, task) => sum + task.points, 0);

  const stats: string[] = [];
  if (room.openCount > 0) stats.push(`${room.openCount} offen`);
  if (room.doneCount > 0) stats.push(`${room.doneCount} erledigt`);
  if (canWork && openPoints > 0) stats.push(pointsLabel(openPoints));

  return (
    <DetailPage
      title={room.name}
      icon="home"
      context={<p className="stage__day">{floorLabel(room.floor)}</p>}
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/haus", label: "Räume" }}
    >
      <div className="room-head">
        <h1 className="hero__title"><Icon name="home" size={28} /> {room.name}</h1>
        <p className="room-head__stats">
          {stats.length > 0 ? stats.join(" · ") : "gerade nichts offen"}
        </p>
      </div>

      <Karte as="section">
        <header className="review__head">
          <h2 className="panel__title"><Icon name="list" size={20} /> Aufgaben</h2>
          <span className="review__label">
            {data.tasks.length === 1 ? "1 Aufgabe" : `${data.tasks.length} Aufgaben`}
          </span>
        </header>

        {!room.tasksVisible ? (
          <p className="room-tasks__hint">
            <Icon name="info" size={18} /> Privater Bereich: Aufgaben sehen nur{" "}
            {room.owners.length > 0 ? room.owners.join(" und ") : "die zugeordneten Personen"}.
          </p>
        ) : data.tasks.length === 0 ? (
          <Leer title="Nichts hinterlegt." text="In diesem Bereich ist gerade nichts offen." symbol="list" />
        ) : (
          <div className="room-tasks">
            {data.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                people={people}
                viewerId={viewerId}
                showDetails
                readOnly={!canWork && viewer.role !== "GUEST"}
                guestTake={viewer.role === "GUEST"}
              />
            ))}
          </div>
        )}
      </Karte>
    </DetailPage>
  );
}
