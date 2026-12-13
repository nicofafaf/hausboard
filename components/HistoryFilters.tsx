import Link from "next/link";
import { HISTORY_RANGES, type HistoryRange } from "@/lib/haushalt/history";
import type { PersonRecord } from "@/lib/types";

function href(personId: string | null, range: HistoryRange): string {
  const params = new URLSearchParams();
  if (personId) params.set("person", personId);
  params.set("range", range);
  return `/verlauf?${params.toString()}`;
}

/** Filter Person und Zeitraum – einfache Links, kein JavaScript nötig. */
export default function HistoryFilters({
  people,
  personId,
  range,
}: {
  people: PersonRecord[];
  personId: string | null;
  range: HistoryRange;
}) {
  return (
    <div className="filters">
      <div className="picker" role="group" aria-label="Person filtern">
        <span className="picker__label">Person: {personId ? people.find((entry) => entry.id === personId)?.name ?? "Alle" : "Alle"}</span>
        <div className="picker__chips">
          <Link
            href={href(null, range)}
            className={personId === null ? "chip chip--active" : "chip"}
          >
            Alle
          </Link>
          {people.map((person) => (
            <Link
              key={person.id}
              href={href(person.id, range)}
              className={person.id === personId ? "chip chip--active" : "chip"}
            >
              {person.name}
            </Link>
          ))}
        </div>
      </div>

      <div className="picker" role="group" aria-label="Zeitraum filtern">
        <span className="picker__label">Zeitraum: {HISTORY_RANGES.find((option) => option.value === range)?.label ?? ""}</span>
        <div className="picker__chips">
          {HISTORY_RANGES.map((option) => (
            <Link
              key={option.value}
              href={href(personId, option.value)}
              className={option.value === range ? "chip chip--active" : "chip"}
            >
              {option.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
