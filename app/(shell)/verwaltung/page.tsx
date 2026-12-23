import Link from "next/link";
import { redirect } from "next/navigation";
import AdminPanel from "@/components/admin/AdminPanel";
import TaskManager from "@/components/admin/TaskManager";
import DetailPage from "@/components/shell/DetailPage";
import { Icon, Karte, PrimaerKnopf } from "@/components/ui/hb";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import SecurityGate from "@/components/settings/SecurityGate";
import { ADMIN_NAV, AREA_NAV } from "@/lib/shell/nav";
import { isAdmin } from "@/lib/access";
import { requireHouseholdPage } from "@/lib/auth";
import { loadCatalogAreas, loadSnapshot, loadTaskCatalog, listPeople } from "@/lib/repo";
import { buildTaskViews } from "@/lib/haushalt/board";
import { residents } from "@/lib/haushalt/residents";
import { todayKey } from "@/lib/date";
import { isSecurityUnlocked } from "@/lib/security/phrase";
import { securityPhraseStatus } from "@/lib/security/store";
import "@/components/settings/codechange.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Einrichten · HausBoard" };

export default async function AdminPage() {
  const viewer = await requireHouseholdPage();
  const admin = isAdmin(viewer);
  // Der Admin richtet alles unter /verwalten ein; ein zweiter Weg bleibt nicht.
  if (admin) redirect("/verwalten");

  const [people, tasks, areas, phraseStatus, securityUnlocked, snapshot] = await Promise.all([
    listPeople(),
    loadTaskCatalog(),
    loadCatalogAreas(),
    securityPhraseStatus(viewer.personId),
    isSecurityUnlocked(viewer.personId),
    loadSnapshot(todayKey()),
  ]);
  // „Wer sie zuletzt gemacht hat und wann“ kommt aus dem Erledigungs-Verlauf.
  const lastByTask = new Map(buildTaskViews(snapshot).map((task) => [task.id, task]));

  const activePeople = residents(people);

  return (
    <DetailPage
      title="Einrichten"
      icon="settings"
      context={
        <p className="stage__day">
          {viewer.name} · {admin ? "Admin" : "Familie"}
        </p>
      }
      nav={admin ? ADMIN_NAV : AREA_NAV}
      activeHref="/verwaltung"
      back={{ href: "/" }}
      action={<Link href="/personen">Personen</Link>}
    >
      {admin && !securityUnlocked ? (
        <SecurityGate compact hasPhrase={phraseStatus.hasPhrase} />
      ) : null}
      <section className="hero">
        <h1 className="hero__title"><Icon name="settings" size={28} /> Einrichten</h1>
      </section>

      <Karte as="section" id="dein-code">
        <h2 className="panel__title"><Icon name="settings" size={20} /> Dein Code</h2>
        <CodeChangeForm
          personId={viewer.personId}
          personName={viewer.name}
          requireOld={!admin}
        />
      </Karte>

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
          lastCompletedOn: lastByTask.get(task.id)?.lastCompletedOn ?? null,
          lastCompletedByName: lastByTask.get(task.id)?.lastCompletedByName ?? null,
        }))}
        people={activePeople.map((person) => ({ id: person.id, name: person.name }))}
        viewer={{ personId: viewer.personId, role: viewer.role }}
      />

      {admin ? (
        <Karte as="section">
          <h2 className="panel__title"><Icon name="user" size={20} /> Personen</h2>
          <div className="settings__row">
            <PrimaerKnopf href="/personen">Rollen und Rechte</PrimaerKnopf>
          </div>
        </Karte>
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
        />
      ) : null}
    </DetailPage>
  );
}
