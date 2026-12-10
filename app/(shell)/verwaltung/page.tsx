import AdminPanel from "@/components/admin/AdminPanel";
import TaskManager from "@/components/admin/TaskManager";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import { isAdmin } from "@/lib/access";
import { requireFamily } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { loadCatalogAreas, loadTaskCatalog, listPeople } from "@/lib/repo";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einrichten · HausBoard" };

export default async function AdminPage() {
  const viewer = await requireFamily();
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
      nav={AREA_NAV}
      activeHref="/bereich/verwaltung"
      back={{ href: "/bereich/verwaltung", label: "Einrichten" }}
    >
      <section className="hero">
        <p className="eyebrow">Einrichten · {viewer.name}</p>
        <h1 className="hero__title">Einrichten</h1>
        <p className="hero__meta">
          Aufgaben, Bereiche und Familien-Codes · Änderungen gelten sofort für Heute, Woche, Räume
          und TV
        </p>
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

      <p className="panel__hint">
        Familien-Codes lassen sich nicht anzeigen, nur ersetzen – gespeichert ist ausschließlich
        ein gesalzener Hash. Diese Seite ist für alle Familienmitglieder da; Codes nur für Admins.
      </p>
    </DetailPage>
  );
}
