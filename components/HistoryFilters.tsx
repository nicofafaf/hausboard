import { Leiste } from "@/components/ui/hb";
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
        <Leiste
          ariaLabel="Person filtern"
          value={personId ?? "all"}
          items={[
            { id: "all", label: "Alle", href: href(null, range), symbol: "user" },
            ...people.map((person) => ({
              id: person.id,
              label: person.name,
              href: href(person.id, range),
              symbol: "user" as const,
            })),
          ]}
        />
      </div>

      <div className="picker" role="group" aria-label="Zeitraum filtern">
        <span className="picker__label">Zeitraum: {HISTORY_RANGES.find((option) => option.value === range)?.label ?? ""}</span>
        <Leiste
          ariaLabel="Zeitraum filtern"
          value={range}
          items={HISTORY_RANGES.map((option) => ({
            id: option.value,
            label: option.label,
            href: href(personId, option.value),
            symbol: "calendar" as const,
          }))}
        />
      </div>
    </div>
  );
}
