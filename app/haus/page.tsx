import Link from "next/link";
import HousePlan, { HouseRoomLink } from "@/components/house/HousePlan";
import { formatLongDate, todayKey } from "@/lib/date";
import { buildHouseView, isKnownFloor } from "@/lib/haushalt/house";
import { loadSnapshot } from "@/lib/repo";
import { requireFamily } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haus · HausBoard" };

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

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Haus · {formatLongDate(dayKey)}</p>
        <h1 className="hero__title">Zuhause</h1>
        <p className="hero__meta">
          {view.roomCount} Bereiche · {view.openCount} offen · {view.pointsOpen} Punkte offen
        </p>
      </section>

      <nav className="floors" aria-label="Stockwerk wählen">
        {view.floors.map((entry) => {
          const active = entry.floor === floor.floor;
          return (
            <Link
              key={entry.floor}
              href={`/haus?stock=${entry.floor}`}
              className={active ? "floor-tab floor-tab--active" : "floor-tab"}
              aria-current={active ? "page" : undefined}
            >
              <span className="floor-tab__short">{entry.short}</span>
              <span className="floor-tab__count">
                {entry.openCount > 0 ? `${entry.openCount} offen` : "frei"}
              </span>
            </Link>
          );
        })}
      </nav>

      <HousePlan floor={floor} />

      <div className="legend" aria-label="Legende">
        <span className="legend__item legend__item--open">offen</span>
        <span className="legend__item legend__item--done">erledigt</span>
        <span className="legend__item legend__item--overdue">überfällig</span>
        <span className="legend__item legend__item--private">privat</span>
      </div>

      <section className="board">
        <header className="board__head">
          <h2>{floor.label}</h2>
          <p>
            {floor.rooms.length} Räume · {floor.openCount} offen · {floor.pointsOpen} P. offen
          </p>
        </header>
        <div className="roomgrid">
          {floor.rooms.map((room) => (
            <HouseRoomLink key={room.areaId} room={room} />
          ))}
        </div>
      </section>

      <p className="panel__hint">
        Der Grundriss ist schematisch: Positionen und Größen sind gestalterisch gesetzt, keine
        Messwerte. Aufgaben, Punkte und letzte Erledigung kommen aus dem echten Bestand.
      </p>
    </div>
  );
}
