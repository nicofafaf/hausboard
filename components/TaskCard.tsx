import { cookies } from "next/headers";
import { Erfolg, Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import HandOverForm from "@/components/haushalt/HandOverForm";
import FotoBeweis from "@/components/haushalt/FotoBeweis";
import AbschlussKnopf from "@/components/haushalt/AbschlussKnopf";
import TradeForm from "@/components/haushalt/TradeForm";
import { shortTitle } from "@/lib/haushalt/shortTitles";
import {
  redeemJokerAction,
  takeTaskAction,
  triggerOnUseAction,
  undoTaskAction,
} from "@/lib/haushalt/actions";
import { completeGuestTaskAction } from "@/lib/guest/actions";
import type { TaskView } from "@/lib/haushalt/board";
import { formatDate, todayKey } from "@/lib/date";
import { talerForPoints } from "@/lib/taler/rules";
import type { PersonRecord } from "@/lib/types";
import { leseSprache, mitWerten, SPRACHE_COOKIE, t } from "@/lib/i18n/sprache";
import { etageName, raumName, rhythmusName, statusName } from "@/lib/i18n/ui";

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

export default async function TaskCard({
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
  // W7 P2: Sprache aus dem eigenen Cookie; Vorgabe Deutsch.
  const sprache = leseSprache((await cookies()).get(SPRACHE_COOKIE)?.value);
  const tr = (key: string, werte?: Record<string, string | number>) => {
    const text = t(sprache, key);
    return werte ? mitWerten(text, werte) : text;
  };
  const punkteText = task.points === 1 ? tr("task.punkt1") : mitWerten(tr("task.punkte"), { n: task.points });
  const done = task.completedInPeriod;
  // on_use gibt es nur nach Auslösen – vorher nur "Nach Bedarf auslösen".
  const canComplete = !task.isOnUse || Boolean(task.onUseRequestId);
  const showSuccess =
    done &&
    !readOnly &&
    !guestTake &&
    task.status === "done" &&
    task.lastCompletedOn === todayKey();

  return (
    <Karte
      as="article"
      id={`aufgabe-${task.id}`}
      className={[
        "taskcard",
        done ? "taskcard--done" : "",
        task.overdue ? "taskcard--overdue" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      data-status={task.status}
    >
      <header>
        {showArea ? (
          <p className="task__area">
            {raumName(sprache, task.areaName)}
            {task.floorLabel ? ` · ${etageName(sprache, task.floorLabel)}` : ""}
          </p>
        ) : null}
        <h3 className="task__title">
          <Icon name={done ? "check" : task.overdue ? "warn" : "clock"} size={18} variant={done || task.overdue ? "filled" : "line"} />
          <span className="title-full">{task.title}</span>
          <span className="title-short">{shortTitle(task.id, task.title)}</span>
        </h3>
        {showDetails && task.details ? <p className="task__details">{task.details}</p> : null}
        {task.rejectReason ? (
          <p className="task__rework">{tr("task.nacharbeit", { grund: task.rejectReason })}</p>
        ) : null}
      </header>

      {showSuccess ? (
        <Erfolg
          title={tr("task.erfolgTitel")}
          text={
            task.points > 0
              ? tr("task.erfolgPunkte", {
                  p: task.points,
                  punkte: task.points === 1 ? (sprache === "en" ? "point" : "Punkt") : tr("task.punkte", { n: task.points }),
                  t: talerForPoints(task.points),
                })
              : tr("task.erfolgKeine")
          }
          symbol="trophy"
        />
      ) : null}

      {compact ? null : (
        <ul className="tags">
          <li className={done ? "tag tag--success" : "tag"}>
            {done ? tr("task.erledigt") : statusName(sprache, task.statusLabel)}
          </li>
          <li className="tag">{rhythmusName(sprache, task.rhythmLabel)}</li>
          {showWeek ? <li className="tag">{tr("task.kw", { n: task.weekNumber })}</li> : null}
          {task.voluntary ? <li className="tag tag--private">{tr("task.freiwillig")}</li> : null}
          {!readOnly && !guestTake && task.points > 0 ? (
            <li className="tag tag--points">{punkteText}</li>
          ) : null}
          <li className="tag tag--quiet">
            {task.lastCompletedOn
              ? tr("task.zuletzt", {
                  rest: `${task.lastCompletedByName ? `${task.lastCompletedByName} · ` : ""}${formatDate(task.lastCompletedOn)}`,
                })
              : tr("task.nochNie")}
          </li>
          {task.dueOn ? <li className="tag">{tr("task.faellig", { datum: formatDate(task.dueOn) })}</li> : null}
          {task.assigneeName ? <li className="tag tag--assignee">{task.assigneeName}</li> : null}
          {task.overdue ? <li className="tag tag--warn">{tr("task.ueberfaellig")}</li> : null}
          {task.isOnUse && task.onUseRequestId && !done ? (
            <li className="tag tag--warn">{tr("task.angefordert")}</li>
          ) : null}
        </ul>
      )}

      <div className="task__actions">
        <FotoBeweis
          taskId={task.id}
          titel={task.title}
          erlauben={!readOnly && !guestTake && !done && canComplete && task.status !== "pending"}
          kompakt={compact}
        />
        {compact ? (
          <span className="task__status">
            <Icon name={done ? "check" : task.overdue ? "warn" : "clock"} size={14} variant="small" />{" "}
            {done ? tr("task.erledigt") : task.overdue ? tr("task.ueberfaellig") : statusName(sprache, task.statusLabel)}
            {task.points > 0 ? ` · ${punkteText}` : ""}
            {task.assigneeName ? ` · ${task.assigneeName}` : ""}
            {task.lastCompletedByName ? ` · ${tr("task.zuletzt", { rest: task.lastCompletedByName })}` : ""}
            {task.isOnUse && task.onUseRequestId && !done ? ` · ${tr("task.angefordert")}` : ""}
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
            <SekundaerKnopf type="submit">
              {tr("task.rueckgaengig")}
            </SekundaerKnopf>
          </form>
        ) : task.status === "pending" ? (
          <span className="task__status">{tr("task.wartet")}</span>
        ) : canComplete && !guestTake ? (
          <AbschlussKnopf
            taskId={task.id}
            personId={viewerId}
            title={task.title}
            points={task.points}
            label={task.scope === "SHARED" ? tr("task.fertigMelden") : tr("task.erledigtKnopf")}
          />
        ) : null}

        {!guestTake && !done && task.status !== "pending" && task.scope === "SHARED" && !task.assigneeId ? (
          <form action={takeTaskAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <SekundaerKnopf type="submit">
              {tr("task.nehmen")}
            </SekundaerKnopf>
          </form>
        ) : null}

        {!guestTake && !done && task.status !== "pending" && jokers > 0 ? (
          <form action={redeemJokerAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <SekundaerKnopf type="submit">
              {tr("task.joker")}
            </SekundaerKnopf>
          </form>
        ) : null}

        {!guestTake && !compact && !done && task.status !== "pending" && tradePeople.length > 0 ? (
          <details className="task__trade">
            <summary>{tr("task.tauschen")}</summary>
            <TradeForm taskId={task.id} people={tradePeople} />
          </details>
        ) : null}

        {!guestTake && task.isOnUse && !task.onUseRequestId ? (
          <form action={triggerOnUseAction} className="inline">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="personId" value={viewerId} />
            <SekundaerKnopf type="submit">
              {tr("task.nachBedarf")}
            </SekundaerKnopf>
          </form>
        ) : null}

        {guestTake ? (
          done ? (
            <span className="task__status">{tr("task.erledigt")}</span>
          ) : task.status === "pending" ? (
            <span className="task__status">{tr("task.wartet")}</span>
          ) : (
            <form action={completeGuestTaskAction} className="inline">
              <input type="hidden" name="taskId" value={task.id} />
              <PrimaerKnopf type="submit">
                {tr("task.uebernehmen")}
              </PrimaerKnopf>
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
    </Karte>
  );
}
