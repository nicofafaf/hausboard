import type { Metadata } from "next";
import Link from "next/link";
import MuellKarte from "@/components/muell/MuellKarte";
import { canSeeTasks, isAdmin } from "@/lib/access";
import { requireHouseholdPage } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { todayKey, weekKeyOf } from "@/lib/date";
import { completeDeinTagTaskAction } from "@/lib/deintag/actions";
import { buildDeinTagView, type DeinTagTask } from "@/lib/deintag/tag";
import { settlePendingCompletions, loadSnapshot } from "@/lib/repo";
import { shortDate, weekdayLong } from "@/lib/muell/karte";
import { loadMuellKarte } from "@/lib/muell/store";
import { drawAssigneeMap } from "@/lib/zug/view";
import { readWeekDrawState } from "@/lib/zug/server";
import "./tag.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dein Tag · HausBoard" };

const TAG_VISIBLE_TASKS = 3;

function TaskRow({ task, canWork }: { task: DeinTagTask; canWork: boolean }) {
  return (
    <li>
      <form action={completeDeinTagTaskAction}>
        <input type="hidden" name="taskId" value={task.id} />
        <button type="submit" className="tagtask" disabled={!canWork}>
          <span className="tagtask__box" aria-hidden />
          <span className="tagtask__title">
            {task.title}
            {task.overdue ? <span className="tagtask__overdue">überfällig</span> : null}
          </span>
          <span className="tagtask__points">
            {task.points > 0
              ? `${task.points} ${task.points === 1 ? "Punkt" : "Punkte"}`
              : "0 Punkte"}
          </span>
        </button>
      </form>
    </li>
  );
}

function CheckMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

/**
 * „Dein Tag“ am Handy: Vorname, Wochenpunkte, Taler, Gerätedienst, die heute
 * fälligen eigenen Aufgaben zum direkten Abhaken, „Als Nächstes“ mit
 * Müll-Hinweis und die Müllkarte. Kurz, eine Bildschirmhöhe, kein Suchen.
 */
export default async function DeinTagPage() {
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();
  await settlePendingCompletions();

  const snapshot = await loadSnapshot(dayKey);
  const drawState = await readWeekDrawState(weekKeyOf(dayKey));
  const drawAssignees = drawAssigneeMap(drawState.record);
  const [muell, account] = await Promise.all([
    loadMuellKarte(dayKey),
    prisma.talerAccount.findUnique({ where: { id: "haushalt" }, select: { balance: true } }),
  ]);

  const view = buildDeinTagView({
    snapshot,
    viewer: { personId: viewer.personId, name: viewer.name },
    dayKey,
    drawAssignees,
    talerBalance: account?.balance ?? 0,
    muell,
  });
  const canEdit = isAdmin(viewer);
  const canWork = canSeeTasks(viewer);
  // Kurz halten: die ersten drei Aufgaben stehen direkt da, der Rest klappt
  // auf einen Tipp auf – so bleibt „Dein Tag“ nahe an einer Bildschirmhöhe.
  const visibleToday = view.today.slice(0, TAG_VISIBLE_TASKS);
  const hiddenToday = view.today.slice(TAG_VISIBLE_TASKS);

  return (
    <main className="tagpage">
      <header className="tagpage__head">
        <Link className="tagpage__back" href="/" aria-label="Zur Startseite">
          <span aria-hidden>‹</span>
        </Link>
        <div className="tagpage__hello">
          <p className="tagpage__date">
            {weekdayLong(dayKey)}, {shortDate(dayKey)}
          </p>
          <h1 className="tagpage__name">Hallo {view.firstName}</h1>
        </div>
      </header>

      {view.sunday ? (
        <Link className="tagpage__sunday" href="/sonntag">
          <span className="tagpage__sundaytext">
            <strong>Sonntagsritual</strong>
            <span>Woche abschließen und Rückblick</span>
          </span>
          <span className="tagpage__sundayarrow" aria-hidden>
            ›
          </span>
        </Link>
      ) : null}

      <ul className="tagpage__stats" aria-label="Dein Stand">
        <li className="tagpage__stat">
          <span className="tagpage__statval">{view.weekPoints}</span>
          <span className="tagpage__statlabel">
            {view.weekPoints === 1 ? "Punkt diese Woche" : "Punkte diese Woche"}
          </span>
        </li>
        <li className="tagpage__stat">
          <span className="tagpage__statval">{view.talerBalance}</span>
          <span className="tagpage__statlabel">Taler</span>
        </li>
        <li className="tagpage__stat">
          <span className="tagpage__statval tagpage__statval--duty">{view.duty}</span>
          <span className="tagpage__statlabel">Gerät diese Woche</span>
        </li>
      </ul>

      <section className="tagpage__today" aria-labelledby="tag-today-title">
        <header className="tagpage__sectionhead">
          <h2 className="tagpage__sectiontitle" id="tag-today-title">
            Heute
          </h2>
          <span className="tagpage__sectionmeta">
            {view.today.length === 0
              ? view.doneToday.length > 0
                ? "Erledigt"
                : "Nichts offen"
              : `${view.today.length} offen`}
          </span>
        </header>

        <ul className="tagpage__tasks">
          {visibleToday.map((task) => (
            <TaskRow key={task.id} task={task} canWork={canWork} />
          ))}
          {view.doneToday.map((task) => (
            <li key={task.id} className="tagtask tagtask--done">
              <span className="tagtask__box tagtask__box--done" aria-hidden>
                <CheckMark />
              </span>
              <span className="tagtask__title">{task.title}</span>
              <span className="tagtask__points">erledigt</span>
            </li>
          ))}
          {view.today.length === 0 && view.doneToday.length === 0 ? (
            <li className="tagpage__quiet">Heute nichts offen.</li>
          ) : null}
        </ul>
        {hiddenToday.length > 0 ? (
          <details className="tagpage__more">
            <summary className="tagpage__moresum">
              Alle {view.today.length} Aufgaben zeigen
            </summary>
            <ul className="tagpage__tasks tagpage__tasks--more">
              {hiddenToday.map((task) => (
                <TaskRow key={task.id} task={task} canWork={canWork} />
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      <section className="tagpage__next" aria-label="Als Nächstes">
        <div className="tagpage__nextrow">
          <span className="tagpage__nextlabel">Als Nächstes</span>
          {view.next ? (
            <span className="tagpage__nexttask">
              {view.next.overdue ? "Überfällig · " : ""}
              {view.next.title}
            </span>
          ) : (
            <span className="tagpage__nexttask">Nichts offen</span>
          )}
        </div>
        <p className="tagpage__muellhinweis">
          <span className="tagpage__muelllabel">Müll</span>
          {view.muellHint}
        </p>
      </section>

      <MuellKarte view={view.muell} canEdit={canEdit} compact />
    </main>
  );
}
