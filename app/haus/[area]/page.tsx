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
import { residents } from "@/lib/haushalt/residents";
import { loadSnapshot } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { serverS } from "@/lib/i18n/seite";
import "../haus.css";

export const dynamic = "force-dynamic";

/** Ein Raum: oben der Name, darunter die offenen Aufgaben als ruhige Zeilen. */
export default async function RoomPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const { s } = await serverS();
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
  if (room.openCount > 0) stats.push(s("{n} offen", { n: room.openCount }));
  if (room.doneCount > 0) stats.push(s("{n} erledigt", { n: room.doneCount }));
  if (canWork && openPoints > 0) stats.push(openPoints === 1 ? s("1 Punkt offen") : s("{n} Punkte offen", { n: openPoints }));

  return (
    <DetailPage
      title={s(room.name)}
      icon="home"
      context={<p className="stage__day">{s(floorLabel(room.floor))}</p>}
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/haus", label: s("Räume") }}
    >
      <div className="room-head">
        <h1 className="hero__title"><Icon name="home" size={28} /> {s(room.name)}</h1>
        <p className="room-head__stats">
          {stats.length > 0 ? stats.join(" · ") : s("gerade nichts offen")}
        </p>
      </div>

      <Karte as="section">
        <header className="review__head">
          <h2 className="panel__title"><Icon name="list" size={20} /> {s("Aufgaben")}</h2>
          <span className="review__label">
            {data.tasks.length === 1 ? s("1 Aufgabe") : s("{n} Aufgaben", { n: data.tasks.length })}
          </span>
        </header>

        {!room.tasksVisible ? (
          <p className="room-tasks__hint">
            <Icon name="info" size={18} /> {s("Privater Bereich: Aufgaben sehen nur")}{" "}
            {room.owners.length > 0 ? s("{a} und {b}", { a: room.owners[0], b: room.owners.slice(1).join(", ") }) : s("die zugeordneten Personen")}.
          </p>
        ) : data.tasks.length === 0 ? (
          <Leer title={s("Nichts hinterlegt.")} text={s("In diesem Bereich ist gerade nichts offen.")} symbol="list" />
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
