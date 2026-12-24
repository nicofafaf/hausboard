import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { Icon, SekundaerKnopf } from "@/components/ui/hb";
import RoomList from "@/components/haushalt/RoomList";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildHouseView, isKnownFloor } from "@/lib/haushalt/house";
import { groupOpenTasks } from "@/lib/haushalt/fairness";
import { deviceRotationForWeek } from "@/lib/haushalt/deviceRotation";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
import { residents } from "@/lib/haushalt/residents";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { startOpenLabel } from "@/lib/shell/start";
import "@/components/deintag/entry.css";
import "./haus.css";
import "../handy-welle5.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus · HausBoard" };

/**
 * Haus: ein Streifen Räume mit je einem Zustand. Ein Tipp auf eine Kachel
 * öffnet den Raum. Keine langen Aufgabenlisten, kein Scrollen auf 1920×1080.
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
  const { today: todayRows } = groupOpenTasks(tasks, dayKey);
  const todayAreaIds = [...new Set(todayRows.map(({ task }) => task.areaId))];

  const householdPeople = residents(snapshot.people);
  const wahrheit = buildWahrheit({
    people: householdPeople,
    completions: snapshot.completions,
    tasks,
    dayKey,
  });
  const weekPoints = wahrheit.people.reduce((sum, person) => sum + person.points, 0);
  const figures = {
    openCount: wahrheit.open.count,
    openPoints: wahrheit.open.points,
    weekPoints,
  };

  const deviceRotation = deviceRotationForWeek(dayKey);
  const deviceLine = [
    ...deviceRotation.entries.map((entry) => `${entry.dutyName}: ${entry.personName}`),
    `Frei: ${deviceRotation.free.personName}`,
  ].join(" · ");

  const house = buildHouseView(snapshot, canWork ? viewer.personId : "");
  const activeFloor =
    params.stock && isKnownFloor(params.stock)
      ? params.stock
      : (house.floors.find((floor) => floor.floor === "1") ?? house.floors[0])?.floor ?? "1";

  return (
    <DetailPage
      title="Haus"
      icon="home"
      context={<p className="stage__day">{startOpenLabel(figures)}</p>}
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/" }}
      showBack={false}
    >
      <section className="haus haus--d" aria-label="Haushalt">
        <div className="haus__summary">
          <div className="haus__summarytext">
            <p className="haus__week">
              {weekPoints} {weekPoints === 1 ? "Punkt" : "Punkte"} diese Woche
            </p>
          </div>
          <SekundaerKnopf href="/tag" className="haus__taglink">
            <Icon name="sun" size={18} /> Dein Tag <Icon name="chevron-right" size={18} />
          </SekundaerKnopf>
        </div>

        <section className="haus__rooms" id="raeume" aria-labelledby="haus-rooms-title">
          <header className="haus__sectionhead">
            <h2 className="haus__sectiontitle" id="haus-rooms-title">
              Räume
            </h2>
            <span className="haus__sectionmeta">Kachel öffnet den Raum</span>
          </header>
          <RoomList floors={house.floors} active={activeFloor} todayAreaIds={todayAreaIds} />
        </section>

        <div className="haus__extras">
          <p className="haus__devices">
            <span className="haus__label">Geräte</span>
            {deviceLine}
          </p>
          <SekundaerKnopf href="/haus/3d" className="haus__3dlink">
            <Icon name="house3d" size={18} /> Haus in 3D <Icon name="chevron-right" size={18} />
          </SekundaerKnopf>
        </div>
      </section>
    </DetailPage>
  );
}
