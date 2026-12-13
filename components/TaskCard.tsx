import HandOverForm from "@/components/haushalt/HandOverForm";
import TradeForm from "@/components/haushalt/TradeForm";
import { shortTitle } from "@/lib/haushalt/shortTitles";
import {
  completeTaskAction,
  redeemJokerAction,
  takeTaskAction,
  triggerOnUseAction,
  undoTaskAction,
} from "@/lib/haushalt/actions";
import { completeGuestTaskAction } from "@/lib/guest/actions";
import type { TaskView } from "@/lib/haushalt/board";
import { formatDate } from "@/lib/date";
import type { PersonRecord } from "@/lib/types";

interface TaskCardProps {
  task: TaskView;
  /** Bleibt für Aufrufer erhalten; die Person kommt serverseitig aus der Sitzung. */
  people?: PersonRecord[];
  viewerId: string;
  showArea?: boolean;
  showDetails?: boolean;
  showWeek?: boolean;
  /** Handy-Ansicht: eine Titelzeile, eine Detailzeile, nur die wichtigsten Kennzeichen. */
  compact?: boolean;
  /** Verfügbare Joker der angemeldeten Person. */
  jokers?: number;
  /** Tausch anfragen: Personen zur Auswahl. */
  tradePeople?: { id: string; name: string }[];
  /** Nur ansehen: keine Punkte, keine Aktionen. */
  readOnly?: boolean;
  /** Gast: nur „Übernehmen“, keine Familienaktionen und keine Punkte. */
  guestTake?: boolean;
}

export default function TaskCard({
  task,
  people,
  viewerId,
  showArea = false,
  showDetails = true,
  showWeek = false,
  compact = false,
  jokers = 0,
  tradePeople = [],
  readOnly = false,
  guestTake = false,
}: TaskCardProps) {
  const done = task.completedInPeriod;
  // on_use gibt es nur nach Auslösen – vorher nur "Nach Bedarf auslösen".
  const canComplete = !task.isOnUse || Boolean(task.onUseRequestId);

  return (
    <article
      id={`aufgabe-${task.id}`}
      className={[
        "task",
        compact ? "task--compact" : "",
        readOnly ? "task--readonly" : "",
        guestTake ? "task--guest" : "",
        done ? "task--done" : "",
        task.overdue ? "task--overdue" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <header>
        {showArea ? (
          <p className="task__area">
            {task.areaName}
            {task.floorLabel ? ` · ${task.floorLabel}` : ""}
          </p>
        ) : null}
        <h3 className="task__title">
          <span className="title-full">{task.title}</span>
          <span className="title-short">{shortTitle(task.id, task.title)}</span>
        </h3>
        {showDetails && task.details ? <p className="task__details">{task.details}</p> : null}
        {task.rejectReason ? (
          <p className="task__rework">Nacharbeit: {task.rejectReason}</p>
        ) : null}
      </header>

      {compact ? null : (
        <ul className="tags">
          <li className={done ? "tag tag--success" : "tag"}>
            {done ? "erledigt" : task.statusLabel}
          </li>
          <li className="tag">{task.rhythmLabel}</li>
          {showWeek ? <li className="tag">KW {task.weekNumber}</li> : null}
          {task.voluntary ? <li className="tag tag--private">freiwillig</li> : null}
          {!readOnly && !guestTake && task.points > 0 ? (
            <li className="tag tag--points">{task.points} Punkte</li>
          ) : null}
          <li className="tag tag--quiet">
            {task.lastCompletedOn
              ? `zuletzt ${task.lastCompletedByName ? `${task.lastCompletedByName} · ` : ""}${formatDate(task.lastCompletedOn)}`
              : "noch nie erledigt"}
          </li>
          {task.dueOn ? <li className="tag">fällig {formatDate(task.dueOn)}</li> : null}
          {task.assigneeName ? <li className="tag tag--assignee">{task.assigneeName}</li> : null}
          {task.overdue ? <li className="tag tag--warn">überfällig</li> : null}
          {task.isOnUse && task.onUseRequestId && !done ? (
            <li className="tag tag--warn">angefordert</li>
          ) : null}
        </ul>
      )}

      <div className="task__actions">
        {compact ? (
          <span className="task__status">
            {done ? "erledigt" : task.overdue ? "überfällig" : task.statusLabel}
            {task.points > 0 ? ` · ${task.points} Punkte` : ""}
            {task.assigneeName ? ` · ${task.assigneeName}` : ""}
            {task.lastCompletedByName ? ` · zuletzt ${task.lastCompletedByName}` : ""}
            {task.isOnUse && task.onUseRequestId && !done ? " · angefordert" : ""}
          </span>
        ) : null}
        {done && !guestTake ? (
          <form action={undoTaskAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <input
              type="hidden"
              name="occurrenceKey"
              value={task.completedOccurrenceKey ?? task.occurrenceKey}
            />
            <button type="submit" className="btn btn--quiet">
              Rückgängig
            </button>
          </form>
        ) : task.status === "pending" ? (
          <span className="task__status">wartet auf Bestätigung</span>
        ) : canComplete && !guestTake ? (
          <form action={completeTaskAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="personId" value={viewerId} />
            <button type="submit" className="btn">
              {task.scope === "SHARED" ? "Fertig melden" : "Erledigt"}
            </button>
          </form>
        ) : null}

        {!guestTake && !done && task.status !== "pending" && task.scope === "SHARED" && !task.assigneeId ? (
          <form action={takeTaskAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <button type="submit" className="btn btn--quiet">
              Nehmen
            </button>
          </form>
        ) : null}

        {!guestTake && !done && task.status !== "pending" && jokers > 0 ? (
          <form action={redeemJokerAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <button type="submit" className="btn btn--quiet">
              Joker
            </button>
          </form>
        ) : null}

        {!guestTake && !compact && !done && task.status !== "pending" && tradePeople.length > 0 ? (
          <details className="task__trade">
            <summary>Tauschen</summary>
            <TradeForm taskId={task.id} people={tradePeople} />
          </details>
        ) : null}

        {!guestTake && task.isOnUse && !task.onUseRequestId ? (
          <form action={triggerOnUseAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="personId" value={viewerId} />
            <button type="submit" className="btn btn--ghost">
              Nach Bedarf auslösen
            </button>
          </form>
        ) : null}

        {guestTake ? (
          done ? (
            <span className="task__status">erledigt</span>
          ) : task.status === "pending" ? (
            <span className="task__status">wartet auf Bestätigung</span>
          ) : (
            <form action={completeGuestTaskAction} className="inline">
              <input type="hidden" name="taskId" value={task.id} />
              <button type="submit" className="btn">
                Übernehmen
              </button>
            </form>
          )
        ) : null}

        {!guestTake && !compact && !done && canComplete && people && people.length > 0 ? (
          <HandOverForm
            taskId={task.id}
            assigneeId={task.assigneeId}
            people={people
              .filter((person) => person.active)
              .map((person) => ({ id: person.id, name: person.name }))}
          />
        ) : null}
      </div>
    </article>
  );
}
