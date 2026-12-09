import HistoryFilters from "@/components/HistoryFilters";
import { undoCompletionByIdAction } from "@/lib/haushalt/actions";
import { requireFamily } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildHistory, parseHistoryRange, rangeStart } from "@/lib/haushalt/history";
import { listPeople, loadHistoryEntries } from "@/lib/repo";
import type { PersonRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; range?: string }>;
}) {
  const params = await searchParams;
  const viewer = await requireFamily();
  const dayKey = todayKey();

  const people: PersonRecord[] = (await listPeople()).map((person) => ({
    id: person.id,
    name: person.name,
    role: person.role,
    rotationOrder: person.rotationOrder,
    active: person.active,
  }));

  const range = parseHistoryRange(params.range);
  const personId =
    params.person && people.some((person) => person.id === params.person)
      ? params.person
      : null;

  const entries = await loadHistoryEntries({
    personId,
    from: rangeStart(dayKey, range),
    viewerId: viewer.personId,
  });
  const view = buildHistory(entries, people, dayKey, { personId, range });

  return (
    <div className="page">
      <section className="hero">
        <p className="eyebrow">Verlauf</p>
        <h1 className="hero__title">Wer hat was erledigt</h1>
        <p className="hero__meta">
          {view.totalCount} Erledigungen · {view.totalPoints} Punkte · {view.periodLabel}
        </p>
      </section>

      <HistoryFilters people={people} personId={personId} range={range} />

      <section className="totals" aria-label="Punkte im Zeitraum">
        {view.totals.map((total) => (
          <div key={total.personId} className="total">
            <span className="total__name">{total.name}</span>
            <span className="total__points">{total.points} P.</span>
            <span className="total__count">{total.count} Einträge</span>
          </div>
        ))}
      </section>

      {view.days.length === 0 ? (
        <p className="empty">Keine Erledigungen in diesem Zeitraum.</p>
      ) : (
        <div className="history">
          {view.days.map((day) => (
            <section key={day.dayKey} className="history__day">
              <h2 className="history__date">{day.label}</h2>
              <ul className="history__list">
                {day.rows.map((row) => (
                  <li key={row.id} className="entry">
                    <div className="entry__main">
                      <p className="entry__task">{row.taskTitle}</p>
                      <p className="entry__meta">
                        {row.areaName} · {row.personName} · {row.sourceLabel} ·{" "}
                        {row.timeLabel ? `${row.timeLabel} Uhr` : ""}
                      </p>
                    </div>
                    <div className="entry__side">
                      <span className="entry__points">{row.points} P.</span>
                      {row.canUndo ? (
                        <form action={undoCompletionByIdAction} className="inline">
                          <input type="hidden" name="completionId" value={row.id} />
                          <button type="submit" className="btn btn--quiet">
                            Rückgängig
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      <p className="panel__hint">
        Rückgängig geht nur für Erledigungen von heute und gestern. Punkte werden bei
        Korrekturen wieder abgezogen – sonst gibt es keine Abzüge.
      </p>
    </div>
  );
}
