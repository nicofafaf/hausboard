import type { Metadata } from "next";
import { cookies } from "next/headers";
import TvRuheShell from "@/components/tv/TvRuheShell";
import { requireHouseholdPage } from "@/lib/auth";
import {
  addDays,
  formatLongDate,
  isoWeekNumber,
  startOfIsoWeek,
  todayKey,
  weekKeyOf,
  weekdayIndex,
  weekdayShort,
  type DayKey,
} from "@/lib/date";
import { loadSnapshot } from "@/lib/repo";
import { buildWeekView } from "@/lib/haushalt/board";
import { deviceRotationForWeek } from "@/lib/haushalt/deviceRotation";
import { drawAssigneeMap } from "@/lib/zug/view";
import { readWeekDrawState } from "@/lib/zug/server";
import { ladeWochenplan } from "@/lib/haushalt/wochenplan";
import Wochenplan from "@/components/haushalt/Wochenplan";
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import "./woche.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Woche · HausBoard" };

const TASK_LIMIT = 5;
const WOCHENTAG_KURZ_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface WeekColumn {
  key: string;
  label: string;
  tasks: Array<{
    id: string;
    title: string;
    overdue: boolean;
    done: boolean;
  }>;
  more: number;
  openCount: number;
  duty: string;
  free: boolean;
  pool: boolean;
}

/**
 * Woche als ruhige Seite: oben der Kalenderstreifen mit heute in Messing,
 * darunter ein Raster je Person. Jede Spalte nennt ihre Pflicht aus der
 * Rotation (Spülmaschine, Waschmaschine) oder zeigt „Diese Woche frei“.
 * W8 P1: Kopfzeile, Wochentage und Pflichten in der gewählten Sprache.
 */
export default async function WeekPage() {
  await requireHouseholdPage();
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
  const tagKurz = (key: DayKey): string => {
    if (sprache === "en") return WOCHENTAG_KURZ_EN[weekdayIndex(key)] ?? weekdayShort(key);
    return weekdayShort(key);
  };
  const moreLabel = (count: number): string =>
    count === 1 ? tr("woche.weitere1") : tr("woche.weitereN", { n: count });
  const dienstName = (name: string): string => {
    if (sprache !== "en") return name;
    const key = `woche.dienst.${name.toLowerCase()}`;
    const uebersetzt = t(sprache, key);
    return uebersetzt === key ? name : uebersetzt;
  };

  const dayKey = todayKey();
  const snapshot = await loadSnapshot(dayKey);
  const weekKey = weekKeyOf(dayKey);
  const drawState = await readWeekDrawState(weekKey);
  const drawAssignees = drawAssigneeMap(drawState.record);
  const view = buildWeekView(snapshot, drawAssignees);
  const rotation = deviceRotationForWeek(dayKey);
  const wochenplan = await ladeWochenplan();

  const start = startOfIsoWeek(dayKey);
  const days: DayKey[] = Array.from({ length: 7 }, (_, index) => addDays(start, index));

  const dutyFor = (personId: string | null): { duty: string; free: boolean } => {
    if (!personId) return { duty: "", free: false };
    if (personId === rotation.free.personId) return { duty: tr("woche.frei"), free: true };
    const duties = rotation.entries
      .filter((entry) => entry.personId === personId)
      .map((entry) => dienstName(entry.dutyName));
    return { duty: duties.join(" · "), free: false };
  };

  const columns: WeekColumn[] = view.groups
    .filter((group) => group.key !== "shared" || group.tasks.length > 0)
    .map((group) => {
      const shown = group.tasks.slice(0, TASK_LIMIT);
      const { duty, free } = dutyFor(group.personId);
      return {
        key: group.key,
        label: group.label,
        tasks: shown.map((task) => ({
          id: task.id,
          title: task.title,
          overdue: task.overdue,
          done: !task.due || task.completedInPeriod,
        })),
        more: Math.max(0, group.tasks.length - shown.length),
        openCount: group.openCount,
        duty,
        free,
        pool: group.key === "shared",
      };
    });

  return (
    <TvRuheShell
      page="woche"
      title={tr("woche.titel")}
      dateLabel={formatLongDate(dayKey)}
      meta={tr("woche.meta", { kw: isoWeekNumber(dayKey), range: view.rangeLabel })}
    >
      <section className="rhp__stage" aria-label={tr("woche.wochenplan")}>
        <div className="rhp__weekbar">
          <ol className="rhp__weekstrip" aria-label={tr("woche.dieseWoche")} data-woche-strip>
            {days.map((key) => {
              const today = key === dayKey;
              return (
                <li
                  key={key}
                  className={today ? "rhp__day is-today" : "rhp__day"}
                  data-woche-heute={today ? "true" : undefined}
                  data-woche-tag={key}
                  aria-current={today ? "date" : undefined}
                  title={formatLongDate(key)}
                >
                  <span className="rhp__dayname">{today ? tr("woche.heute") : tagKurz(key)}</span>
                  <span className="rhp__daynum">
                    {key.slice(8, 10)}.{key.slice(5, 7)}.
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        {columns.length === 0 ? (
          <p className="rhp__empty">{tr("woche.nichtsSteht")}</p>
        ) : (
          <div
            className="rhp__week"
            data-woche-grid
            style={{ ["--rhp-cols" as string]: String(columns.length) }}
          >
            {columns.map((column) => (
              <article
                key={column.key}
                className={column.free ? "rhp__col is-free" : "rhp__col"}
                data-woche-person={column.key}
                data-woche-name={column.label}
                data-woche-frei={column.free ? "true" : undefined}
                data-pool={column.pool ? "true" : undefined}
              >
                <header className="rhp__colhead">
                  <h2 className="rhp__colname">{column.label}</h2>
                  {column.pool ? (
                    <p className="rhp__duty">
                      {column.openCount === 1 ? tr("woche.offen1") : tr("woche.offenN", { n: column.openCount })}
                    </p>
                  ) : column.duty ? (
                    <p className={column.free ? "rhp__duty is-free" : "rhp__duty"} data-woche-dienst>
                      {column.duty}
                    </p>
                  ) : null}
                </header>

                {column.tasks.length > 0 ? (
                  <ul className="rhp__tasks">
                    {column.tasks.map((task) => (
                      <li
                        key={task.id}
                        className={
                          task.overdue
                            ? "rhp__task is-overdue"
                            : task.done
                              ? "rhp__task is-done"
                              : "rhp__task"
                        }
                        data-woche-task={task.id}
                        data-overdue={task.overdue ? "true" : undefined}
                        aria-label={task.overdue ? `${task.title}, ${tr("task.ueberfaellig")}` : task.title}
                      >
                        {task.overdue ? (
                          <span className="rhp__flag" aria-hidden="true">
                            !
                          </span>
                        ) : null}
                        <span className="rhp__tasktitle" title={task.title}>
                          {task.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rhp__calm">{tr("woche.nichtsOffen")}</p>
                )}

                {column.more > 0 ? (
                  <p className="rhp__more" data-woche-more>
                    {moreLabel(column.more)}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        )}

        <Wochenplan plan={wochenplan} />
      </section>
    </TvRuheShell>
  );
}
