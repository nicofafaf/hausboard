import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import HouseBoard from "@/components/haushalt/HouseBoard";
import MuellKarte from "@/components/muell/MuellKarte";
import { loadMuellKarte } from "@/lib/muell/store";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks, isAdmin } from "@/lib/access";
import { todayKey, weekKeyOf } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildHouseView, isKnownFloor } from "@/lib/haushalt/house";
import { groupOpenTasks } from "@/lib/haushalt/fairness";
import { deviceRotationForWeek } from "@/lib/haushalt/deviceRotation";
import { buildWahrheit } from "@/lib/haushalt/wahrheit";
import { residents } from "@/lib/haushalt/residents";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
import { effectiveSound } from "@/lib/sound/tones";
import { navFor } from "@/lib/shell/nav";
import WochenzugPanel from "@/components/zug/WochenzugPanel";
import { buildZugView, drawAssigneeMap } from "@/lib/zug/view";
import { readWeekDrawState } from "@/lib/zug/server";
import "@/components/deintag/entry.css";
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

  const drawState = await readWeekDrawState(weekKeyOf(dayKey));
  const drawAssignees = drawAssigneeMap(drawState.record);
  const muell = await loadMuellKarte(dayKey);
  const zugView = canWork
    ? buildZugView({
        dayKey,
        people: snapshot.people,
        draw: drawState.record,
        runsUsed: drawState.runsUsed,
      })
    : null;

  const tasks = buildTaskViews(snapshot, drawAssignees).filter(
    (task) =>
      task.scope === "SHARED" ||
      task.ownerIds.includes(viewer.personId) ||
      task.assigneeId === viewer.personId,
  );
  // Vier klare Gruppen: heute fällig, diese Woche, später, ohne Punkte.
  const { today: todayRows, week: weekRows, later: laterRows, zero } = groupOpenTasks(
    tasks,
    dayKey,
  );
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
  const deviceRotation = deviceRotationForWeek(dayKey);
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
          {todayRows.length + weekRows.length + laterRows.length + zero.length} offen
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
          laterRows={laterRows.map(({ task, rank }) => ({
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
          deviceRotation={deviceRotation}
          tagTile={
            <Link className="haus__tagtile" href="/tag">
              <span className="haus__tagtilemain">
                <span className="haus__tagtilekick">Dein Tag</span>
                <span className="haus__tagtilesub">Aufgaben, Müll, Taler</span>
              </span>
              <span className="haus__tagtilearrow" aria-hidden>
                ›
              </span>
            </Link>
          }
          muell={<MuellKarte view={muell} canEdit={isAdmin(viewer)} />}
          zug={zugView ? <WochenzugPanel view={zugView} /> : null}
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
