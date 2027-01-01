import DetailPage from "@/components/shell/DetailPage";
import VerwaltenDeck from "@/components/verwalten/VerwaltenDeck";
import MuellManager from "@/components/verwalten/MuellManager";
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
import { loadMuellAdminData } from "@/lib/muell/store";
import "./verwalten.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Verwalten · HausBoard" };

/**
 * Alles Einrichten an einer Stelle: Personen, Räume, Aufgaben, Zugang.
 * Nur der Admin; vier Blöcke als Karussell.
 */
export default async function ManagePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; ok?: string; fehler?: string }>;
}) {
  const params = await searchParams;
  const viewer = await requireAdminPage();
  const dayKey = todayKey();

  const [people, areas, tasks, snapshot, codes, muellData, taskKosten] = await Promise.all([
    listPeople(),
    loadCatalogAreas(),
    loadTaskCatalog(),
    loadSnapshot(dayKey),
    // Nur ob ein Code gesetzt ist – der Hash selbst bleibt in der Datenbank.
    prisma.person.findMany({ where: { active: true }, select: { id: true, codeHash: true } }),
    loadMuellAdminData(dayKey),
    // W6 P11: Kosten je Aufgabe für das Bearbeiten-Formular.
    prisma.task.findMany({ where: { costCents: { not: null } }, select: { id: true, costCents: true } }),
  ]);
  const costById = new Map(taskKosten.map((row) => [row.id, row.costCents]));
  const muellNotice =
    params.ok === "termin"
      ? "Termin angelegt."
      : params.ok === "geloescht"
        ? "Termin gelöscht."
        : params.ok === "rhythmus"
          ? "Rhythmus gespeichert."
          : params.ok === "rhythmus-weg"
            ? "Rhythmus entfernt."
            : null;
  const muellError = params.fehler ? params.fehler.slice(0, 160) : null;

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
          everyDays: task.rhythm.everyDays ?? null,
          ownerIds: task.ownerIds,
          archived: task.archived,
          lastCompletedOn: lastByTask.get(task.id)?.lastCompletedOn ?? null,
          lastCompletedByName: lastByTask.get(task.id)?.lastCompletedByName ?? null,
          costCents: costById.get(task.id) ?? null,
        }))}
        taskPeople={activePeople.map((person) => ({ id: person.id, name: person.name }))}
        viewer={{ personId: viewer.personId, role: "ADMIN" }}
        access={access}
        sound={effectiveSound(viewer.soundOn, viewer.role)}
        initialTab={params.tab === "muell" ? 4 : 0}
        muellCount={muellData.appointments.length + muellData.cycles.length}
        muell={
          <MuellManager
            view={muellData.view}
            appointments={muellData.appointments}
            cycles={muellData.cycles}
            today={dayKey}
            notice={muellNotice}
            error={muellError}
          />
        }
      />
    </DetailPage>
  );
}
