import HistoryFilters from "@/components/HistoryFilters";
import DetailPage from "@/components/shell/DetailPage";
import { undoCompletionByIdAction } from "@/lib/haushalt/actions";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import {
  buildHistory,
  completionsLabel,
  parseHistoryRange,
  pointsLabel,
  rangeStart,
} from "@/lib/haushalt/history";
import { listPeople, loadHistoryEntries } from "@/lib/repo";
import { AREA_NAV } from "@/lib/shell/nav";
import type { PersonRecord } from "@/lib/types";
import "./verlauf.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Verlauf · HausBoard" };

/**
 * Verlauf als ruhige Zeitachse: Heute oben, darunter die Tage. Jede Zeile
 * nennt Aufgabe, Raum, Person und Punkte. Wer nichts beigetragen hat, bekommt
 * kein leeres Kästchen.
 */
export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ person?: string; range?: string }>;
}) {
  const params = await searchParams;
  const viewer = await requireHouseholdPage();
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
    <DetailPage
      title="Verlauf"
      context={<p className="stage__day">{view.periodLabel}</p>}
      nav={AREA_NAV}
      activeHref="/verlauf"
      back={{ href: "/", label: "Heute" }}
    >
      <header className="verlauf__head">
        <h1 className="verlauf__title">Wer hat was erledigt</h1>
        <p className="verlauf__meta">
          {completionsLabel(view.totalCount)} · {pointsLabel(view.totalPoints)} ·{" "}
          {view.periodLabel}
        </p>
      </header>

      <div className="verlauf__filters">
        <HistoryFilters people={people} personId={personId} range={range} />
      </div>

      {view.days.length === 0 ? (
        <p className="verlauf__empty">Keine Erledigungen in diesem Zeitraum.</p>
      ) : (
        <ol className="verlauf__days">
          {view.days.map((day) => (
            <li key={day.dayKey} className="verlauf__day">
              <h2 className="verlauf__date">{day.label}</h2>
              <ul className="verlauf__entries">
                {day.rows.map((row) => (
                  <li key={row.id} className="verlauf__entry">
                    <div className="verlauf__main">
                      <p className="verlauf__task">{row.taskTitle}</p>
                      <p className="verlauf__detail">
                        {row.areaName} · {row.guestName ? `Gast ${row.guestName}` : row.personName}
                        {row.source === "GUEST" ? "" : ` · ${row.sourceLabel}`}
                        {row.timeLabel ? ` · ${row.timeLabel} Uhr` : ""}
                      </p>
                    </div>
                    <div className="verlauf__side">
                      <span className="verlauf__points">{pointsLabel(row.points)}</span>
                      {row.canUndo ? (
                        <form action={undoCompletionByIdAction} className="verlauf__undo">
                          <input type="hidden" name="completionId" value={row.id} />
                          <button type="submit" className="verlauf__undo-btn">
                            Rückgängig
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </DetailPage>
  );
}
