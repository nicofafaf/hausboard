import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import QuickTaskPanel from "@/components/haushalt/QuickTaskPanel";
import { requirePerson } from "@/lib/auth";
import { loadQuickTaskPanel } from "@/lib/quickTask";
import { canGuestSeeFloor, canSeeTasks } from "@/lib/access";
import { todayKey } from "@/lib/date";
import { buildHouseView } from "@/lib/haushalt/house";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import "./haus.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus · HausBoard" };

/** Farben für die Punkte; nie allein die Information, der Name steht dabei. */
const PERSON_COLORS = ["#c9a227", "#7bbf9a", "#d08a6a", "#8fa8c8"];

function progressLabel(done: number, total: number): string {
  if (total === 0) return "noch nichts hinterlegt";
  return `${done} von ${total} fertig`;
}

/**
 * Haus nach Etagen: vier kurze Blöcke, je Raum Fortschritt und die Personen,
 * die dort etwas zu tun haben. Private Räume erscheinen nur bei ihren Besitzern.
 */
export default async function HousePage() {
  const viewer = await requirePerson();
  const dayKey = todayKey();
  await settlePendingCompletions();
  const snapshot = await loadSnapshot(dayKey);
  const showPoints = canSeeTasks(viewer);
  const view = buildHouseView(snapshot, showPoints ? viewer.personId : "");
  const quick = showPoints ? await loadQuickTaskPanel(viewer.personId) : null;
  const people = snapshot.people.filter((person) => person.active);
  const colorById = new Map(
    people.map((person, index) => [person.id, PERSON_COLORS[index % PERSON_COLORS.length]]),
  );
  const nameById = new Map(people.map((person) => [person.id, person.name]));
  // Etagen ohne sichtbare Räume (fremde Privatbereiche) fallen ganz weg.
  // Gäste sehen ausschließlich Etage 0 und 1.
  const floors = view.floors.filter(
    (floor) =>
      floor.rooms.length > 0 &&
      (viewer.role !== "GUEST" || canGuestSeeFloor(floor.floor)),
  );
  const openCount = floors.reduce((sum, floor) => sum + floor.openCount, 0);
  const roomCount = floors.reduce((sum, floor) => sum + floor.rooms.length, 0);

  return (
    <DetailPage
      title="Haus"
      context={<p className="stage__day">{openCount} offen</p>}
      nav={navFor(viewer.role)}
      activeHref="/haus"
      back={{ href: "/" }}
      action={<Link href="/meine">Alle Aufgaben</Link>}
    >
      <section className="hero">
        <p className="eyebrow">Haus</p>
        <h1 className="hero__title">
          {floors.length === 1 ? "Eine Etage" : `${floors.length} Etagen`}
        </h1>
        <p className="hero__meta">
          {roomCount} Räume · {openCount} offen
          {showPoints && view.pointsOpen > 0 ? ` · ${view.pointsOpen} Punkte offen` : ""}
        </p>
      </section>

      {quick ? <QuickTaskPanel {...quick} returnTo="/haus" /> : null}

      {floors.map((floor) => {
        const done = floor.rooms.reduce((sum, room) => sum + room.doneCount, 0);
        const total = floor.rooms.reduce((sum, room) => sum + room.taskCount, 0);
        return (
          <section key={floor.floor} className="panel floor">
            <div className="review__head">
              <h2 className="panel__title">{floor.label}</h2>
              <span className="review__label">{progressLabel(done, total)}</span>
            </div>
            <ul className="floor__rooms">
              {floor.rooms.map((room) => (
                <li key={room.areaId} className="floor__room">
                  <Link className="floor__link" href={`/haus/${room.areaId}`}>
                    <span className="floor__name">{room.name}</span>
                    <span className="floor__progress">
                      {progressLabel(room.doneCount, room.taskCount)}
                    </span>
                  </Link>
                  {room.personIds.length > 0 ? (
                    <span className="floor__people">
                      {room.personIds.map((personId) => (
                        <span
                          key={personId}
                          className="floor__dot"
                          style={{ background: colorById.get(personId) ?? "#c9a227" }}
                          title={nameById.get(personId) ?? personId}
                        >
                          {(nameById.get(personId) ?? "?").slice(0, 1)}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </DetailPage>
  );
}
