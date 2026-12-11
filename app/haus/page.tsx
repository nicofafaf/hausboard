import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { requireFamily } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildHouseView } from "@/lib/haushalt/house";
import { loadSnapshot, settlePendingCompletions } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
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
  const viewer = await requireFamily();
  const dayKey = todayKey();
  await settlePendingCompletions();
  const snapshot = await loadSnapshot(dayKey);
  const view = buildHouseView(snapshot, viewer.personId);
  const people = snapshot.people.filter((person) => person.active);
  const colorById = new Map(
    people.map((person, index) => [person.id, PERSON_COLORS[index % PERSON_COLORS.length]]),
  );
  const nameById = new Map(people.map((person) => [person.id, person.name]));
  // Etagen ohne sichtbare Räume (fremde Privatbereiche) fallen ganz weg.
  const floors = view.floors.filter((floor) => floor.rooms.length > 0);

  return (
    <DetailPage
      title="Haus"
      context={<p className="stage__day">{view.openCount} offen</p>}
      nav={AREA_NAV}
      activeHref="/haus"
      back={{ href: "/", label: "Heute" }}
    >
      <section className="hero">
        <p className="eyebrow">Haus</p>
        <h1 className="hero__title">
          {floors.length === 1 ? "Eine Etage" : `${floors.length} Etagen`}
        </h1>
        <p className="hero__meta">
          {view.roomCount} Räume · {view.openCount} offen
          {view.pointsOpen > 0 ? ` · ${view.pointsOpen} Punkte offen` : ""}
        </p>
      </section>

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
