import type { Metadata } from "next";
import TvRuheShell from "@/components/tv/TvRuheShell";
import { requirePerson } from "@/lib/auth";
import {
  addDays,
  formatLongDate,
  todayKey,
  weekdayShort,
  type DayKey,
} from "@/lib/date";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import {
  staleWastePickups,
  type WastePickup,
} from "@/lib/haushalt/waste";
import { buildOverviewWaste } from "@/lib/tv/overview";
import { ensureWasteTerms } from "@/lib/haushalt/wasteSync";
import "./muell.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Müll · HausBoard" };

/** Kurzes Datum für die Terminliste, z. B. „Di 29.12.“. */
function shortDay(date: DayKey): string {
  return `${weekdayShort(date)} ${date.slice(8, 10)}.${date.slice(5, 7)}.`;
}

interface MuellRow {
  key: string;
  label: string;
  dateLabel: string;
  owner: string;
}

function overdueRow(pickup: WastePickup): MuellRow {
  const by = pickup.confirmation?.putOutByName;
  return {
    key: `overdue|${pickup.kind}|${pickup.date}`,
    label: pickup.label,
    dateLabel: shortDay(pickup.date),
    owner: by ? `${by} · noch nicht reingeholt` : "Rausgestellt · noch nicht reingeholt",
  };
}

const MAX_ROWS = 5;

/**
 * Müllplan als ruhige TV-Seite: oben die nächste Abholung groß mit Wochentag,
 * Datum, Tonne und Zuständiger, darunter die nächsten Termine. Was noch nicht
 * reingeholt wurde, steht in Messing oben in der Liste.
 */
export default async function WastePage() {
  await requirePerson();
  const dayKey = todayKey();
  await ensureWasteTerms({ today: dayKey });
  const [schedules, exceptions, snapshot] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    loadSnapshot(dayKey),
  ]);
  const confirmations = await listWasteConfirmations(addDays(dayKey, -120), addDays(dayKey, 8));

  const view = buildOverviewWaste(
    schedules,
    exceptions,
    confirmations,
    dayKey,
    snapshot.people,
    snapshot.pauses,
  );
  const overdue = staleWastePickups(confirmations, dayKey).map(overdueRow);
  const upcomingBudget = Math.max(0, MAX_ROWS - overdue.length);
  const upcoming: MuellRow[] = view.upcoming.slice(0, upcomingBudget).map((pickup) => ({
    key: pickup.key,
    label: pickup.label,
    dateLabel: pickup.dateLabel,
    owner: pickup.ownerLabel,
  }));
  const rows = [...overdue, ...upcoming];
  const hasNext = Boolean(view.nextDate) && view.nextPickups.length > 0;

  return (
    <TvRuheShell page="muell" title="Müll" dateLabel={formatLongDate(dayKey)}>
      <section className="rhp__stage" aria-label="Müllplan">
        {!hasNext && rows.length === 0 ? (
          <p className="rhp__empty" data-muell-empty>
            Nichts steht an.
          </p>
        ) : (
          <div className="rhp__waste">
            {hasNext && view.nextDate ? (
              <article
                className="rhp__next"
                data-muell-next
                data-muell-next-date={view.nextDate}
              >
                <p className="rhp__eyebrow">Nächste Abholung</p>
                <div className="rhp__nextrow">
                  <div className="rhp__nextmain">
                    <p className="rhp__nextwhen" data-muell-next-when>
                      {view.nextWhen}
                    </p>
                    <p className="rhp__nextdate" data-muell-next-when-date>
                      {formatLongDate(view.nextDate)}
                    </p>
                  </div>
                  <ul className="rhp__nextbins">
                    {view.nextPickups.map((pickup) => (
                      <li
                        key={pickup.key}
                        className="rhp__nextbin"
                        data-muell-next-kind={pickup.kind}
                      >
                        <span className="rhp__nextkind" data-muell-next-label>
                          {pickup.label}
                        </span>
                        <span className="rhp__nextowner" data-muell-next-owner>
                          {pickup.ownerLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            ) : null}

            {rows.length > 0 ? (
              <div className="rhp__listwrap">
                <h2 className="rhp__listtitle">Nächste Termine</h2>
                {overdue.length > 0 ? (
                  <div className="rhp__overdue" data-muell-overdue>
                    <p className="rhp__overduetitle">Überfällig</p>
                    <ul className="rhp__list">
                      {overdue.map((row) => (
                        <li
                          key={row.key}
                          className="rhp__row is-overdue"
                          data-muell-row="overdue"
                          data-overdue="true"
                        >
                          <span className="rhp__rowbin">{row.label}</span>
                          <span className="rhp__rowdate">{row.dateLabel}</span>
                          <span className="rhp__rowowner">{row.owner}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {upcoming.length > 0 ? (
                  <ul className="rhp__list" data-muell-list>
                    {upcoming.map((row) => (
                      <li key={row.key} className="rhp__row" data-muell-row="upcoming">
                        <span className="rhp__rowbin">{row.label}</span>
                        <span className="rhp__rowdate">{row.dateLabel}</span>
                        <span className="rhp__rowowner">{row.owner}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </section>
    </TvRuheShell>
  );
}
