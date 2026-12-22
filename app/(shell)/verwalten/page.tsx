import DetailPage from "@/components/shell/DetailPage";
import VerwaltenDeck from "@/components/verwalten/VerwaltenDeck";
import { ADMIN_NAV } from "@/lib/shell/nav";
import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKey } from "@/lib/date";
import { buildTaskViews } from "@/lib/haushalt/board";
import { buildFairness } from "@/lib/haushalt/fairness";
import { residents } from "@/lib/haushalt/residents";
import { loadCatalogAreas, loadSnapshot, loadTaskCatalog, listPeople } from "@/lib/repo";
import { effectiveSound } from "@/lib/sound/tones";
import { managePeople, manageRooms } from "@/lib/verwalten/model";
import "./verwalten.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Verwalten · HausBoard" };

/**
 * Alles Einrichten an einer Stelle: Personen, Räume, Aufgaben, Zugang.
 * Nur der Admin; vier Blöcke als Karussell.
 */
export default async function ManagePage() {
  const viewer = await requireAdminPage();
  const dayKey = todayKey();

  const [people, areas, tasks, snapshot, codes] = await Promise.all([
    listPeople(),
    loadCatalogAreas(),
    loadTaskCatalog(),
    loadSnapshot(dayKey),
    // Nur ob ein Code gesetzt ist – der Hash selbst bleibt in der Datenbank.
    prisma.person.findMany({ where: { active: true }, select: { id: true, codeHash: true } }),
  ]);

  const activePeople = people.filter((person) => person.active);
  const views = buildTaskViews(snapshot);
  const fairness = buildFairness(
    residents(snapshot.people),
    snapshot.completions,
    views,
    dayKey,
  );
  const lastByTask = new Map(views.map((task) => [task.id, task]));
  const codeById = new Map(codes.map((row) => [row.id, Boolean(row.codeHash)]));

  const access = activePeople.map((person) => ({
    name: person.name,
    hasCode: codeById.get(person.id) ?? false,
  }));

  return (
    <DetailPage
      title="Verwalten"
      context={
        <p className="stage__day">
          {activePeople.length} Personen · {areas.length} Räume
        </p>
      }
      nav={ADMIN_NAV}
      activeHref="/verwalten"
      back={{ href: "/" }}
    >
      <VerwaltenDeck
        people={managePeople(
          activePeople.map((person) => ({
            id: person.id,
            name: person.name,
            role: person.role,
            photo: person.photo,
          })),
          fairness,
        )}
        rooms={manageRooms(
          areas.map((area) => ({
            id: area.id,
            name: area.name,
            floor: area.floor,
            type: area.type,
            ownerIds: area.ownerIds,
          })),
          tasks,
        )}
        tasks={tasks.map((task) => ({
          id: task.id,
          areaId: task.areaId,
          areaName: task.areaName,
          title: task.title,
          details: task.details,
          points: task.points,
          scope: task.scope,
          rhythmType: task.rhythm.type,
          dueOn: task.dueOn,
          ownerIds: task.ownerIds,
          archived: task.archived,
          lastCompletedOn: lastByTask.get(task.id)?.lastCompletedOn ?? null,
          lastCompletedByName: lastByTask.get(task.id)?.lastCompletedByName ?? null,
        }))}
        taskPeople={activePeople.map((person) => ({ id: person.id, name: person.name }))}
        viewer={{ personId: viewer.personId, role: "ADMIN" }}
        access={access}
        sound={effectiveSound(viewer.soundOn, viewer.role)}
      />
    </DetailPage>
  );
}
