import AdminPanel from "@/components/admin/AdminPanel";
import TaskManager from "@/components/admin/TaskManager";
import DetailPage from "@/components/shell/DetailPage";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import { ADMIN_NAV, AREA_NAV } from "@/lib/shell/nav";
import { isAdmin } from "@/lib/access";
import { requireHouseholdPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadCatalogAreas, loadTaskCatalog, listPeople } from "@/lib/repo";
import "@/components/settings/codechange.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einrichten · HausBoard" };

export default async function AdminPage() {
  const viewer = await requireHouseholdPage();
  const admin = isAdmin(viewer);

  const [people, tasks, areas, guest, guestSessions] = await Promise.all([
    listPeople(),
    loadTaskCatalog(),
    loadCatalogAreas(),
    admin
      ? prisma.guestCode.findFirst({
          where: { revokedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
        })
      : Promise.resolve(null),
    admin
      ? prisma.session.count({ where: { role: "GUEST", expiresAt: { gt: new Date() } } })
      : Promise.resolve(0),
  ]);

  const activePeople = people.filter((person) => person.active);

  return (
    <DetailPage
      title="Einrichten"
      context={
        <p className="stage__day">
          {viewer.name} · {admin ? "Admin" : "Familie"}
        </p>
      }
      nav={admin ? ADMIN_NAV : AREA_NAV}
      activeHref="/verwaltung"
      back={{ href: "/", label: "Heute" }}
    >
      <section className="hero">
        <h1 className="hero__title">Einrichten</h1>
      </section>

      <section className="panel" id="dein-code">
        <h2 className="panel__title">Dein Code</h2>
        <CodeChangeForm
          personId={viewer.personId}
          personName={viewer.name}
          requireOld={!admin}
        />
      </section>

      <TaskManager
        areas={areas.map((area) => ({
          id: area.id,
          name: area.name,
          floor: area.floor,
          type: area.type,
          ownerIds: area.ownerIds,
        }))}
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
        }))}
        people={activePeople.map((person) => ({ id: person.id, name: person.name }))}
        viewer={{ personId: viewer.personId, role: viewer.role }}
      />

      {admin ? (
        <section className="panel">
          <h2 className="panel__title">Personen</h2>
          <div className="settings__row">
            <a className="btn" href="/personen">
              Rollen und Rechte
            </a>
          </div>
        </section>
      ) : null}

      {admin ? (
        <AdminPanel
          people={people.map((person) => ({
            id: person.id,
            name: person.name,
            role: person.role,
            adult: person.adult,
            codeSetAt: person.codeSetAt ? person.codeSetAt.toISOString() : null,
          }))}
          guest={guest ? { expiresAt: guest.expiresAt.toISOString() } : null}
          guestSessions={guestSessions}
        />
      ) : null}
    </DetailPage>
  );
}
