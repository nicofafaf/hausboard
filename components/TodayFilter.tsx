import Link from "next/link";
import type { TodayFilter } from "@/lib/haushalt/todayFilter";

interface PersonOption {
  id: string;
  name: string;
}

interface AreaOption {
  id: string;
  name: string;
}

interface Props {
  filter: TodayFilter;
  viewerId: string;
  people: PersonOption[];
  areas: AreaOption[];
  visibleCount: number;
  totalCount: number;
}

export default function TodayFilterBar({
  filter,
  viewerId,
  people,
  areas,
  visibleCount,
  totalCount,
}: Props) {
  return (
    <details className="panel filter" open={filter.active}>
      <summary className="filter__summary">
        <span>Aufgaben finden</span>
        <span className="filter__meta">
          {filter.active ? `${visibleCount} von ${totalCount} sichtbar` : "Suche und Filter"}
        </span>
      </summary>
      <form method="get" action="/" className="filter__form" role="search">
        <label className="filter__field filter__field--search">
          <span>Suche</span>
          <input
            type="search"
            name="q"
            defaultValue={filter.q}
            maxLength={80}
            placeholder="Titel, Details oder Bereich"
            className="filter__input"
          />
        </label>
        <label className="filter__field">
          <span>Person</span>
          <select name="person" defaultValue={filter.personId === viewerId ? "mine" : (filter.personId ?? "")}>
            <option value="">Alle</option>
            <option value="mine">Nur ich</option>
            {people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </label>
        <label className="filter__field">
          <span>Bereich</span>
          <select name="area" defaultValue={filter.areaId ?? ""}>
            <option value="">Alle</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {area.name}
              </option>
            ))}
          </select>
        </label>
        <label className="filter__field">
          <span>Status</span>
          <select name="status" defaultValue={filter.status}>
            <option value="all">Alles</option>
            <option value="open">Offen</option>
            <option value="done">Erledigt</option>
          </select>
        </label>
        <div className="filter__actions">
          <button type="submit" className="btn">
            Anwenden
          </button>
          {filter.active ? (
            <Link className="btn btn--quiet" href="/">
              Zurücksetzen
            </Link>
          ) : null}
        </div>
      </form>
    </details>
  );
}
