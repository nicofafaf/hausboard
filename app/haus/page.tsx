import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import FloorPlan from "@/components/house/FloorPlan";
import DetailPage from "@/components/shell/DetailPage";
import { requireFamily } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildTodayView, type TaskView } from "@/lib/haushalt/board";
import { openPeopleFor, todayProgress } from "@/lib/haushalt/floorPlan";
import { buildHouseView, isKnownFloor } from "@/lib/haushalt/house";
import { loadSnapshot } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
import "./haus.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus · HausBoard" };

/**
 * Haus: ein Geschoss groß und flach, offene Arbeit im Licht. Wischen und
 * Pfeiltasten wechseln das Geschoss, ein Tipp auf den Raum zeigt seine
 * Aufgaben. Rechts nur Personen, die wirklich Punkte offen haben.
 */
export default async function HousePage({
  searchParams,
}: {
  searchParams: Promise<{ stock?: string }>;
}) {
  const params = await searchParams;
  const dayKey = todayKey();
  const viewer = await requireFamily();
  const snapshot = await loadSnapshot(dayKey);
  const viewerId = viewer.personId;

  const view = buildHouseView(snapshot, viewerId);
  const selected = params.stock && isKnownFloor(params.stock) ? params.stock : "EG";
  const floor = view.floors.find((entry) => entry.floor === selected) ?? view.floors[0];

  const today = buildTodayView(snapshot, viewerId);
  const people = snapshot.people.filter((person) => person.active);
  const peopleOpen = openPeopleFor(
    today.groups.map((group) => ({ personId: group.personId, tasks: group.tasks })),
    people,
  );

  // Jede Aufgabe genau einmal: Pool plus die Listen der Personen.
  const tasks: TaskView[] = [];
  const seen = new Set<string>();
  for (const task of [...today.pool, ...today.groups.flatMap((group) => group.tasks)]) {
    if (seen.has(task.id)) continue;
    seen.add(task.id);
    tasks.push(task);
  }
  const progress = todayProgress(tasks);
  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <DetailPage
      title="Haus"
      context={<p className="stage__day">{floor.label}</p>}
      nav={AREA_NAV}
      activeHref="/haus"
      back={{ href: "/", label: "Heute" }}
    >
      <div className="haus">
        <p className="haus__lead">
          <strong>{view.openCount} offen</strong>
          <span>{floor.rooms.length} Räume</span>
          <em>{floor.label}</em>
        </p>

        <div className="haus__grid">
          <FloorPlan floors={view.floors} active={floor.floor} />

          {peopleOpen.length > 0 ? (
            <aside className="haus__people" aria-label="Personen mit offenen Punkten">
              <h2 className="haus__people-title">Offen bei</h2>
              {peopleOpen.map((person) => (
                <div key={person.id} className="haus__person">
                  <AvatarPortrait seed={person.seed} className="haus__person-face" />
                  <span className="haus__person-body">
                    <span className="haus__person-name">{person.name}</span>
                    <span className="haus__person-points">
                      {person.points === 1 ? "1 Punkt offen" : `${person.points} Punkte offen`}
                    </span>
                  </span>
                </div>
              ))}
            </aside>
          ) : null}
        </div>

        <div className="haus__progress">
          <p className="haus__progress-line">
            <span>
              <strong>
                {progress.done} von {progress.total}
              </strong>{" "}
              heute
            </span>
            <span>{percent} %</span>
          </p>
          <div
            className="haus__bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
            aria-label="Heute erledigt"
          >
            <span style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>
    </DetailPage>
  );
}
